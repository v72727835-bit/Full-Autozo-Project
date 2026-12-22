# Autozo Rider panel (new app)

Web panel for Autozo riders (delivery partners), built phone-first so it can be
wrapped as an Android/iOS app later. Same stack and look as the new Super Admin
(`autozo-super-admin`) and Business Partner (`autozo-partner`) panels.
Runs on demo data; no backend link yet. Old rider/provider folders are untouched.

## Run

```bash
cd autozo-rider
npm install
npm run dev        # http://localhost:5182
npm run build      # type check + production build in dist/
```

Demo login: pick a demo rider on the login page, OTP `123456`.
Any other mobile number starts a new rider registration.

| Rider | Number | Shows |
| --- | --- | --- |
| Ravi Yadav (RD301) | 9839011223 | Online, a delivery at the shop, new jobs, payouts |
| Nitin Maurya (RD302) | 9792044556 | Offline rider |
| Suresh Pal (RD303) | 9415099812 | Delivery already on the way, 8 km work area |
| Aman Gupta (RD311) | 9026677881 | Waiting for admin approval |

## Screens

- **Login**: mobile number + OTP, then pincode from GPS (can be changed).
- **Register** (new number): name, vehicle, number plate, start area, work area 5-50 km; documents (Aadhaar, driving licence, RC, insurance, photo, cancelled cheque); bank account with bank auto update. Then waits for Autozo approval (`Demo: approve as admin` button).
- **Home**: online/offline, the current delivery with its next step, new jobs, today's deliveries and earnings.
- **Delivery jobs**: new job offers inside the work area (slider changes the area), active, delivered, not delivered.
- **Job**: accept or pass an offer; then the steps Going to shop → At shop (check the parcel and part number) → On the way → At customer → Delivered. Hand-over needs the customer's 4-digit delivery OTP; pay-on-delivery orders need the cash marked as collected; battery jobs need the old battery taken back. "Can't do it" hands the job back before pickup; "Can't deliver" returns the parcel to the shop. Each step shows what the customer and shop see (status engine).
- **Messages & alerts**: alerts for jobs and payouts, two-way chat with the customer, the shop and Autozo support.
- **Earnings & payouts**: fee per delivered job, payouts to the bank (UTR), bank auto update, cash collected on pay-on-delivery orders.
- **My profile**: vehicle, work area, documents.

## Backend later

Screens only call `src/services/rider.service.ts`. Set `VITE_API_BASE_URL` and
fill in the routes in `src/services/api.ts` (`/rider/...`) to switch from demo
data to the real API. Rider fee numbers in the demo (`riderFee` in
`src/mocks/data.ts`) are placeholders; Autozo sets the real rate.
