# NextCorner: going live

The platform runs fully on cash and your own UPI scanner. Everything marked **Must** comes before the first real shopper.
Prices were looked up on 1 January 2027, mostly from third-party pages. Check each one before paying.

**Never send passwords or keys in chat, and never put them in this public repository.** Paste each key into the
host's settings page. The exact names are in `.env.example`.

## How the money moves

1. The shopper pays **NextCorner once** for the whole Bag, even when it comes from several shops. It is one scanner, never the shops' own.
2. The Runner shows a code made for that order, with the amount and order number filled in, or takes cash.
3. Admin > Money splits the order. Each shop is owed the full price of its own items. The ₹20 delivery charge stays with NextCorner.
4. You check each UPI payment against your bank statement, collect the Runner's cash, pay each shop, and record it.
5. Each shop sees what is due, what was sent, and its fee receipts on its Earnings page.

Nothing here sends money by itself. You make each transfer, then record it.

## Prices

- Shop: **₹1,999 flat every month**, nothing per order. A new shop opens only after its first payment. Five days after the fee ends, the shop closes to new orders until it pays.
- Shops are paid **every day**, the full price of their delivered items.
- Shopper: item prices plus **₹20 delivery on every order**. Minimum Bag ₹99.

## Must do

| # | What | Who | Detail |
|---|---|---|---|
| 1 | CA check | You | Ask the questions below before collecting money for other shops |
| 2 | OTP | You | Phone codes stop fake orders. Apply through MSG91 and DLT, see `onboarding/RAZORPAY-AND-OTP.md` |
| 3 | UPI ID | You | Enter it in Admin > Settings, then scan the ₹1 test code. Use a **business** UPI ID: some UPI apps block codes with a preset amount on personal IDs |
| 4 | Business name, address, support number, email | You | Same page. Receipts and the contact page use them |
| 5 | Hosting | You and Claude | Hostinger Node.js app. Steps are below |
| 6 | Domain | You | `nextcorner.in` was registered through Hostinger on 1 January 2027. Confirm it is in your account |
| 7 | Trademark check | You | Ask an agent to search "NextCorner" for apps, retail and delivery |
| 8 | FSSAI licence | You | Platforms listing food need their own central licence. Food shops must each give a valid number |
| 9 | Lawyer check | You | The drafts at `/help/terms`, `/help/privacy` and `/help/refunds`, and the brand photos we show |
| 10 | One Runner | You | Name, licence, vehicle papers, insurance, and who employs them |
| 11 | First shops | You | At least one shop and one Runner opens a Corner. Aim for 8 or more before telling shoppers |

## Questions for your CA

- Can RelyTask Solutions collect money for NextCorner, or should NextCorner have its own firm and current account?
- As an e-commerce operator, do we need GST registration from day one, GST TCS (0.5%) and income-tax TDS (0.1%) on shops' sales?
- Can shops without GST sell through us?
- How do we bill the ₹1,999 fee and the ₹20 delivery charge with GST?
- Do RBI payment-aggregator rules affect holding shoppers' money before paying shops, and how fast must we pay?

## Outside services

| Service | What it adds | Settings it fills | Cost |
|---|---|---|---|
| MSG91 | Confirms mobile numbers, which stops most fake orders | `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID` | About ₹0.15 to ₹0.25 per SMS, plus about ₹5,900 once for DLT |
| Razorpay | Shops pay ₹1,999 online and open by themselves. Customer orders later, with `RAZORPAY_SHOPPERS=1` | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | 2% listed for the gateway |
| WhatsApp Cloud API | New-order alert on the shop's WhatsApp | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | About ₹0.12 to ₹0.13 per message, plus GST |
| Google Maps | Finds a Corner from any typed address | `GOOGLE_MAPS_SERVER_KEY` | 70,000 free requests a month in India pricing |

Each one waits on an outside approval, so apply early. Start with MSG91 and Razorpay: papers, text to paste and steps
are in [onboarding/RAZORPAY-AND-OTP.md](onboarding/RAZORPAY-AND-OTP.md).

**Razorpay:** start with test keys. Turn on automatic capture, and add a webhook for `payment.captured` at
`https://YOUR-DOMAIN/api/razorpay`. Shoppers can pay once the Runner has every bag, because that is when the bill stops
changing. The code is checked with made-up messages only. It has **not** run against a real Razorpay account yet.

**Splitting automatically (Razorpay Route):** Razorpay's FAQ says accounts can be refused below a minimum turnover.
Until you qualify, pay shops yourself from Admin > Money.

## Putting it live on Hostinger

nextcorner.in was registered through Hostinger on 1 January 2027. In Hostinger's panel:

1. Websites > Add website > **Node.js web app** > import from GitHub > `next.corner`, branch `main`.
2. Framework Next.js, Node **24** (22.13 is the oldest that works). Build command `npm run build`, start command `npm start`.
3. Add one environment variable before the first start: `DEMO_ADMIN_PASSCODE`, a long passcode only you know. Type it in Hostinger, never in chat or this repository.
   Leave `DEMO_SHOPS` unset, so there are no made-up shops.
4. Connect the domain `nextcorner.in` and turn on SSL. Sign-in does not work without HTTPS.
5. Open `/login?for=admin`, sign in as `admin`, change the passcode, then fill in Admin > Settings.

Good to know:

- Orders, shops and photos are kept in `nextcorner-data` in the account's home folder, **outside** the app. Updates replace the app, not this folder.
  Hostinger's pages don't promise this, so check it: make a Corner, redeploy, and see that the Corner is still there. Do this before the first real shop.
- To keep the data somewhere else, set `DATA_DIR`.
- The server makes a checked backup by itself every day and keeps 14, in `nextcorner-data/backups`. Download one every week: a backup on the same server is lost if the server is.
- Hostinger's Linux is too old for Next.js's fast builder, so `npm run build` uses `--webpack`. Keep that flag, or the site won't build there.
- Run one copy only. SQLite and several servers don't mix. Vercel will not keep this database.
- Every push to `main` goes live by itself once connected.
- Admin > Settings has a live checklist. Real shoppers come only when every "must" line is ticked.

## Decisions only you can make

1. Who answers when a shop does not accept an order in time?
2. Prescription medicines stay out until a lawyer clears them.

## Sources
- FSSAI on e-commerce food businesses: https://fssai.gov.in/upload/advisories/2024/12/674efa161d756Adobe%20Scan%203%20Dec%202024.pdf
- TDS on e-commerce sales: https://incometaxindia.gov.in/w/section-194-o-6
- GST TCS: https://www.taxmann.com/post/blog/what-is-tcs-tax-collected-at-source-under-gst/
- RBI payment aggregator directions: https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896
- Razorpay Route FAQ: https://razorpay.com/docs/payments/route/faqs.md
- Razorpay pricing: https://razorpay.com/pricing/
- WhatsApp India rates (third party): https://whautomate.com/whatsapp-business-api-pricing-india
- MSG91 rates (third party): https://productgrowth.in/numbers/sms-otp-cost-india/
- DLT fee: https://www.infobip.com/docs/essentials/asia-registration/dlt-registration
- Google Maps India pricing: https://developers.google.com/maps/billing-and-pricing/pricing-india
