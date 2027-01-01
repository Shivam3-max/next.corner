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

- **RelyTask already has a Razorpay account:** in Account & Settings > Business website detail, add NextCorner as an extra website.
  Razorpay offers this only to accounts in its e-commerce category. It asks for the policy links, a sample invoice and a reason of at least 50 words, and checks it by hand.
- **No account yet:** create one for RelyTask Solutions with NextCorner as the website. Choose the business type with care. It cannot be changed later.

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

### Text to paste: reason for adding NextCorner

> NextCorner is a neighbourhood shopping platform owned and run by RelyTask Solutions. About fifteen independent local shops in one
> area list their products on it, and one shared delivery person brings orders to customers nearby. Each shop pays RelyTask Solutions
> a fixed monthly platform fee of ₹1,999. We need the payment gateway on this website to collect that monthly fee online and give each
> shop a receipt. We will ask for separate approval before collecting customer order payments on behalf of the shops.

### Ask Razorpay in writing

1. Our legal name is RelyTask Solutions and the brand is NextCorner. Is that accepted, and what will payers see on their statement?
2. Customers would pay us once for items from several shops, and we would pay the shops daily. Can we do this on a normal account, or must we use Route?
3. Route lists a minimum turnover: above ₹40 lakh domestic in FY25 or FY26. Is there any option for a new marketplace?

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

- https://razorpay.com/docs/payments/business-types-kyc-documents/
- https://razorpay.com/docs/payments/dashboard/account-settings/business-website-details/
- https://razorpay.com/docs/payments/route/
- https://razorpay.com/docs/payments/route/faqs.md
- https://msg91.com/help/dlt-registration-in-india/entity-registration-on-dlt-platform
- https://productgrowth.in/insights/consumer/sms-dlt-registration-india/ (third party)
