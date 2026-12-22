import {
  ArrowsLeftRight, Bell, CaretLeft, CaretRight, ChatCircle, Check, ClipboardText, CreditCard, Headset, House, List, MapPin, Package,
  SignOut, Storefront, Tray, UploadSimple, UserCircle, Wallet, WarningCircle, X,
} from '@phosphor-icons/react';

const ICONS = {
  back: CaretLeft, bell: Bell, chat: ChatCircle, check: Check, close: X, complaint: WarningCircle, customer: UserCircle, earnings: Wallet,
  home: House, items: Package, logout: SignOut, menu: List, next: CaretRight, orders: ClipboardText, payment: CreditCard, pin: MapPin,
  requests: Tray, settle: ArrowsLeftRight, store: Storefront, support: Headset, upload: UploadSimple,
};
export type IconName = keyof typeof ICONS;

/** Decorative icon. Give the button around it an aria-label when it has no text. */
export function Icon({ name, size = 20, bold }: { name: IconName; size?: number; bold?: boolean }) {
  const I = ICONS[name];
  return <I className="ic" size={size} weight={bold ? 'bold' : 'regular'} aria-hidden="true" />;
}
