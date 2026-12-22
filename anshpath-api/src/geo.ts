import fs from 'node:fs';
import path from 'node:path';

export interface Point { lat: number; lng: number }
export interface Place extends Point { pincode: string; city: string; area: string; state: string; approx: boolean }

/**
 * Every Indian pincode with its district, state and middle point (India Post office records).
 * The middle point can be a few km off, so a real GPS point always wins when we have one.
 */
export class Geo {
  private places = new Map<string, Place>();
  private regions = new Map<string, Point>();

  constructor(dir: string) {
    const rows = fs.readFileSync(path.join(dir, 'pincodes.txt'), 'utf8').split('\n').filter(Boolean).map((l) => l.split('|'));
    const sums = new Map<string, [number, number, number]>();
    for (const [pin, , , la, lo] of rows) {
      if (!la) continue;
      const s = sums.get(pin.slice(0, 3)) ?? [0, 0, 0];
      s[0] += Number(la); s[1] += Number(lo); s[2]++;
      sums.set(pin.slice(0, 3), s);
    }
    for (const [k, s] of sums) this.regions.set(k, { lat: s[0] / s[2], lng: s[1] / s[2] });
    for (const [pincode, city, state, la, lo] of rows) {
      const p = la ? { lat: Number(la), lng: Number(lo) } : this.regions.get(pincode.slice(0, 3));
      if (p) this.places.set(pincode, { pincode, city, area: '', state, approx: !la, ...p });
    }
  }

  byPincode(pin: string): Place | undefined { return this.places.get(pin); }

  /** GPS point to the nearest pincode. */
  nearest(pt: Point): Place | undefined {
    let best: Place | undefined; let bestD = Infinity;
    for (const p of this.places.values()) {
      if (p.approx) continue;
      const d = (p.lat - pt.lat) ** 2 + ((p.lng - pt.lng) * Math.cos((pt.lat * Math.PI) / 180)) ** 2;
      if (d < bestD) { bestD = d; best = p; }
    }
    return best && km(best, pt) <= 60 ? { ...best, lat: pt.lat, lng: pt.lng } : undefined;
  }
}

/** Straight-line distance in km, one decimal. */
export function km(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(x)) * 10) / 10;
}
