# NextCorner
Quick delivery for neighbourhood shops. Next.js 16 with SQLite built into Node (22.13 or newer).

    npm install
    npm run dev        # http://localhost:3950
    npm test           # order, money and access rules
    npm run build && npm start

| Side | Address | Demo username |
|---|---|---|
| Shoppers | `/` (try "Sector 23" or 160023) | none |
| Store | `/store` | any store address, such as `green-cart` or `morning-dairy` |
| Runner | `/runner` | `runner-23` |
| Admin | `/admin` | `admin` |

Demo passcodes are in `.env.example`. In production you must set your own before the first start.

- Business rules (fees, hours, limits): `lib/config.ts`
- Money: `lib/money.ts`. Shoppers pay NextCorner once per order; each shop's part stays owed until a payout covers it. Screens: `/admin/money` (payouts, Runner cash, UPI checks, refunds), `/admin/fees` (shop fee and receipts), `/runner/day`, `/store/earnings`.
- Business details and the UPI ID: `/admin/settings`, which also lists what is left before going live. Logins: `/admin/team`.
- Going live: [WHAT-WE-NEED.md](WHAT-WE-NEED.md). Signing shops: [onboarding/FIELD-PLAN.md](onboarding/FIELD-PLAN.md) and the visit tracker next to it.
- Outside services: `lib/services.ts`. MSG91, WhatsApp, Razorpay and Google Maps calls are written but untested against real accounts.
- Google Maps, pin codes and the two phone apps (`mobile/`): [APPS-AND-MAPS.md](APPS-AND-MAPS.md). Place search: `lib/pins.ts`. Live Runner position: `lib/track.ts`. Phone alerts: `lib/push.ts`. How pages talk to the apps: `lib/bridge.ts`.
- Order rules: `lib/orders.ts`
- Services (work a shop does, next to what it sells): `lib/offers.ts`. Printing is the first. Options and prices: `lib/print.ts`. Files: `lib/prints.ts`, kept in `data/prints`, private, deleted on their own and left out of backups. Admin switches printing on for a shop at `/admin/stores/<id>`; the shop sets its prices at `/store/print`.
- Demo shops and categories: `lib/catalog.ts`
- Ready-made catalogue (609 products with photos): `lib/master.json`, photos in `public/pics`. Admins see it at `/admin/catalogue`; a shop ticks what it sells under Products, "Choose products".
- Home page banners, aisle tabs and brand blocks: `lib/home.ts`
- Packed-product photos come from the brands' own stores. Get each brand's permission before the public launch. Vegetable and fruit photos are free to use with credit, shown at `/credits` (`lib/credits.json`); keep that page live.
- Light and dark colours: the two lists at the top of `app/globals.css`
- Joining a shop: `/admin/growth`, press the shop name, then use the Excel sheet and photo buttons. Shops can do the same under Products.
- Pitch sheet and joining form: `/pitch` (prices follow `lib/config.ts`). A ready PDF is in `onboarding/`.
- Uploaded photos are in `data/photos`. Back them up together with the database.
- To start fresh, stop the server and delete the files in `data/`.
- The database is one file, so run a single server with a persistent disk and back that file up.
- The shops are made up. Products are real, but prices are estimates: each shop must set its own.
