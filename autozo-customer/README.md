# Autozo Customer App (React Native CLI)

New customer app for the Autozo automobile super-app, built fresh from the client meeting flow.
React Native CLI 0.87 (no Expo), TypeScript, React Navigation 7, Zustand.

## Client flow → screens

| Step from the meeting | Screen |
| --- | --- |
| App opens | `Welcome` |
| Mobile number | `PhoneLogin` |
| OTP (Firebase) | `VerifyOtp` |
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

## Run it

```bash
cd autozo-customer
npm install
npm start            # Metro
npm run android      # needs Android SDK + emulator/device
cd ios && bundle install && bundle exec pod install && cd .. && npm run ios   # macOS only
```

Demo login: any valid mobile number, OTP **123456**.

Checks:

```bash
npx tsc --noEmit     # type-check
npm run lint
npm test             # validators, vehicle lookup and the full inquiry → payment flow
```

## What is mocked (and how to switch to real)

Everything in `src/services/*` has the final function signatures. Each function notes the backend endpoint it maps to.

| Area | Today | To make it real |
| --- | --- | --- |
| OTP | Demo OTP `123456` | Put `google-services.json` in `android/app/` (and `GoogleService-Info.plist` for iOS), set `USE_FIREBASE_OTP: true` in `src/config/env.ts`. Backend needs a `POST /auth/phone { firebaseIdToken }` endpoint (current backend only has identifier + password login). |
| GPS → pincode | Real device GPS; reverse-geocode is mocked unless a key is set | Set `GOOGLE_MAPS_API_KEY` (Geocoding API) in `env.ts`. |
| Vehicle master DB, plate & VIN decode | `src/mocks/vehicles.ts` | Client's licensed provider (registration lookup / VIN decoder / TecDoc-style catalogue). Swap bodies in `vehicle.service.ts` and `catalog.service.ts`. |
| Inquiry, quotes, booking, orders, notifications, chat | In-memory store in `marketplace.service.ts`; paid orders move one status every 12 s so tracking looks live | New backend endpoints listed in comments, push/socket for status. |
| Payment | Simulated success |
| Complaints | In-memory; an open complaint moves to "In review" after 20 s | `POST /complaints` with photo upload, support panel replies. | Backend Razorpay order + signature verify (already in the existing backend). |
| Live map | Stylised route (`RouteMap`) | `react-native-maps` + rider GPS once the Maps key is set. |

Set `USE_MOCK_API` in `src/config/env.ts` once endpoints are ready. Never commit keys: `google-services.json` and `.env*` are git-ignored.

## Structure

```
src/
  config/env.ts            app config & placeholders
  theme/                   colours (contrast-checked), type scale, spacing
  components/              Button, Input, Card, Chip, OtpInput, SegmentedTabs, PlateBadge,
                           VehicleHero, FitmentList, StatusTimeline, RouteMap, States…
  navigation/              RootNavigator (auth → location → gateway → app), MainTabs, types
  screens/                 auth, gateway, home, vehicle, inquiry, services, order, account
  services/                auth, location, vehicle, catalog, marketplace (typed, swappable)
  mocks/                   vehicle master data, categories, catalogue, partners
  store/useAppStore.ts     user, location, vehicles, addresses, settings (persisted)
  types/models.ts          shared domain types
```

## Design

Dark canvas with the lilac → pink → violet hero gradient, white search button and pill tags from the client's reference, big bold numbers for key values, mint accent for the Business Partner side. All text colours are checked for at least 4.5:1 contrast. Touch targets are at least 48 px, every screen has loading, empty and error states, and inputs validate inline with plain messages.
