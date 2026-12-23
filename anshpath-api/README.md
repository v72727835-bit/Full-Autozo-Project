# anshpath-api

The common server of the änshpäth panels: super admin, business partner, rider, white label stores and the
customer app. It has its own process and its own database. autozo.org and its backend are not used or touched.

Node 22.13 or newer, Express, zod and the SQLite that comes with Node.

```bash
npm install
npm run dev         # http://127.0.0.1:4600
npm test
npm run typecheck
npm run build       # dist/server.cjs and dist/data; start it from inside dist/
```

## Settings

| Variable | Meaning |
| --- | --- |
| `ANSHPATH_SETUP_CODE` | At least 8 characters. Typed once in the admin panel to create the owner's login. Without it that page stays closed |
| `ANSHPATH_DATA_DIR` | Database, uploaded files, backups and the `secret` file. Default `var` |
| `ANSHPATH_SECRET` | At least 32 characters. Key for encrypting saved account keys. Left out, one is made in the data folder |
| `ANSHPATH_PUBLIC_URL` | Address used in payment links |
| `ANSHPATH_BASE_DOMAIN` | Stores open at `<store>.<this domain>` |
| `PORT` | Default 4600, on this machine only |

Firebase, WhatsApp, payment and vehicle data accounts are not settings here. The admin enters them on the
Connections page and they are saved encrypted. Until Firebase is connected, only the test numbers entered there can log in.

## Login OTP

Firebase sends the SMS. It needs a browser page for its robot check, so `/api/otp/frame` (`web/otp.ts`) does that one
step: the web panels open it in a frame (`anshpath-panels/ui/phone-check.ts`), the customer app in a web view. The page
gives back a session, the panel sends it with the code, and this server asks Firebase whether the code is right and for
which number. Only our own addresses and the store's own domain may open the page.

In Firebase: Blaze plan, Phone sign-in on, India allowed under SMS region policy, `anshpath.com` under Authorized domains.
Firebase sends login codes only. Order updates go to WhatsApp and to the updates list in each panel.

## On the server

A push to main runs `.github/workflows/deploy-anshpath-panels.yml`, which tests, builds and uploads, then runs
`anshpath-panels/server-deploy.sh`. That script puts the previous version back if the new one does not start or
if autozo.org answers differently.

- Service: `anshpath-api` (`journalctl -u anshpath-api`), with its own user `anshpath`
- Data: `/var/lib/anshpath`. Setup code: `/etc/anshpath-api.env`, from the GitHub secret of the same name
- Store addresses: `anshpath-domains.timer` runs `store-domains.sh` every 5 minutes. Let's Encrypt gives about
  50 new certificates a week for one domain, which limits how many new `<store>.anshpath.com` addresses can open in a week

## Backups

One copy of the database a day in `/var/lib/anshpath/backups`, 14 kept. They are on the same server and do not
include uploaded files or `secret`, so copy the whole `/var/lib/anshpath` folder somewhere else regularly. Without `secret` the
saved account keys cannot be read again.
