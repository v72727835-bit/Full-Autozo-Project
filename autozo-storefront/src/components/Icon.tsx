import {
  ArrowSquareOut, Bank, Bell, Camera, ChartBar, ChatCircle,  CaretLeft, CaretRight, CarBattery, Check, ClipboardText, Clock, CreditCard, Disc, Buildings, CurrencyInr, DotsNine, Users, SealCheck, Star, ArrowUUpLeft, Globe, Drop, Engine, FileText, Funnel, GearSix, Headlights,
  House, Info, Lightning, Motorcycle,
  MapPin, Moped, Package, PaintBrush, Shield, ShieldCheck, ShoppingCart, SteeringWheel, Storefront, Tire, TruckTrailer, UploadSimple,
  VideoCamera, WarningCircle, Wrench, X,
} from '@phosphor-icons/react';

const ICONS = {
  back: CaretLeft, bank: Bank, camera: Camera, cart: ShoppingCart, check: Check, clock: Clock, close: X, home: House, info: Info, items: Package,
  look: PaintBrush, next: CaretRight, open: ArrowSquareOut, orders: ClipboardText, payment: CreditCard, pin: MapPin, rider: Moped, shop: Storefront,
  bell: Bell, branch: Buildings, chat: ChatCircle, complaint: WarningCircle, domain: Globe, kyc: SealCheck, menu: DotsNine, plan: CurrencyInr, refund: ArrowUUpLeft, reports: ChartBar, staff: Users, star: Star,
  upload: UploadSimple, video: VideoCamera, warning: WarningCircle, wrench: Wrench,
};
export type IconName = keyof typeof ICONS;

/** Decorative icon. Give the button around it an aria-label when it has no text. */
export function Icon({ name, size = 20, bold }: { name: IconName; size?: number; bold?: boolean }) {
  const I = ICONS[name];
  return <I className="ic" size={size} weight={bold ? 'bold' : 'regular'} aria-hidden="true" />;
}

const CATEGORY: Record<string, typeof Wrench> = {
  spare_parts: Engine, garage: Wrench, washing: Drop, tyres: Tire, battery: CarBattery, towing: TruckTrailer, rto: FileText,
  insurance: Shield, warranty: ShieldCheck, accessories: SteeringWheel,
};

const PART: [RegExp, typeof Wrench][] = [
  [/brake|clutch/i, Disc], [/filter/i, Funnel], [/spark|alternator|jump/i, Lightning], [/lamp|light/i, Headlights], [/oil|coolant/i, Drop],
  [/gear|bearing|chain|belt|align/i, GearSix], [/bike|two.?wheeler/i, Motorcycle],
];

/** Icon of a category, or a closer one when the item's name says which part it is. */
export function CategoryIcon({ id, item, size = 20, light }: { id: string; item?: string; size?: number; light?: boolean }) {
  const I = (item && PART.find(([word]) => word.test(item))?.[1]) || CATEGORY[id] || Package;
  return <I className="ic" size={size} weight={light ? 'light' : 'regular'} aria-hidden="true" />;
}
