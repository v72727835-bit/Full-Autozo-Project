# Autozo White Label storefront

Each business on Autozo gets its own store: its own logo and colour, its own
payment gateway, its own GST, its own 5-50 km delivery area and its own choice
of who pays the delivery rider. Web first (Vite + React 18 + TypeScript, hash
routes), so it can be wrapped as an app later, like the Partner and Rider panels.

Runs on demo data only. No backend is connected yet.

## Run

```bash
cd autozo-storefront
npm install
npm run dev        # http://localhost:5183
npm run build      # type check + production build in dist/
```

## Demo

- First page lists 5 demo stores. "Reset demo" puts the demo data back
  (the demo keeps changes in the browser so the owner panel and the store
  update each other, even in two tabs).
- Customer and owner OTP: `123456`. Customer demo number `9876543210`.
- Owner numbers are on each store card; the owner login page has "Fill demo login".
- Demo pincodes: 221001, 221002, 221005, 221010, 221104 (Varanasi), 231001 (Mirzapur),
  231216, 231225, 231217 (Sonbhadra), 226001, 226010, 226012, 226016 (Lucknow).
- Number plates: UP65AB1234, UP65CK7788, UP64BT4521, UP32HX9090.

| Store | Shows |
| --- | --- |
| Shree Auto Parts (WL01) | Parts by plate or model, OEM/OES/Aftermarket, part number search, Cashfree, own rider paid by the store |
| Balaji Spare Mart (WL02) | Parts + tyres, PayU, Autozo rider paid by Autozo, 15 km area, bank auto update off |
| Prime Car Wash Studio (WL03) | Setup state until the owner connects a gateway and GSTIN; before/after photo + video proof |
| Speed Motors Garage (WL04) | Garage specialist line, battery with old battery exchange, alternator repair, PhonePe |
| Easy RTO Seva (WL05) | RTO work with document upload and checks, Paytm |

WL01-WL03 are the same businesses as the Super Admin demo. WL04 and WL05 are
storefront-only demo stores so every asked category has a store to try.

## Screens

Customer (`#/s/<slug>`): store home (pincode or GPS area check, vehicle by plate or
brand/model/year, parts that fit, search), cart and checkout (OTP login, slot,
own gateway or cash, the store's GST, delivery / visit charge), order tracking
(status steps, delivery OTP, rider, washing proof, RTO documents, tax invoice), store info.

Owner (`#/owner/<slug>`): home with setup checklist and money, orders with the
status engine (delivery OTP, washing proof needed before the next step, RTO
document check), items and services, logo and colour with phone preview,
payment gateway and tax, delivery area and rider payment, bank account with auto update.

## Not in this build (client has not asked)

Own domain or app per business, multi-branch, revenue fees, refund workflow,
analytics, staff permissions.

## Backend later

`src/services/api.ts` lists the planned routes. Set `VITE_API_BASE_URL` to switch
from demo data. `VITE_STORE_SLUG` locks one build to one business (no store list).
Gateway secrets must live encrypted on the server only, and a bank change should
ask for an OTP on the owner's number before it is saved.
