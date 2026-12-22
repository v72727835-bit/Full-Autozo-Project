/**
 * änshpäth customer app colours, shared with the web panels (anshpath-panels/ui/base.css).
 * Ink comes from the User Portal logo, `go` from the tip of its arrow.
 * Text colours are at least 4.5:1 on `bg` and `surface`.
 */
const base = {
  ink: '#0A091B',
  inkLift: '#23213A',
  white: '#FFFFFF',
  ground: '#EEF0F4',
  sunk: '#F5F6F9',
  raised: '#E8EAF0',
  line: '#DCDFE8',
  lineStrong: '#B9BECD',
  text: '#16122B',
  text2: '#45425C',
  muted: '#646179',
  go: '#D43A06',
  goPressed: '#B83003',
  navy: '#1C2F52',
  green: '#0A7A43',
  amber: '#8A5800',
  red: '#B5142B',
  blue: '#1D5BB8',
};

/** Category tints kept by name for the catalog data. Tiles use one quiet tone, so they all match. */
export const palette = {
  ...base,
  violet400: base.raised,
  violet200: base.raised,
  lilac: base.raised,
  pink: base.raised,
  mint400: base.raised,
  mint200: base.raised,
  amber400: base.raised,
  red400: base.raised,
  blue400: base.raised,
  sky100: base.raised,
  grey300: base.raised,
};

export const colors = {
  bg: base.ground,
  surface: base.white,
  surfaceAlt: base.sunk,
  surfaceRaised: base.raised,
  border: base.lineStrong,
  divider: base.line,

  text: base.text,
  textSecondary: base.text2,
  textMuted: base.muted,

  /** Selected chips, tabs and toggles. */
  selected: base.ink,
  onSelected: base.white,
  onSelectedMuted: '#C6C5D3',

  /** Focus, selection and small controls. */
  primary: base.ink,
  primarySoft: base.sunk,
  onPrimary: base.white,

  /** The one button that moves the booking forward. */
  go: base.go,
  goPressed: base.goPressed,
  onGo: base.white,

  link: base.blue,

  /** Business Partner side, from the Supplier logo. */
  partner: base.navy,
  onPartner: base.white,

  success: base.green,
  successSoft: '#E2F3EA',
  warning: base.amber,
  warningSoft: '#FCF1DA',
  danger: base.red,
  dangerSoft: '#FBE7E9',
  info: base.blue,
  infoSoft: '#E5EDF9',

  star: '#E39A00',
  overlay: 'rgba(10,9,27,0.6)',
};

/** Status arrowheads. Brighter than the text colours, never used for text. */
export const marks = {
  success: '#00C255',
  warning: '#FFB800',
  danger: '#F0263C',
  info: '#3B86F0',
};

/** The arrow's run from green to red. Used only for how far a booking has got. */
export const pathStops = ['#00D45A', '#FFD000', '#FF7A00', '#FF3A00'];

/** Colour of the path at t (0 to 1). */
export function pathColor(t: number) {
  const x = Math.min(1, Math.max(0, t)) * (pathStops.length - 1);
  const i = Math.min(pathStops.length - 2, Math.floor(x));
  const rgb = (h: string) =>
    [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
  const a = rgb(pathStops[i]);
  const b = rgb(pathStops[i + 1]);
  const mix = a.map((v, k) => Math.round(v + (b[k] - v) * (x - i)));
  return `rgb(${mix.join(',')})`;
}
