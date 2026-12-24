# Autozo Business Partner panel (new)

A fresh panel for Business Partners of the new Autozo app: parts sellers and suppliers, garages and mechanics, washing centres, tyre and battery dealers, towing / roadside, RTO agents, insurance and warranty advisors. It does not touch the old `autozo-provider/`; it is deployed to partner.anshpath.com.

Stack: Vite + React 18 + TypeScript + React Router (hash routes), same as `autozo-super-admin/`. It is built phone-first: on a phone it has a bottom tab bar, on a computer a sidebar. The same build can later be wrapped as an Android / iOS app (for example with Capacitor), so there is one code base for web and app.

## Run

```bash
cd autozo-partner
npm install
npm run dev        # http://localhost:5181
npm run build      # static files in dist/
```

All data comes from the common server, `anshpath-api`. While developing, start it first; the dev
server here sends `/api` to it. There are no demo logins. Until Firebase is connected, add test numbers
with a fixed OTP in the admin panel under Connections.

## Screens

| Screen | What the partner does |
| --- | --- |
| Login | Mobile number → OTP → GPS pincode (can type it) |
| Register | Business type and all categories, specialist, GST / PAN, address, service area 5-50 km, KYC documents, bank account with bank auto update. Then waits for admin approval |
| Home | Online / offline, new requests with time left, orders that need action, open complaints, payout pending, rating, each category's extra step |
| New requests | Customer inquiries in their categories and area, SOS first. Quote with part type OEM / OES / Aftermarket, part number, brand, stock and quantity, price, delivery fee, time, warranty, note; or decline with a reason. Fill from catalogue |
| Orders & bookings | Category status engine: Booked → Accepted → Payment pending → Paid → Processing → Out for delivery → Completed → Closed, with labels per category. Accept / cancel before payment, hand to Autozo rider or deliver yourself, delivery OTP at hand-over, bill with CGST / SGST, status history, chat with the customer |
| Category extra steps | Spare parts: confirm part no. and stock on accept. Washing: before and after photo / video. Garage: job card and final bill. RTO: documents and RTO receipt. Insurance: policy PDF. Warranty: certificate. Battery: old battery pickup. Towing: dispatch right after accept, payment at drop |
| Products & services | Parts with part number, brand, OEM / OES / Aftermarket, stock (+ / −), price, fitment; services with time and price; show / hide; low stock tab. Upload a file: Excel or CSV format to download, many items added or updated at once from .xlsx, .ods, .csv, .tsv or .txt, checked row by row before saving |
| Messages & alerts | Category-wise alerts, two-way chat with customers (per order) and Autozo support |
| Complaints | Customer complaints on their orders, reply with a note and photo, Open → In review → Resolved |
| Earnings & payouts | Pending and paid payouts with bank reference, orders in each payout, bank account change, bank auto update on / off |
| Business profile | Service area 5-50 km, specialist, address, categories (adding one needs admin approval), KYC documents |
