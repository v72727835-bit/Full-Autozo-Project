/**
 * Login OTP through Firebase, for every web panel. The server answers with a page of ours on which Firebase
 * checks that a person is asking and sends the SMS. It opens here in a small window and gives back a session,
 * which the server needs together with the code. Test numbers have no such page.
 */
let session: string | undefined;

/** Call with the server's answer to "send an OTP". It ends when the SMS is on its way. */
export async function phoneCheck(answer: { check?: string }, phone: string) {
  session = undefined;
  if (answer.check) session = await openCheck(answer.check, phone);
}
/** The session of the last OTP, to send along with the code. */
export const otpSession = () => session;

function openCheck(url: string, phone: string): Promise<string> {
  return new Promise((done, fail) => {
    const box = document.createElement('dialog'); box.className = 'phone-check'; box.setAttribute('aria-label', 'Sending the OTP');
    const frame = document.createElement('iframe'); frame.title = 'Sending the OTP'; frame.src = `${url}#phone=${phone}`;
    const stop = document.createElement('button'); stop.type = 'button'; stop.className = 'btn ghost'; stop.textContent = 'Cancel';
    const end = () => { clearTimeout(slow); window.removeEventListener('message', heard); box.close(); box.remove(); };
    const heard = (e: MessageEvent) => {
      if (e.source !== frame.contentWindow || e.origin !== new URL(url).origin || e.data?.from !== 'anshpath-otp') return;
      end();
      if (typeof e.data.session === 'string') done(e.data.session); else fail(new Error(String(e.data.error || 'The OTP could not be sent. Try again.')));
    };
    // Long enough to answer a picture question.
    const slow = setTimeout(() => { end(); fail(new Error('The OTP could not be sent. Check your internet and try again.')); }, 180_000);
    window.addEventListener('message', heard);
    const cancel = () => { end(); fail(new Error('The OTP was not sent.')); };
    stop.onclick = cancel; box.oncancel = (e) => { e.preventDefault(); cancel(); };
    box.append(frame, stop); document.body.append(box); box.showModal();
  });
}
