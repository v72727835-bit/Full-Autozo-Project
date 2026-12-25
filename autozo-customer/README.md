# Autozo Customer App (React Native CLI)

New customer app for the Autozo automobile super-app, built fresh from the client meeting flow.
React Native CLI 0.87 (no Expo), TypeScript, React Navigation 7, Zustand.

## Client flow → screens

| Step from the meeting | Screen |
| --- | --- |
| App opens | `Welcome` |
| Mobile number | `PhoneLogin` |
| OTP | `VerifyOtp` |
| GPS + pincode auto fill (manual pincode allowed) | `LocationSetup` |
| One screen, half Business Partner / half Customer | `Gateway` → `BusinessPartner` (partner app info) |
| Customer home: vehicle card, search, all categories, roadside SOS | `Home` (tab) |
| Search by number plate / VIN (chassis) / Brand-Model-Year | `VehicleSearch` |
| Result: vehicle + parts and services that fit it | `VehicleDetail`, `Category` |
| Search by part name, part number, part brand or service | `PartSearch` (search bar on Home) |
| Inquiry to nearby partners (5–50 km) | `CreateInquiry` |
| Towing / roadside help (vehicle stopped on a flyover) | `Roadside` |
| RTO, insurance, warranty | `DocumentService` |
| Quote compare (cheapest ↔ costliest, distance, rating, warranty, OEM / OES / Aftermarket, part number, stock) | `Quotes` |
| Booking (address, time slot for services, GST breakdown) | `Checkout` |
| Payment (UPI, card, net banking, pay on delivery for parts) | `Payment` → `PaymentSuccess` |
| Live status: Received → Accepted → Payment → Processing → On the way → Completed → Closed, delivery OTP, rider | `OrderTracking` |
| Two-way communication with partner | `Chat` |
| Invoice (CGST/SGST) | `Invoice` |
| Feedback & rating | `Rate` |
| Complaint on a booking (reason, details, photo) with status Open → In review → Resolved | `RaiseComplaint`, `Complaints`, `ComplaintDetail` |
| Category-wise notifications | `Alerts` (tab) |
| My vehicles (garage) | `Garage` (tab) |
| Bookings, open requests, history | `Orders` (tab) |
| Profile, addresses, settings, help | `Account` (tab) + `EditProfile`, `Addresses`, `AddAddress`, `Settings`, `Help` |

## Language

English and Hindi. Pick it on the first screen (EN | हिं) or in Settings. English text is the key and Hindi lives in `src/i18n/hi.ts`; `AppText` translates plain strings by itself, and `useT()` handles text with values like `{amount}`. A missing Hindi line shows in English.

## Voice search

The mic on Home, in the top menu and on `PartSearch` listens in the language of the app.

- Website: the browser's speech recognition (`speech.web.ts`). Chrome, Edge and Safari have it; in other browsers the mic is hidden.
- Android: the phone's own voice window (`SpeechModule.kt`), so the app asks for no microphone permission. iOS has no mic yet.
- `utils/spokenSearch.ts` turns what was said, also in Hindi, into the English words shops use. Add missing words there.

## Run it

```bash
cd autozo-customer
npm install
npm start            # Metro
npm run android      # needs Android SDK + emulator/device
cd ios && bundle install && bundle exec pod install && cd .. && npm run ios   # macOS only
```

The app talks to `https://anshpath.com/api` (`src/config/env.ts`). There is no demo login: until Firebase
is connected, add test numbers with a fixed OTP in the admin panel under Connections.

## On the web

The same screens also run in the browser, at app.anshpath.com, drawn by react-native-web.

```bash
npm run web          # needs anshpath-api on port 4600
npm run build:web    # type-check and build into dist-web/
```

- `web/` holds the page, the build and small stand-ins for what browsers do differently (question box, share, links).
- A `file.web.ts(x)` next to `file.ts(x)` is used on the website instead of it.
- `src/navigation/webAddress.web.ts` gives every page its own address. A new screen needs a line there.
- In a wide window (`useWide`) a menu on top replaces the tabs, and login shows next to the logo.
- A push to main builds and deploys it (`.github/workflows/deploy-anshpath-panels.yml`).

Checks:

```bash
npx tsc --noEmit     # type-check
npm run lint
npm test             # validators, vehicle lookup and the full inquiry → payment flow
```

## Where the data comes from

| Area | Source |
| --- | --- |
| Login | OTP by Firebase. The app opens our page in a web view, so Firebase can be changed in the admin panel without a new app |
| GPS to pincode | Phone GPS, matched with the pincode list on the server |
| Brand, model, year | The admin's vehicle list |
| Number plate and VIN | The licensed provider connected by the admin. Until then the customer picks brand and model |
| Requests, quotes, bookings, chat, complaints | `anshpath-api` |
| Payment | The payment page of the connected Razorpay or Cashfree account, or cash |
| Live map | OpenStreetMap pictures and the rider's shared location |

## Structure

```
src/
  config/env.ts            server address
  theme/                   colours (contrast-checked), type scale, spacing
  components/              Button, Input, Card, Chip, OtpInput, SegmentedTabs, PlateBadge,
                           VehicleHero, FitmentList, StatusTimeline, States…
  navigation/              RootNavigator (auth → location → gateway → app), MainTabs, types
  screens/                 auth, gateway, home, vehicle, inquiry, services, order, account
  services/                auth, location, vehicle, catalog, marketplace (calls to the server)
  data/                    fixed lists such as categories
  store/useAppStore.ts     user, location, vehicles, addresses, settings (persisted)
  types/models.ts          shared domain types
```

## Design

Dark canvas with the lilac → pink → violet hero gradient, white search button and pill tags from the client's reference, big bold numbers for key values, mint accent for the Business Partner side. All text colours are checked for at least 4.5:1 contrast. Touch targets are at least 48 px, every screen has loading, empty and error states, and inputs validate inline with plain messages.
