#!/usr/bin/env python3
"""
Drives the real app on an Android emulator against a local server filled by seed.mjs: log in, go
online, get a job while the screen is off, open it from its notification, deliver it, chat, log out.
Stops at the first thing that is wrong. Screenshots and the phone's log are kept in e2e-out/.
"""
import json
import os
import sqlite3
import subprocess
import sys
import time

import uiautomator2

PKG = 'com.anshpath.rider'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = 'e2e-out'
DB = os.environ['ANSHPATH_DATA_DIR'] + '/anshpath.db'
os.makedirs(OUT, exist_ok=True)
shots = 0
# The name of the button in LanguageToggle.tsx.
HINDI = 'हिन्दी'


def adb(*args):
    return subprocess.run(['adb', *args], capture_output=True, text=True).stdout


def shell(cmd):
    return adb('shell', cmd)


def shot(name):
    global shots
    shots += 1
    with open(f'{OUT}/{shots:02d}-{name}.png', 'wb') as f:
        f.write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True).stdout)


def until(what, check, seconds=40):
    end = time.time() + seconds
    while time.time() < end:
        got = check()
        if got:
            print('ok  ', what, flush=True)
            return got
        time.sleep(1.5)
    raise AssertionError(f'{what}: did not happen in {seconds} s')


def gps(lat, lng):
    adb('emu', 'geo', 'fix', str(lng), str(lat))


def server_point():
    with sqlite3.connect(f'file:{DB}?mode=ro', uri=True) as c:
        return json.loads(c.execute('select data from riders').fetchone()[0]).get('at')


def server_has(lat, lng):
    gps(lat, lng)
    p = server_point()
    return p and abs(p['lat'] - lat) < 0.001 and abs(p['lng'] - lng) < 0.001


def new_job():
    r = subprocess.run(['node', f'{HERE}/seed.mjs', 'job'], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


def service_runs():
    return 'isForeground=true' in shell(f'dumpsys activity services {PKG}')


def keyboard_open():
    return 'mInputShown=true' in shell('dumpsys input_method')


def find(text):
    return d.xpath(f'//*[@text="{text}" or @content-desc="{text}"]')


def see(text, seconds=25):
    until(f'see "{text}"', lambda: find(text).exists, seconds)


def tap(text, seconds=25):
    see(text, seconds)
    find(text).all()[-1].click()
    time.sleep(1.2)


def tap_if(text, seconds=6):
    end = time.time() + seconds
    while time.time() < end:
        if find(text).exists:
            find(text).all()[-1].click()
            time.sleep(1.2)
            return True
        time.sleep(1)
    return False


# Stands in for web/otp.ts, which needs Firebase. The question waits off the page first, as Google's does.
OTP_PAGE = """
const q = document.createElement('div');
q.style.cssText = 'position:absolute;left:0;top:-10000px;visibility:hidden';
q.innerHTML = '<iframe style="width:320px;height:400px" srcdoc="Pick the traffic lights"></iframe><br><button>Verify</button>';
document.body.append(q);
q.querySelector('button').onclick = () =>
  window.ReactNativeWebView.postMessage(JSON.stringify({ from: 'anshpath-otp', session: 'from-the-page' }));
setTimeout(() => { q.style.top = '80px'; q.style.visibility = 'visible'; }, 12000);
"""


def real_number():
    """A number that is not a test number: the app opens the OTP page behind its small box."""
    with open(f'{HERE}/../../anshpath-api/data/otp.js', 'w') as f:
        f.write(OTP_PAGE)
    with sqlite3.connect(DB, timeout=10) as c:
        saved = json.loads(c.execute("select v from kv where k = 'integrations'").fetchone()[0])
        saved['firebase'] = {'apiKey': 'x', 'authDomain': 'x', 'projectId': 'x', 'appId': 'x'}
        c.execute("update kv set v = ? where k = 'integrations'", (json.dumps(saved),))
    d(className='android.widget.EditText').click()
    time.sleep(2)
    shell('input text 9811111111')
    tap('Get OTP')
    see('Sending the OTP')
    shot('otp-sending')
    assert not find('Verify').exists, 'the question shows too early'
    tap('Cancel')
    see('The OTP was not sent.')
    shot('otp-cancelled')
    tap('Get OTP')
    time.sleep(15)
    shot('otp-after-15s')
    see('Answer this to get your OTP', 40)
    time.sleep(1)
    shot('otp-question')
    tap('Verify')
    see('Enter OTP')
    tap('Change')
    see('Deliver with änshpath')
    d(className='android.widget.EditText').clear_text()
    if keyboard_open():
        shell('input keyevent KEYCODE_BACK')
        time.sleep(1)


def flow():
    gps(25.3301, 82.9872)
    shell(f'am start -W -n {PKG}/.MainActivity')
    see('Deliver with änshpath', 90)
    shot('login')
    real_number()
    d(className='android.widget.EditText').click()
    time.sleep(2)
    shell('input text 9833333333')
    time.sleep(1)
    shot('login-keyboard')
    tap('Get OTP')
    see('Enter OTP')
    time.sleep(2)
    shell('input text 804217')
    see('You are offline', 40)
    shot('home-offline')

    tap('Go online')
    until('asked for location', lambda: tap_if('While using the app', 2), 25)
    tap_if('Allow', 8)
    until('the background service runs', service_runs)
    shot('home-online')
    until('the location is on the server', lambda: server_has(25.3305, 82.9875), 60)

    # The phone goes into the pocket.
    shell('input keyevent KEYCODE_HOME')
    shell('input keyevent KEYCODE_SLEEP')
    time.sleep(3)
    until('the location moves with the screen off', lambda: server_has(25.3261, 82.9830), 75)
    job = new_job()
    until(
        'a new job rings with the screen off',
        lambda: 'New delivery' in shell('dumpsys notification --noredact'),
        60,
    )
    shell('input keyevent KEYCODE_WAKEUP')
    shell('wm dismiss-keyguard')
    time.sleep(2)
    d.open_notification()
    time.sleep(2)
    shot('notification')
    d(textContains='New delivery').click()
    time.sleep(3)
    see('Work area around Varanasi')
    shot('from-notification')
    tap('Front brake pads')
    see('New job', 40)
    see('Pass')
    shot('job-offer')

    d(descriptionStartsWith='Accept for').click()
    see('Reached the shop', 40)
    time.sleep(3)
    shot('job-accepted')
    tap('Reached the shop')
    see('Check the parcel')
    shot('job-at-shop')
    tap('The names and part numbers match')
    tap('Parcel picked up')
    see('Reached the customer')
    time.sleep(3)
    shot('job-on-the-way')
    tap('Reached the customer')
    see('Hand over the parcel')
    time.sleep(1)
    d.xpath('//*[@content-desc="Enter OTP"]').click()
    time.sleep(1.5)
    shell(f'input text {job["otp"]}')
    see('The delivery OTP is right.')
    d(descriptionStartsWith='I collected').click()
    time.sleep(2)
    shot('job-at-the-door')
    tap('Mark delivered')
    until('delivered', lambda: d(textStartsWith='Delivered on').exists)
    shot('job-delivered')
    tap('Go back')

    for tab in ['Jobs', 'Earnings', 'Messages', 'Profile', 'Home']:
        tap(tab)
        time.sleep(1)
        shot(f'tab-{tab.lower()}')

    # The keyboard must not cover the box or the send button.
    tap('Messages')
    tap('Chats')
    tap('änshpath support')
    d(className='android.widget.EditText').click()
    time.sleep(2)
    assert keyboard_open(), 'the keyboard did not open'
    shell('input text Hello')
    time.sleep(1)
    shot('chat-keyboard')
    tap('Send')
    until('the message shows in the chat', lambda: d(text='Hello', className='android.widget.TextView').exists)
    shot('chat-sent')

    if keyboard_open():
        shell('input keyevent KEYCODE_BACK')
        time.sleep(1)
    tap('Go back')
    tap('Profile')
    d.swipe_ext('up', 0.9)
    time.sleep(2)
    shot('profile-bottom')
    tap(HINDI)
    shot('profile-hindi')
    tap('लॉग आउट')
    tap('लॉग आउट')
    until('logged out', lambda: d(className='android.widget.EditText').exists)
    until('the background service stopped', lambda: not service_runs())
    shot('logged-out')


log = open(f'{OUT}/logcat.txt', 'w')
adb('logcat', '-c')
logcat = subprocess.Popen(['adb', 'logcat', '-v', 'time'], stdout=log)
try:
    adb('install', '-r', sys.argv[1])
    d = uiautomator2.connect()
    flow()
    assert shell(f'pidof {PKG}').strip(), 'the app is not running any more'
    print('all good')
except Exception:
    shot('FAILED')
    print('On screen:', d.xpath('//*[@text!=""]').all() and [e.text for e in d.xpath('//*[@text!=""]').all()])
    print(shell('dumpsys activity activities | grep -m3 -E "ResumedActivity|intent=.*VIEW"'))
    # Why the app went away, if it did. A crash outside Java shows only here.
    print(shell(f'dumpsys activity exit-info {PKG}')[:3000])
    print(shell('logcat -d -b crash -v time')[-9000:])
    with open(f'{OUT}/failed.xml', 'w') as f:
        f.write(d.dump_hierarchy())
    raise
finally:
    logcat.terminate()
    print(subprocess.run(
        ['grep', '-E', 'FATAL EXCEPTION|AndroidRuntime|ReactNativeJS| Duty|Duty ', f'{OUT}/logcat.txt'],
        capture_output=True, text=True).stdout[-6000:])
