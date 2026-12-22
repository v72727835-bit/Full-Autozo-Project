import {
  ArrowsLeftRight, ArrowUUpLeft, Bank, Buildings, Car, ChartBar, CaretDown, CaretLeft, CaretRight, CaretUp, Check, Circle, ClipboardText, CreditCard, CurrencyInr, HandCoins, IdentificationBadge, Plugs,
  EnvelopeSimple, GearSix, House, List, Moped, Path, Quotes, Storefront, UploadSimple, UsersThree, WarningCircle, X,
} from '@phosphor-icons/react';

const ICONS = {
  back: CaretLeft, bank: Bank, business: Buildings, car: Car, check: Check, close: X, complaint: WarningCircle, down: CaretDown,
  home: House, mail: EnvelopeSimple, menu: List, next: CaretRight, open: Circle, orders: ClipboardText, path: Path, payment: CreditCard, CurrencyInr, HandCoins, IdentificationBadge, Plugs,
  people: UsersThree, quote: Quotes, rider: Moped, settings: GearSix, settle: ArrowsLeftRight, store: Storefront, up: CaretUp, upload: UploadSimple,
  due: HandCoins, plan: CurrencyInr, plug: Plugs, refund: ArrowUUpLeft, reports: ChartBar, team: IdentificationBadge,
};
export type IconName = keyof typeof ICONS;

/** Decorative icon. Give the button around it an aria-label when it has no text. */
export function Icon({ name, size = 20, bold }: { name: IconName; size?: number; bold?: boolean }) {
  const I = ICONS[name];
  return <I className="ic" size={size} weight={bold ? 'bold' : 'regular'} aria-hidden="true" />;
}
