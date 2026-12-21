# Autozo Business Partner panel (new)

A fresh panel for Business Partners of the new Autozo app: parts sellers and suppliers, garages and mechanics, washing centres, tyre and battery dealers, towing / roadside, RTO agents, insurance and warranty advisors. It does not touch the old `autozo-provider/` and is not part of the deploy workflow.

Stack: Vite + React 18 + TypeScript + React Router (hash routes), same as `autozo-super-admin/`. It is built phone-first: on a phone it has a bottom tab bar, on a computer a sidebar. The same build can later be wrapped as an Android / iOS app (for example with Capacitor), so there is one code base for web and app.

## Run

```bash
cd autozo-partner
npm install
npm run dev        # http://localhost:5181
npm run build      # static files in dist/
```

Demo login: tap one of the demo businesses on the login page (or type its number), OTP `123456`. Any other 10-digit number starts a new registration.

| Demo business | Number | Categories |
| --- | --- | --- |
| Shree Auto Parts | 9415012345 | Spare parts (also has a white-label store) |
| Speed Motors Garage | 9415023456 | Garage, battery & alternator, specialist |
| City Car Care | 9415034567 | Garage, washing (photo / video proof) |
| Highway Rescue 24x7 | 9415045678 | Towing & roadside (SOS) |
| Easy RTO Seva | 9415056789 | RTO |
| Suraksha Insurance Desk | 9415067890 | Insurance, extended warranty |

## Screens

| Screen | What the partner does |
| --- | --- |
| Login | Mobile number → OTP → GPS pincode (can type it) |
| Register | Business type and all categories, specialist, GST / PAN, address, service area 5-50 km, KYC documents, bank account with bank auto update. Then waits for Autozo approval |
| Home | Online / offline, new requests with time left, orders that need action, open complaints, payout pending, rating, each category's extra step |
| New requests | Customer inquiries in their categories and area, SOS first. Quote with part type OEM / OES / Aftermarket, part number, brand, stock and quantity, price, delivery fee, time, warranty, note; or decline with a reason. Fill from catalogue |
| Orders & bookings | Category status engine: Booked → Accepted → Payment pending → Paid → Processing → Out for delivery → Completed → Closed, with labels per category. Accept / cancel before payment, hand to Autozo rider or deliver yourself, delivery OTP at hand-over, bill with CGST / SGST, status history, chat with the customer |
| Category extra steps | Spare parts: confirm part no. and stock on accept. Washing: before and after photo / video. Garage: job card and final bill. RTO: documents and RTO receipt. Insurance: policy PDF. Warranty: certificate. Battery: old battery pickup. Towing: dispatch right after accept, payment at drop |
| Products & services | Parts with part number, brand, OEM / OES / Aftermarket, stock (+ / −), price, fitment; services with time and price; show / hide; low stock tab |
| Messages & alerts | Category-wise alerts, two-way chat with customers (per order) and Autozo support |
| Complaints | Customer complaints on their orders, reply with a note and photo, Open → In review → Resolved |
| Earnings & payouts | Pending and paid payouts with bank reference, orders in each payout, bank account change, bank auto update on / off |
| Business profile | Service area 5-50 km, specialist, address, categories (adding one needs admin approval), KYC documents |

Buttons marked "Demo:" (approve as admin, customer books, customer pays) only exist so the flow can be shown without the customer app and Super Admin running.

## Demo data vs real

- All data comes from `src/mocks/data.ts`; the businesses, IDs and items are the same as in the Super Admin demo and the customer app. Changes last until the page is reloaded.
- Nothing sends real OTPs, notifications or money.
- To connect the backend, set `VITE_API_BASE_URL` (see `.env.example`). Screens only call `src/services/partner.service.ts`; planned routes are in `src/services/api.ts`.
- Not decided yet by the client, so not built: Autozo commission on payouts, and the licensed vehicle data provider for fitment.
