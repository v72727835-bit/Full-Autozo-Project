# Autozo White Label storefront

Each business on Autozo gets its own store: its own logo and colour, its own
payment gateway, its own GST, its own 5-50 km delivery area and its own choice
of who pays the delivery rider. Web first (Vite + React 18 + TypeScript, hash
routes), so it can be wrapped as an app later, like the Partner and Rider panels.

The start page (anshpath.com) is where a business opens its store.

## Run

```bash
cd autozo-storefront
npm install
npm run dev        # http://localhost:5183
npm run build      # type check + production build in dist/
```

All data comes from the common server, `anshpath-api`. While developing, start it first; the dev
server here sends `/api` to it. There are no demo logins. Until Firebase is connected, add test numbers
with a fixed OTP in the admin panel under Connections.

## Screens

Customer (`#/s/<slug>`): store home (pincode or GPS area check, vehicle by plate or
brand/model/year, parts that fit, search), cart and checkout (OTP login, slot,
own gateway or cash, the store's GST, delivery / visit charge), order tracking
(status steps, delivery OTP, rider, washing proof, RTO documents, tax invoice), store info.

Owner (`#/owner/<slug>`): home with setup checklist and money, orders with the
status engine (delivery OTP, washing proof needed before the next step, RTO
document check), items and services, logo and colour with phone preview,
payment gateway and tax, delivery area and rider payment, bank account with auto update.

## Addresses

An approved store opens at `<store>.anshpath.com`, and at its own domain once that domain points to the
server. Certificates are made by `anshpath-panels/store-domains.sh`. A separate Android app per store is
not built; a store can be added to the phone's home screen from the browser.
