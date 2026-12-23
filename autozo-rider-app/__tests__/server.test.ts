/** The link to the server: what the rider sees is always what is really saved. */
import { useStore } from '../src/store';
import { ENV } from '../src/config/env';
import { begin, logOut, refresh, send } from '../src/services/session';
import {
  checkDeliveryOtp,
  register,
  sendOtp,
  setCashCollected,
  verifyOtp,
} from '../src/services/rider';
import { setPhoneCheck } from '../src/services/phoneCheck';
import { EMPTY_DRAFT } from '../src/store';

type Call = { url: string; body: any; token: string };
let calls: Call[] = [];
let answer: (c: Call) => [status: number, body: unknown] | Promise<any>;

const state = (over = {}): any => ({
  rider: { id: 'RD1', name: 'Test' },
  jobs: [],
  alerts: [],
  conversations: [],
  ...over,
});
const data = () => useStore.getState().data as any;
const later = () => {
  let done!: (v: any) => void;
  const wait = new Promise<any>(r => (done = r));
  return { wait, done };
};

beforeEach(() => {
  calls = [];
  answer = () => [200, state()];
  useStore.setState({
    token: 'tok',
    data: null,
    offline: false,
    problem: '',
    draft: EMPTY_DRAFT,
  });
  globalThis.fetch = jest.fn(async (url: string, init: any = {}) => {
    const c = {
      url: url.replace(ENV.API_BASE_URL, ''),
      body: init.body && JSON.parse(init.body),
      token: init.headers?.Authorization ?? '',
    };
    calls.push(c);
    const [status, body] = await answer(c);
    return { ok: status < 400, status, json: async () => body };
  }) as any;
});

test('a refresh shows what the server has', async () => {
  answer = () => [200, state({ jobs: [{ id: 'J1' }] })];
  await refresh();
  expect(data().jobs).toHaveLength(1);
  expect(calls[0]).toMatchObject({ url: '/rider/state', token: 'Bearer tok' });
});

test('without internet the last known state stays on screen', async () => {
  await refresh();
  answer = () => Promise.reject(new TypeError('Network request failed'));
  await refresh();
  expect(useStore.getState()).toMatchObject({ offline: true, token: 'tok' });
  expect(data().rider.id).toBe('RD1');
  answer = () => [200, state()];
  await refresh();
  expect(useStore.getState().offline).toBe(false);
});

test('an ended login logs the rider out, a server fault does not', async () => {
  await refresh();
  answer = () => [500, { message: 'Oops' }];
  await refresh();
  expect(useStore.getState().token).toBe('tok');
  answer = () => [401, { message: 'Log in again' }];
  await refresh();
  expect(useStore.getState()).toMatchObject({ token: null, data: null });
});

test('an older answer never replaces a newer one', async () => {
  const slow = later();
  answer = c =>
    c.url === '/rider/state'
      ? slow.wait
      : [200, { state: state({ jobs: [{ id: 'new' }] }) }];
  const old = refresh();
  await send('acceptOffer', { id: 'new' });
  slow.done([200, state()]);
  await old;
  expect(data().jobs[0].id).toBe('new');
});

test('no refresh runs while a change is on its way', async () => {
  const slow = later();
  answer = c => (c.url === '/rider/state' ? [200, state()] : slow.wait);
  const change = send('acceptOffer', { id: 'J1' });
  await refresh();
  expect(calls).toHaveLength(1);
  slow.done([200, { state: state({ jobs: [{ id: 'J1' }] }) }]);
  await change;
  expect(data().jobs).toHaveLength(1);
  await refresh();
  expect(calls).toHaveLength(2);
});

test('a refused change is painted back and shows the reason', async () => {
  useStore.setState({
    data: state({ jobs: [{ id: 'J1', cashCollected: false }] }),
  });
  const slow = later();
  answer = c =>
    c.url === '/rider/state'
      ? Promise.reject(new TypeError('offline'))
      : slow.wait;
  const change = setCashCollected('J1', true);
  expect(data().jobs[0].cashCollected).toBe(true);
  slow.done([400, { message: 'Take cash at the door' }]);
  expect(await change).toEqual({ ok: false, error: 'Take cash at the door' });
  expect(data().jobs[0].cashCollected).toBe(false);
});

test('a wrong delivery OTP is told apart from a failed call', async () => {
  answer = () => [200, { result: { ok: false }, state: state() }];
  expect(await checkDeliveryOtp('J1', '1111')).toMatch(/^Wrong OTP/);
  answer = () => [200, { result: { ok: true }, state: state() }];
  expect(await checkDeliveryOtp('J1', '2222')).toBe('');
  answer = c =>
    c.url === '/rider/state'
      ? [200, state()]
      : [429, { message: 'Too many wrong tries' }];
  expect(await checkDeliveryOtp('J1', '3333')).toBe('Too many wrong tries');
});

test('login: the Firebase session goes along only when Firebase sent the code', async () => {
  const page = jest.fn(async () => 'session-1');
  setPhoneCheck(page);
  answer = c =>
    c.url.endsWith('/otp')
      ? [200, { sent: false, check: 'https://x.test/otp' }]
      : c.url.endsWith('/verify')
      ? [200, { token: 'fresh' }]
      : [200, state()];
  await sendOtp('9811111111');
  await verifyOtp('9811111111', '482913');
  expect(page).toHaveBeenCalledWith('https://x.test/otp', '9811111111');
  expect(calls[1].body.session).toBe('session-1');
  expect(useStore.getState().token).toBe('fresh');

  calls = [];
  answer = c =>
    c.url.endsWith('/verify')
      ? [200, { token: 't2' }]
      : [200, c.url.endsWith('/otp') ? { sent: true } : state()];
  await sendOtp('9811111112');
  await verifyOtp('9811111112', '804217');
  expect(page).toHaveBeenCalledTimes(1);
  expect(calls[1].body.session).toBeUndefined();
});

test('registration sends file ids, and the GPS point only for its own pincode', async () => {
  const bank = {
    holder: 'A B C',
    bank: 'SBI',
    account: '123456789',
    ifsc: 'SBIN0001234',
    autoUpdate: true,
  };
  const draft: any = {
    ...EMPTY_DRAFT,
    pincode: '221010',
    at: { lat: 25, lng: 83 },
    atPincode: '221010',
    documents: { dl: { id: 'F1', name: 'dl.jpg' } },
  };
  await register(draft, bank);
  expect(calls[0].body).toMatchObject({
    documents: { dl: 'F1' },
    at: { lat: 25, lng: 83 },
    bank,
  });
  calls = [];
  await register({ ...draft, pincode: '110001' }, bank);
  expect(calls[0].body.at).toBeUndefined();
});

test('log out clears the phone and ends the login on the server', async () => {
  await begin('tok-9');
  useStore.getState().setDraft({ name: 'Somebody' });
  calls = [];
  logOut();
  expect(calls[0]).toMatchObject({
    url: '/rider/auth/logout',
    token: 'Bearer tok-9',
  });
  expect(useStore.getState()).toMatchObject({ token: null, data: null });
  expect(useStore.getState().draft.name).toBe('');
});
