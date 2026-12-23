/* The website file reads the browser's address when it loads. */
(globalThis as any).window = Object.assign((globalThis as any).window ?? {}, {
  location: { origin: 'https://app.anshpath.com' },
});

type Page = { name: string; params?: object };
const stateFor: (path: string) => { routes: Page[] } =
  require('../src/navigation/webAddress.web').stateFor;

const names = (path: string) => stateFor(path).routes.map(r => r.name);

describe('website addresses', () => {
  it('opens a booking with Home below it', () => {
    expect(names('/bookings/AZ100001')).toEqual(['Main', 'OrderTracking']);
    expect(stateFor('/bookings/AZ100001').routes[1].params).toEqual({
      orderId: 'AZ100001',
    });
    expect(names('/bookings/AZ100001/pay')).toEqual(['Main', 'Payment']);
  });

  it('keeps a new complaint apart from a complaint id', () => {
    expect(names('/complaints/new')).toEqual(['Main', 'RaiseComplaint']);
    expect(names('/complaints/CMP10001')).toEqual(['Main', 'ComplaintDetail']);
  });

  it('goes home when the address alone is not enough or is unknown', () => {
    for (const path of ['/vehicle', '/checkout', '/service/nothing', '/zzz'])
      expect(names(path)).toEqual(['Main']);
  });
});
