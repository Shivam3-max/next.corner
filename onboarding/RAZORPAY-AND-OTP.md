# Razorpay and OTP: how to apply

Both are applied for by **RelyTask Solutions**, with its GST. **NextCorner** is the brand name.
Checked on 1 January 2027. Lines marked (ask) were not answered by the official pages.

**Never put PAN, Aadhaar, bank details, passwords or keys in this public repository or in a chat.**

## Order of work

1. Developer puts NextCorner on its domain. Razorpay wants a live website.
2. You fill in Admin > Settings: business name, address, support phone, email.
3. You start the Razorpay and DLT applications on the same day. DLT is the slower one.
4. Developer pastes the keys into the server settings. Test first, then live.

## Part 1: Razorpay

### What it will be used for

| Money | Whose money | When to switch on |
|---|---|---|
| ₹1,999 shop fee | Yours, for your service | As soon as the live keys arrive |
| Customer orders | Partly the shops' money | Only after Razorpay and your CA agree, in writing |

Until the second one is approved, customers pay cash or scan your UPI code, as now.

### Which route to take

RelyTask Solutions already has an approved Razorpay account for its own website. Before adding another website, Razorpay's dashboard says
it **must follow the same business model as the first site**. For a different model it asks for a separate account, which can use the same login.

RelyTask is an agency. NextCorner is a shopping platform for many shops. That looks like a different model, so:

1. **Best route: a separate account for NextCorner**, made from the same login, with the business described as it really is.
   Razorpay's own guide allows several accounts on one mobile number and email: Dashboard, **Create A New Account**, then business checks again.
   The guide does not say whether two accounts may share one PAN and GST (ask).
   GST allows extra trade names on one number, so add NextCorner to RelyTask Solutions' GST registration.
   A later private limited company has its own PAN, so it needs its own GST and its own Razorpay account.
2. Ask Razorpay support first, with the message below, so the new account is set up correctly the first time.
3. Don't add NextCorner as an extra website on the agency account unless support says yes in writing. A wrong description can get payments held.

The dashboard gives 24 to 48 hours for checking an added website. A new account does its own business check.

### Message to send Razorpay support

> We are RelyTask Solutions and already have an approved account for our agency website. We are launching NextCorner, a neighbourhood
> shopping platform run by the same business, with the same PAN and GST. Independent neighbourhood shops list products after we approve each one. Each shop pays us a
> fixed monthly platform fee of ₹1,999. Later we would also like customers to pay us once for an order that may include items from several shops, and we would pay
> each shop its share daily.
>
> 1. Should NextCorner be a separate account, or can it be added to our existing one?
> 2. Can we start by collecting only the monthly platform fee?
> 3. For customer orders, can we collect on a normal account and pay shops ourselves, or must we use Route? We are new and below the Route turnover limit.
> 4. What name will payers see on their statement?

### Papers to keep ready

| If RelyTask Solutions is a | Razorpay asks for |
|---|---|
| Proprietorship | Two of: GST certificate, Udyam certificate, Shop & Establishment certificate, IEC, postpaid mobile bill. Also the owner's PAN, address proof and bank account |
| Partnership | Partnership deed, registration certificate if registered, firm PAN, bank account, owners' PAN, Aadhaar and share |
| LLP | Incorporation certificate or LLP deed, LLP PAN, bank account, signatory's PAN, address proof and authority letter, owners' details |
| Private limited | Incorporation certificate, MOA, AOA, company PAN, bank account, board resolution, details of owners above 10% |

The bank account should be in the same name as the GST registration.

### Website links to give

Replace the domain with yours.

- Terms: `https://YOUR-DOMAIN/help/terms`
- Privacy: `https://YOUR-DOMAIN/help/privacy`
- Cancellations and refunds: `https://YOUR-DOMAIN/help/refunds`
- Contact: `https://YOUR-DOMAIN/help/contact`

### Text to paste: what the business does

> NextCorner is a neighbourhood shopping platform owned and run by RelyTask Solutions. Independent local shops in one
> area list their products on it, and one shared delivery person brings orders to customers nearby. Each shop pays RelyTask Solutions
> a fixed monthly platform fee of ₹1,999. We need the payment gateway on this website to collect that monthly fee online and give each
> shop a receipt. We will ask for separate approval before collecting customer order payments on behalf of the shops.

### After approval (developer)

1. Use the **test** keys first: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
2. Turn on automatic capture. Add a webhook for `payment.captured` at `https://YOUR-DOMAIN/api/razorpay`.
3. Sign in as a shop, open Earnings, pay with Razorpay's test details, and check that a receipt appears and the shop can open.
4. Switch to live keys. Pay one real fee and check it reaches the bank.
5. Only after approval for customer orders, set `RAZORPAY_SHOPPERS=1`.

## Part 2: Phone OTP

Indian rules need the sender and the message registered (called DLT) before any business SMS goes out. MSG91 sends the SMS.

1. Create an MSG91 account for RelyTask Solutions.
2. Register the business on a DLT platform. Keep ready: PAN, GST certificate, signatory's ID, and an authority letter on letterhead.
3. Ask for a sender name, such as `NXTCRN`.
4. Submit the message below as a service message.
5. Link the approved sender and message in MSG91, create the OTP template there, and give the developer `MSG91_AUTH_KEY` and `MSG91_OTP_TEMPLATE_ID`.

Message to register:

> {#var#} is your NextCorner code. It is valid for 10 minutes. Do not share it with anyone. - RelyTask Solutions

Plan for a few days to two weeks. A third-party guide lists about ₹5,900 once for DLT, and SMS at about ₹0.15 to ₹0.25 each.

### How it works in the app

- The customer confirms their number once, at checkout. The same phone is not asked again.
- A code lasts 10 minutes and allows 5 tries. One number can ask for 4 codes an hour.
- The whole site sends at most 200 codes an hour, so nobody can run up your SMS bill. Change `otpPerHour` in `lib/config.ts` as you grow.
- To try it without SMS, a developer can set `OTP_TEST=1` on their own computer. It does nothing on the live server.

## Ask your CA

- Does ₹1,999 include GST, or is 18% added? With GST added, the shop pays ₹2,358.82.
- Can RelyTask Solutions collect customers' money and pay the shops, and how fast must it pay?

## Sources

- https://razorpay.com/docs/payments/set-up (several accounts)
- https://www.taxscan.in/gst-portal-facilitates-addition-of-additional-trade-name-under-same-gstin/180405 (third party)
- https://razorpay.com/docs/payments/business-types-kyc-documents/
- https://razorpay.com/docs/payments/dashboard/account-settings/business-website-details/
- https://razorpay.com/docs/payments/route/
- https://razorpay.com/docs/payments/route/faqs.md
- https://msg91.com/help/dlt-registration-in-india/entity-registration-on-dlt-platform
- https://productgrowth.in/insights/consumer/sms-dlt-registration-india/ (third party)
