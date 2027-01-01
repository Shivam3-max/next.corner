# NextCorner: Google Maps and the phone apps

Never send passwords or keys in chat, and never put them in this public repository.

| | For | Android and iPhone ID |
|---|---|---|
| **Website** | Everyone, plus Admin | nextcorner.in |
| **NextCorner** app | Shoppers | `in.nextcorner.shop` |
| **NextCorner Partner** app | Stores and Runners. The login decides which desk opens | `in.nextcorner.partner` |

All three use one server and one database, so an order placed anywhere shows everywhere. The apps open the live
website inside a real app, and add alerts, live Runner location and a store screen that stays awake. A change to the website reaches
both apps at once, with no new store upload.

## Order of work

1. Private limited company, its bank account and GST. Both stores want the **registered company name**.
2. Free D-U-N-S number in that exact name. Apple says up to 5 business days; Google says up to 30 days. Apply first.
3. Google Maps keys (below). These don't have to wait for the company.
4. Apple and Google store accounts, as an **organisation**.
5. Expo and Firebase accounts, then the first store builds.
6. Real shops in one Corner, then fresh screenshots, then send for review.

## Google Maps keys

1. Open console.cloud.google.com, create a project called NextCorner and add billing. Google asks for a card.
2. Turn on **Maps JavaScript API** and **Geocoding API** only.
3. Make key 1, for the screen: restrict it to websites `https://nextcorner.in/*` and to Maps JavaScript API. Put it in Hostinger as `GOOGLE_MAPS_BROWSER_KEY`.
4. Under Map management, make a JavaScript map ID. Put it in `GOOGLE_MAPS_MAP_ID`.
5. Make key 2, for the server: restrict it to Geocoding API. Put it in `GOOGLE_MAPS_SERVER_KEY`. Never show this one to anyone.
6. Under Quotas, set a daily limit on both (2,000 is plenty to start), and add a budget alert.

India pricing lists 70,000 free uses a month for each of the two. One opened map is one use.
Without keys, everything still works: pin codes, GPS, distance, minutes, and directions in the Google Maps app.

## Pin codes

19,238 pin codes with place names, kept on our own server, so searches are free. From GeoNames (CC BY 4.0), credited at `/credits`.
Keep that credit. To refresh the list, follow the top of `scripts/pincodes.mjs`.
Its map points are only as exact as the district, so they never decide whether we deliver. The Corner's own pin codes, centre and size do that.

## Store accounts

| | Fee | Needs |
|---|---|---|
| Apple Developer Program | 99 USD a year | D-U-N-S, legal company name (no brand names), a website on the company's domain, someone with authority to sign. In India, enrol in the Apple Developer app on an iPhone |
| Google Play Console | One-time, shown at sign-up | D-U-N-S. Name and address must match the payments profile |
| Expo | Free plan: 15 Android and 15 iPhone builds a month | Email |
| Firebase | Free for alerts | Google account |

A new **personal** Google Play account must first run a test with 12 people for 14 days. That is one more reason to use the company.

## First store build

On any computer with Node, in the `mobile` folder:

1. `npm ci`, then `npx eas-cli login`
2. `APP_VARIANT=shopper npx eas-cli init` and the same with `partner`. Copy each project ID and your Expo username into `projects.json`. Alerts need this.
3. In Firebase, add both Android IDs to one project and download `google-services.json`. Save it in Expo as a secret **file** variable named `GOOGLE_SERVICES_JSON`. In Expo's credentials page, upload the Firebase service account key for FCM V1.
4. `APP_VARIANT=shopper npx eas-cli build --platform all --profile shopper`, then the same with `partner`
5. `APP_VARIANT=shopper npx eas-cli submit --platform all --profile shopper`, then the same with `partner`
6. So nextcorner.in links open the apps, copy Play Console's app-signing SHA-256 into `ANDROID_SHOPPER_SHA256` and `ANDROID_PARTNER_SHA256`, and Apple's team ID into `APPLE_TEAM_ID`.

Test builds need no account: GitHub > Actions > Phone apps makes Android installers on every change to `mobile`.

## Listings

### NextCorner
- **Name:** NextCorner
- **Subtitle (Apple) / short description (Google):** Your corner shops, delivered
- **Category:** Shopping (Apple), Shopping (Google)
- **Description:**

  Your corner shops, in one Bag.

  Fill one Bag from the shops around your corner. One Runner collects everything and brings it to your door.

  • Groceries, fruit, vegetables, dairy, snacks, home needs and more
  • Every shop sets its own price, and you see it before you order
  • One flat delivery charge, shown before you pay
  • Watch your Runner on the map
  • Pay at the door by UPI or cash
  • Something not right? Use Easy Swap within 24 hours

  NextCorner opens one neighbourhood at a time. Enter your pin code to see whether your Corner is open, or ask us to open it.

- **Keywords (Apple):** grocery,delivery,vegetables,fruit,milk,local shops,neighbourhood,daily needs

### NextCorner Partner
- **Name:** NextCorner Partner
- **Subtitle / short description:** For NextCorner stores and Runners
- **Category:** Business
- **Description:**

  For stores and Runners who work with NextCorner. You need a login from your Corner Manager.

  Stores: hear every new order, accept and pack it, change prices and stock, and see what you have earned.
  Runners: see where to collect, get directions, and hand over with a delivery code.

  While a Runner carries an order, the app shares their location so shoppers can see them coming, even with the screen off. It stops when the trip ends.

### Both
- Privacy policy: `https://nextcorner.in/help/privacy`
- Support: `https://nextcorner.in/help/contact` (fill in Admin > Settings first)
- Delete account: `https://nextcorner.in/help/delete`

## Privacy answers for both stores

Nothing is used for advertising or tracking, and nothing is sold. Data is encrypted on the way.

| Data | Shopper app | Partner app | Why |
|---|---|---|---|
| Name, phone, address | Yes, linked | No | Delivery |
| Exact location | Yes, only when asked for | Yes, on trips, also in the background | Find the Corner and door; show the Runner |
| Order history | Yes, linked | No | Orders and swaps |
| Messages to shops | Yes, linked | Yes | Support |
| Payment details (UPI ID or bank account) | No | Yes, entered by the shop | Daily payouts |
| Photos | No | Yes, chosen by the shop | Product pictures |
| Device alert ID | Yes, linked | Yes | Alerts |

Google also asks about the Partner app's **foreground service (location)**. Answer: a Runner presses Collected, the app shows a
fixed notice, and sharing stops at delivery. Record a short video of exactly that.

## Notes for the reviewers

Reviewers must be able to get in, or they refuse the app.
- Partner: make one store and one Runner login for review in Admin > Logins, and give them in the review form.
- Shopper: once SMS codes are on, set a made-up number and code in `REVIEW_PHONE` and `REVIEW_CODE`. Clear both after approval.
- Tell them a pin code where a Corner is open.
- Say that we sell real goods delivered to a door, so Apple's own in-app payment does not apply.

## Honest risks

- **Apple may refuse an app it sees as only a website** (guideline 4.2). Ours has alerts, live trips, native location and a kept-awake store desk, but this is their decision. If they refuse, the next step is rebuilding the main shopper screens natively. Google Play is usually easier, so send Android first.
- **An app with no open Corner looks empty** and can be refused. Submit after the first Corner is open with real shops.
- **Without SMS codes**, the website and the app keep separate orders for the same person. Once MSG91 is on, confirming the mobile number joins them.
- Not yet tried: alerts on a real phone, maps with your own key, store uploads, Razorpay inside the apps.

## Sources
- Apple enrolment: https://developer.apple.com/support/enrollment/
- Apple D-U-N-S: https://developer.apple.com/support/D-U-N-S/
- Google Play account details: https://support.google.com/googleplay/android-developer/answer/13628312
- Google Play testing rule: https://support.google.com/googleplay/android-developer/answer/14151465
- Apple account deletion: https://developer.apple.com/support/offering-account-deletion-in-your-app
- Expo pricing: https://expo.dev/pricing
- Google Maps India pricing: https://developers.google.com/maps/billing-and-pricing/pricing-india
