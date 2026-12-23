# Autozo Super Admin (new, web only)

A fresh web admin panel for the new Autozo app (customer app in `autozo-customer/`, PR #84).
It does not touch the old `autozo-admin/`; it is deployed to admin.anshpath.com.

Stack: Vite + React 18 + TypeScript + React Router (hash routes, so the build works from any static host).

## Run

```bash
cd autozo-super-admin
npm install
npm run dev        # http://localhost:5180
npm run build      # static files in dist/
```

All data comes from the common server, `anshpath-api`. While developing, start it first; the dev
server here sends `/api` to it. There are no demo logins. Until Firebase is connected, add test numbers
with a fixed OTP in the admin panel under Connections.

First visit: the page asks for the setup code (GitHub secret `ANSHPATH_SETUP_CODE`) and creates the
owner's login. After that the code is not used again.

## Screens

| Area | What admin can do |
| --- | --- |
| Dashboard | Counts, "needs your action" list, orders by status and category, latest orders |
| Customers | Search (name, phone, pincode, number plate), block / unblock (also in bulk), saved vehicles and orders |
| Business Partners | All categories, filter by category and verification, approve / reject (also in bulk), add partner, KYC documents, service area 5-50 km, specialist, washing photo/video proof, bank auto update |
| Riders | Online / on delivery / offline, KYC approve, rider payment due and paid, deliveries |
| Inquiries & Quotes | Every request and its quotes side by side: OEM / OES / Aftermarket, part no., brand, stock, price, ETA |
| Orders & Bookings | Status engine (Received → Accepted → Payment pending → Paid → Processing → Out for delivery → Completed → Closed), move to next step, cancel, assign rider, delivery OTP, full status history |
| Complaints | Open / in review / resolved with notes, customer text and photo |
| Notifications | Two-way: inbox with replies, send to all / customers / partners / riders with templates and phone preview |
| Payments | By status and date range, totals per gateway (Autozo and white-label gateways) |
| Settlements | Partner and rider payouts, mark as settled (one or many), bank details and auto update |
| Vehicle Master | Brand → model → years → fuel → variants, add model. The list is a starting point to correct and extend |
| Categories & Status | Turn categories on/off, status steps and the extra step per category |
| White Label | Own logo, own payment gateway, own GST, rider payment, 5-50 km area, bank auto update, setup checklist, go live / pause |
| Settings | Quote expiry, GST, delivery fee, service area limits, rider pay per delivery, OTP length, support contact |

Every list has search, sort (click a column), pages and CSV export.

## Real money and private data

- A settlement can be marked paid only for a verified bank account and with the bank's UTR.
- A white label store's private data opens only with a written reason, for 60 minutes. It is logged and
  the store owner is told.
- Firebase (login OTP), WhatsApp, payment and vehicle data accounts are entered on the Connections page.
