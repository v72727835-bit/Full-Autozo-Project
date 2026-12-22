import fs from 'node:fs';
import path from 'node:path';

export interface Point { lat: number; lng: number }
export interface Place extends Point { pincode: string; city: string; area: string; state: string; approx: boolean }

/** District names as people write them. */
const USUAL: Record<string, string> = { Ahmadabad: 'Ahmedabad', 'Bengaluru Urban': 'Bengaluru', 'Kanpur Nagar': 'Kanpur', Visakhapatanam: 'Visakhapatnam', 'Kamrup Metro': 'Guwahati', 'Mumbai Suburban': 'Mumbai', 'S.a.s Nagar': 'Mohali', Ntr: 'Vijayawada', 'Spsr Nellore': 'Nellore', 'Y.s.r.': 'Kadapa' };

/**
 * Every Indian pincode with its district, state and middle point (India Post office records).
 * The middle point can be a few km off, so a real GPS point always wins when we have one.
 */
export class Geo {
  private places = new Map<string, Place>();

  constructor(dir: string) {
    const rows = fs.readFileSync(path.join(dir, 'pincodes.txt'), 'utf8').split('\n').filter(Boolean).map((l) => l.split('|'))
      .filter((r) => r[1]); // Records without a district are postal sorting offices, not a place to deliver to.
    const districts = new Map<string, Point[]>(); const regions = new Map<string, Point[]>();
    const add = (m: Map<string, Point[]>, k: string, p: Point) => { const l = m.get(k); if (l) l.push(p); else m.set(k, [p]); };
    for (const [pin, city, state, la, lo] of rows) {
      if (!la) continue;
      const p = { lat: Number(la), lng: Number(lo) };
      add(districts, `${city}|${state}`, p); add(regions, pin.slice(0, 3), p);
    }
    const district = new Map([...districts].map(([k, l]) => [k, middle(l)]));
    const region = new Map([...regions].map(([k, l]) => [k, middle(l)]));
    for (const [pincode, city, state, la, lo] of rows) {
      const home = district.get(`${city}|${state}`); const near = region.get(pincode.slice(0, 3));
      let p = la ? { lat: Number(la), lng: Number(lo) } : undefined;
      // Some records carry a point from another part of the country: far from the rest of their own district.
      if (p && home && km(p, home) > Math.max(60, home.spread * 3)) p = undefined;
      const at = p ?? home ?? near;
      if (at) this.places.set(pincode, { pincode, city: state === 'Delhi' ? 'Delhi' : USUAL[city] ?? city, area: '', state, approx: !p, lat: at.lat, lng: at.lng });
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

/** The middle of many points, which a few wrong ones cannot move, and the usual distance from it. */
function middle(l: Point[]): Point & { spread: number } {
  const mid = (n: number[]) => n.sort((a, b) => a - b)[n.length >> 1];
  const c = { lat: mid(l.map((p) => p.lat)), lng: mid(l.map((p) => p.lng)) };
  return { ...c, spread: mid(l.map((p) => km(p, c))) };
}

/** Straight-line distance in km, one decimal. */
export function km(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(x)) * 10) / 10;
}
