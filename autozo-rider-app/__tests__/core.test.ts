import { isOurs } from '../src/services/phoneCheck';
import fs from 'fs';
import path from 'path';
import { translate } from '../src/i18n';
import { hi } from '../src/i18n/hi';
import { tabOf, targetOf } from '../src/navigation/links';
import { blockers } from '../src/services/rider';
import { formatAddress, formatINR, formatPlate } from '../src/utils/format';
import {
  CATEGORY_NAME,
  DOCUMENTS,
  NEXT_ACTION,
  ORDER_SEES,
  STEP_LABEL,
  VEHICLES,
} from '../src/utils/labels';
import {
  bankErrors,
  isValidPhone,
  isValidPincode,
  isValidPlate,
} from '../src/utils/validators';

describe('Hindi', () => {
  test('keeps every {placeholder} of the English line', () => {
    const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [en, text] of Object.entries(hi))
      expect([en, names(text)]).toEqual([en, names(en)]);
  });

  test('has every label, step and document', () => {
    const lines = [
      ...Object.values(STEP_LABEL),
      ...Object.values(NEXT_ACTION),
      ...Object.values(ORDER_SEES),
      ...Object.values(CATEGORY_NAME),
      ...VEHICLES.flatMap(v => [v.type, v.note]),
      ...DOCUMENTS.map(d => d.name),
    ];
    expect(lines.filter(l => !hi[l!])).toEqual([]);
  });

  test('has every line that a screen passes to t()', () => {
    const files = (dir: string): string[] =>
      fs
        .readdirSync(dir, { withFileTypes: true })
        .flatMap(f =>
          f.isDirectory()
            ? files(path.join(dir, f.name))
            : [path.join(dir, f.name)],
        );
    const used = files(path.join(__dirname, '../src'))
      .filter(f => f.endsWith('.tsx'))
      .flatMap(f => [
        ...fs.readFileSync(f, 'utf8').matchAll(/\bt\(\s*'([^']+)'/g),
      ])
      .map(m => m[1]);
    expect(used.length).toBeGreaterThan(20);
    expect(used.filter(l => !hi[l])).toEqual([]);
  });

  test('falls back to English and fills in values', () => {
    expect(translate('{n} km away', 'hi', { n: 3 })).toBe('3 km away');
  });
});

test('the link of an alert opens the right page', () => {
  expect(targetOf('/jobs/DL5001')).toEqual({
    name: 'Job',
    params: { id: 'DL5001' },
  });
  expect(targetOf('/jobs?tab=new')).toMatchObject({
    params: { screen: 'Jobs' },
  });
  expect(targetOf('/earnings')).toMatchObject({
    params: { screen: 'Earnings' },
  });
  expect(targetOf('/riders')).toBeUndefined();
  expect(targetOf()).toBeUndefined();
});

test('every job status has a tab', () => {
  expect(
    ['Offered', 'Accepted', 'AtDrop', 'Delivered', 'Returned', 'Cancelled'].map(
      tabOf,
    ),
  ).toEqual(['new', 'active', 'active', 'done', 'failed', 'failed']);
});

test('a delivery closes only with OTP, cash and old battery', () => {
  const j: any = {
    status: 'AtDrop',
    codAmount: 1771,
    oldBatteryPickup: true,
  };
  expect(blockers(j)).toHaveLength(3);
  expect(blockers(j)[1].amount).toBe('₹1,771');
  expect(
    blockers({
      ...j,
      otpChecked: true,
      cashCollected: true,
      oldBatteryPicked: true,
    }),
  ).toEqual([]);
  expect(blockers({ ...j, status: 'PickedUp' })).toEqual([]);
  expect(
    blockers({ status: 'AtDrop', otpChecked: true, codAmount: 0 } as any),
  ).toEqual([]);
});

test('forms accept only real Indian values', () => {
  expect(['9811111111', '5811111111', '98111'].map(isValidPhone)).toEqual([
    true,
    false,
    false,
  ]);
  expect(['221010', '021010', '2210'].map(isValidPincode)).toEqual([
    true,
    false,
    false,
  ]);
  expect(
    ['up65 ab 1234', '22 BH 1234 AA', 'UP65', '1234'].map(isValidPlate),
  ).toEqual([true, true, false, false]);
  const bank = {
    holder: 'Ravi',
    bank: 'SBI',
    account: '123456789012',
    ifsc: 'SBIN0001234',
    autoUpdate: true,
  };
  expect(bankErrors(bank)).toEqual({});
  expect(
    Object.keys(bankErrors({ ...bank, account: '12', ifsc: 'SBIN1' })),
  ).toEqual(['account', 'ifsc']);
});

test('money, plates and addresses read well', () => {
  expect(formatINR(177100)).toBe('₹1,77,100');
  expect(formatPlate('up65ab1234')).toBe('UP 65 AB 1234');
  const a = {
    address: 'Shop 12, Varanasi',
    area: 'Varanasi',
    pincode: '221010',
  };
  expect(formatAddress(a)).toBe('Shop 12, Varanasi, 221010');
  expect(formatAddress({ ...a, area: 'Lanka' })).toBe(
    'Shop 12, Varanasi, Lanka 221010',
  );
});

test('the OTP page is heard, other sites are not', () => {
  expect(isOurs('https://anshpath.com')).toBe(true);
  expect(isOurs('https://anshpath.com/api/otp/frame#phone=1')).toBe(true);
  expect(isOurs('https://anshpath.com.evil.test')).toBe(false);
  expect(isOurs('https://www.google.com')).toBe(false);
});
