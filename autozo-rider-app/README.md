# änshpath Rider for Android

The rider's phone app (React Native CLI). The web version is `autozo-rider`; both use the same
account and the same server, `anshpath-api`, and follow the look in `anshpath-panels/ui/README.md`.

What the app adds to the web version: while the rider is online, the location keeps going to the
server and new jobs ring, also with the screen off or another app open.

## Run and check

```
npm install
npm start            # Metro, then `npm run android` with a phone or emulator connected
npm test
npx tsc --noEmit && npx eslint . --ext ts,tsx,js
```

There is no demo data and no demo login. The server address is the first line of
`src/config/env.ts`. To try the app against a server on your computer, start `anshpath-api` with an
empty data folder and run `node e2e/seed.mjs setup`: it makes one shop, one customer and one approved
rider, and prints the login. `node e2e/seed.mjs job` creates a delivery near that rider.

## Where things are

- `src/screens`: Login, VerifyOtp, Register (3 steps), Home, Jobs, Job (offer, running, closed),
  Earnings, Payout, Bank, Vehicle, Documents, Messages, Chat, Profile.
- `src/components/Screen.tsx` and `Header.tsx`: every page has a fixed black header, and only the
  part under it scrolls. New pages must use them.
- `src/services/session.ts`: the only link between screens and server. A change is saved there first.
- `src/i18n/hi.ts`: Hindi. The English line in the code is the key; a test fails when one is missing.
- `android/.../DutyService.kt`: the foreground service. It starts when the rider goes online (or has a
  delivery), sends the location, shows new alerts as notifications, and stops by itself.

## APK

`.github/workflows/build-rider-new-apk.yml` builds the APK and runs `e2e/phone.py` on an emulator: login,
online, a job with the screen off, delivery with OTP and cash, chat, log out. On main it publishes the
pre-release `rider-app-preview-<run>` and starts the panel deploy, which puts it on
`rider.anshpath.com/anshpath-rider.apk`.

The APK is signed with the debug key. The Play Store needs an own signing key, and a phone has to
remove the debug version before it accepts the store version. Only Android is set up.
