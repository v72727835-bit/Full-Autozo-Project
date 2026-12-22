import {
  Bell, CaretLeft, CaretRight, ChatCircle, ChatText, Check, Headset, House, Moped, NavigationArrow, Package, Phone, Storefront,
  UploadSimple, UserCircle, Wallet, X,
} from '@phosphor-icons/react';

const ICONS = {
  back: CaretLeft, bell: Bell, call: Phone, chat: ChatCircle, check: Check, close: X, customer: UserCircle, earnings: Wallet, home: House,
  jobs: Moped, message: ChatText, navigate: NavigationArrow, next: CaretRight, parcel: Package, store: Storefront, support: Headset,
  upload: UploadSimple,
};
export type IconName = keyof typeof ICONS;

/** Decorative icon. Give the button around it an aria-label when it has no text. */
export function Icon({ name, size = 20, bold }: { name: IconName; size?: number; bold?: boolean }) {
  const I = ICONS[name];
  return <I className="ic" size={size} weight={bold ? 'bold' : 'regular'} aria-hidden="true" />;
}
