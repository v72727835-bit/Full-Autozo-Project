import {
  checkPayment,
  createInquiry,
  getOrder,
  getMessages,
  getQuotes,
} from '../src/services/marketplace.service';
import { getItems, searchCatalog } from '../src/services/catalog.service';
import { buildVehicle, getBrands } from '../src/services/vehicle.service';
import { clearLive, refresh, run, useLive } from '../src/services/live';
import { sendOtp, verifyOtp } from '../src/services/auth.service';
import { setPhoneCheck } from '../src/services/phoneCheck';
import { startSession } from '../src/services/session';
import { setAuthToken } from '../src/services/api/client';
import { useAppStore } from '../src/store/useAppStore';
import { GeoLocation, Vehicle } from '../src/types/models';

type Answer = { status?: number; body: unknown } | 'offline';
type Call = { path: string; body: any; auth?: string };

const calls: Call[] = [];
let answer: (c: Call) => Answer | Promise<Answer>;

const state = (extra: object = {}) => ({
  user: { id: 'CU1', phone: '9811111111', name: 'Asha', vehicles: [] },
  supportPhone: '',
  supportEmail: '',
  onlinePayment: true,
  gst: 18,
  inquiries: [],
  orders: [],
  notifications: [],
  complaints: [],
  conversations: [],
  ...extra,
});
const order = {
  id: 'AZ1',
  categoryId: 'spare_parts',
  status: 'Received',
  proofs: [{ kind: 'before', name: 'a.jpg', at: '', url: '/api/files/F1?e=1' }],
};
const CAR: Vehicle = {
  id: 'veh_1',
  type: 'Car',
  brand: 'Tata',
  model: 'Nexon',
  variant: 'Pure',
  year: 2021,
  fuel: 'Petrol',
};
const PLACE: GeoLocation = {
  latitude: 25.31,
  longitude: 83.01,
  pincode: '221001',
  area: '',
  city: 'Varanasi',
  state: 'Uttar Pradesh',
  source: 'manual',
};

beforeEach(() => {
  calls.length = 0;
  setAuthToken('login-1');
  clearLive();
  useLive.setState({ master: null });
  (globalThis as any).fetch = async (url: string, init: any = {}) => {
    const c = {
      path: url.replace('https://anshpath.com/api', ''),
      body: init.body ? JSON.parse(init.body) : undefined,
      auth: init.headers?.Authorization,
    };
    calls.push(c);
    const a = await answer(c);
    if (a === 'offline') throw new TypeError('Network request failed');
    const status = a.status ?? 200;
    return { ok: status < 400, status, json: async () => a.body };
  };
});

describe('state from the server', () => {
  it('sends the login, completes file links and skips unknown services', async () => {
    answer = () => ({
      body: state({ orders: [order, { ...order, categoryId: 'spaceship' }] }),
    });
    const s = await refresh();
    expect(calls[0]).toMatchObject({
      path: '/customer/state',
      auth: 'Bearer login-1',
    });
    expect(s.orders).toHaveLength(1);
    expect((await getOrder('AZ1')).proofs[0].url).toBe(
      'https://anshpath.com/api/files/F1?e=1',
    );
    await expect(getOrder('AZ2')).rejects.toThrow('Booking not found');
  });

  it('shows the last known state without internet and says so', async () => {
    answer = () => 'offline';
    await expect(refresh()).rejects.toThrow(/No internet/);
    answer = () => ({ body: state({ orders: [order] }) });
    await refresh();
    answer = () => 'offline';
    expect((await refresh()).orders).toHaveLength(1);
    expect(useLive.getState().offline).toBe(true);
  });

  it('an old answer never replaces a newer change', async () => {
    let letGo = () => {};
    answer = c =>
      c.path === '/customer/state'
        ? new Promise<Answer>(ok => {
            letGo = () => ok({ body: state() });
          })
        : { body: { result: null, state: state({ orders: [order] }) } };
    const slow = refresh();
    await run('cancelOrder', { orderId: 'AZ1' });
    letGo();
    await slow;
    expect(useLive.getState().state?.orders).toHaveLength(1);
  });

  it('an answer for the last user is dropped after logout', async () => {
    let letGo = () => {};
    answer = () =>
      new Promise<Answer>(ok => {
        letGo = () => ok({ body: state() });
      });
    const slow = refresh();
    clearLive();
    letGo();
    await slow;
    expect(useLive.getState().state).toBeNull();
  });
});

describe('session', () => {
  it('logs out when the server closed the login', async () => {
    answer = () => ({ status: 401, body: { message: 'Log in again' } });
    const stop = startSession();
    useAppStore
      .getState()
      .signIn({ id: '', phone: '9811111111', name: 'Asha' }, 'login-2');
    await new Promise(r => setTimeout(() => r(null), 20));
    expect(useAppStore.getState().token).toBeNull();
    stop();
  });

  it('brings vehicles back, saves new ones, and never mixes two people', async () => {
    answer = c =>
      c.path === '/public/master'
        ? { body: { categories: [], models: [], settings: {} } }
        : c.path === '/customer/state'
        ? { body: state({ user: { ...state().user, vehicles: [CAR] } }) }
        : { body: { result: null, state: state() } };
    const stop = startSession();
    const app = useAppStore.getState();
    app.signIn({ id: '', phone: '9811111111', name: '' }, 'login-3');
    await new Promise(r => setTimeout(() => r(null), 20));
    expect(useAppStore.getState().user?.name).toBe('Asha');
    expect(useAppStore.getState().vehicles[0].model).toBe('Nexon');
    app.saveVehicle({ ...CAR, id: 'veh_2', model: 'Punch' }, true);
    await new Promise(r => setTimeout(() => r(null), 20));
    const saved = calls.filter(c => c.path.endsWith('setVehicles')).pop();
    expect(saved?.body.vehicles.map((v: Vehicle) => v.model)).toEqual([
      'Punch',
      'Nexon',
    ]);
    stop();
    app.signOut();
    app.signIn({ id: '', phone: '9822222222', name: 'B' }, 'login-4');
    expect(useAppStore.getState().vehicles).toEqual([]);
  });
});

describe('requests, payment and chat', () => {
  it('sends the exact point only when it came from GPS', async () => {
    answer = () => ({
      body: { result: { id: 'IN1', asked: 2 }, state: state() },
    });
    const ask = (location: GeoLocation | null) =>
      createInquiry({
        categoryId: 'towing',
        vehicle: CAR,
        items: [],
        note: 'Flat tyre',
        fulfilment: 'at_location',
        location,
      });
    expect(await ask(PLACE)).toEqual({ id: 'IN1', asked: 2 });
    expect(calls[0].body.at).toBeUndefined();
    await ask({ ...PLACE, source: 'gps' });
    expect(calls[1].body.at).toEqual({ lat: 25.31, lng: 83.01 });
    await expect(ask(null)).rejects.toThrow('Set your location first');
  });

  it('reads quotes of the right request', async () => {
    const q = { id: 'IN1', categoryId: 'garage', quotes: [{ id: 'RQ1' }] };
    answer = () => ({ body: state({ inquiries: [q] }) });
    expect((await getQuotes('IN1')).quotes[0].id).toBe('RQ1');
    await expect(getQuotes('IN9')).rejects.toThrow('Request not found');
  });

  it('is paid only when the server says so', async () => {
    answer = () => ({ body: { result: { paid: false }, state: state() } });
    expect(await checkPayment('AZ1')).toBe(false);
    answer = () => ({ status: 502, body: { message: 'Bank is busy' } });
    await expect(checkPayment('AZ1')).rejects.toThrow('Bank is busy');
  });

  it('marks a chat read when it is opened', async () => {
    const chat = (unread: number) =>
      state({
        conversations: [
          {
            id: 'C1',
            unread,
            messages: [{ from: 'them', text: 'Hi', at: '' }],
          },
        ],
      });
    answer = c =>
      c.path === '/customer/state'
        ? { body: chat(1) }
        : { body: { result: null, state: chat(0) } };
    expect(await getMessages('C1')).toEqual([
      { id: 'C1-0', from: 'them', text: 'Hi', at: '' },
    ]);
    expect(calls.map(c => c.path)).toContain(
      '/customer/do/markConversationRead',
    );
  });
});

describe('parts and vehicles', () => {
  const row = {
    id: 'CT1',
    categoryId: 'spare_parts',
    name: 'Front brake pads (set)',
    group: 'In shops near you',
    partNumber: '55810',
    brand: 'Bosch',
    source: 'OES',
    priceFrom: 1450,
    priceTo: 1600,
    shops: 2,
  };

  it('puts real shop prices first and never invents one', async () => {
    answer = () => ({ body: [row] });
    const list = await getItems('spare_parts', PLACE);
    expect(calls[0].path).toBe(
      '/public/parts?category=spare_parts&lat=25.31&lng=83.01',
    );
    expect(list[0]).toMatchObject({ priceFrom: 1450, brands: ['Bosch'] });
    expect(list.filter(i => i.name === row.name)).toHaveLength(1);
    expect(list.slice(1).every(i => !i.priceFrom && !i.partNumber)).toBe(true);
  });

  it('finds services by name too', async () => {
    answer = () => ({ body: [] });
    const r = await searchCatalog('ac service', null);
    expect(r.items.some(i => i.categoryId === 'garage')).toBe(true);
    expect(
      (await searchCatalog('insurance', null)).categories.map(c => c.id),
    ).toEqual(['insurance']);
  });

  it('builds the brand list from the vehicle master', async () => {
    const m = {
      type: 'Car',
      yearFrom: 2020,
      yearTo: 2022,
      fuels: ['Petrol'],
      variants: ['Pure'],
      engine: '1.2L',
    };
    answer = () => ({
      body: {
        categories: [],
        models: [
          { ...m, id: '1', brand: 'Tata', model: 'Punch' },
          { ...m, id: '2', brand: 'Kia', model: 'Seltos' },
          { ...m, id: '3', brand: 'Tata', model: 'Nexon' },
        ],
      },
    });
    const brands = await getBrands();
    expect(brands.map(b => b.brand)).toEqual(['Kia', 'Tata']);
    expect(brands[1].models[0].years).toEqual([2022, 2021, 2020]);
    const v = buildVehicle(
      'Tata',
      brands[1].models[0],
      2021,
      'Petrol',
      'Pure',
      'UP65AB1234',
    );
    expect(v).toMatchObject({
      id: 'veh_UP65AB1234',
      plateNumber: 'UP65AB1234',
    });
  });
});

describe('login OTP', () => {
  it('sends the Firebase session with the code', async () => {
    const opened: string[] = [];
    setPhoneCheck(async (url, phone) => {
      opened.push(`${url} ${phone}`);
      return 'session-1';
    });
    answer = c => ({
      body: c.path.endsWith('/otp')
        ? { sent: false, check: 'https://anshpath.com/api/otp/frame' }
        : { token: 't', isNew: true },
    });
    await sendOtp('9811111111');
    await verifyOtp('9811111111', '482913');
    expect(opened).toEqual(['https://anshpath.com/api/otp/frame 9811111111']);
    expect(calls[calls.length - 1].body).toEqual({
      phone: '9811111111',
      code: '482913',
      session: 'session-1',
    });
  });

  it('opens nothing for a test number', async () => {
    setPhoneCheck(() => Promise.reject(new Error('should not open')));
    answer = c => ({
      body: c.path.endsWith('/otp')
        ? { sent: true }
        : { token: 't', isNew: true },
    });
    await sendOtp('9811111111');
    await verifyOtp('9811111111', '482913');
    expect(calls[calls.length - 1].body.session).toBeUndefined();
  });
});
