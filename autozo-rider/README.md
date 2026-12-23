# Autozo Rider panel (new app)

Web panel for Autozo riders (delivery partners), built phone-first so it can be
wrapped as an Android/iOS app later. Same stack and look as the new Super Admin
(`autozo-super-admin`) and Business Partner (`autozo-partner`) panels.
Live on rider.anshpath.com. Old rider/provider folders are untouched. It is a web page, so the
live location is shared only while the page is open on the phone.

## Run

```bash
cd autozo-rider
npm install
npm run dev        # http://localhost:5182
npm run build      # type check + production build in dist/
```

All data comes from the common server, `anshpath-api`. While developing, start it first; the dev
server here sends `/api` to it. There are no demo logins. Until Firebase is connected, add test numbers
with a fixed OTP in the admin panel under Connections.

## Screens

- **Login**: mobile number + OTP, then pincode from GPS (can be changed).
- **Register** (new number): name, vehicle, number plate, start area, work area 5-50 km; documents (Aadhaar, driving licence, RC, insurance, photo, cancelled cheque); bank account with bank auto update. Then waits for admin approval.
- **Home**: online/offline, the current delivery with its next step, new jobs, today's deliveries and earnings.
- **Delivery jobs**: new job offers inside the work area (slider changes the area), active, delivered, not delivered.
- **Job**: accept or pass an offer; then the steps Going to shop → At shop (check the parcel and part number) → On the way → At customer → Delivered. Hand-over needs the customer's 4-digit delivery OTP; pay-on-delivery orders need the cash marked as collected; battery jobs need the old battery taken back. "Can't do it" hands the job back before pickup; "Can't deliver" returns the parcel to the shop. Each step shows what the customer and shop see (status engine).
- **Messages & alerts**: alerts for jobs and payouts, two-way chat with the customer, the shop and Autozo support.
- **Earnings & payouts**: fee per delivered job, payouts to the bank (UTR), bank auto update, cash collected on pay-on-delivery orders.
- **My profile**: vehicle, work area, documents.
