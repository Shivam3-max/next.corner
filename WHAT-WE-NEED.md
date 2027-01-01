# NextCorner: what I need from you

Nothing here blocks you from testing. The platform already runs in demo mode.
Prices were looked up on 1 January 2027, mostly from third-party pages. Check each one before paying.

**Do not send passwords or keys in chat.** Create the account, then paste the key into the server settings
file (`.env.local` on your computer, or the host's settings page). The exact names are in `.env.example`.

## Stage 1: before the first real shopper

| # | What | Why | What to do | Cost |
|---|---|---|---|---|
| 1 | Domain | The website address | Check and buy `nextcorner.in`. It showed no registration on 1 January. | Shown at checkout |
| 2 | Trademark check | Avoid renaming later | Ask a trademark agent to search "NextCorner" for apps, retail and delivery | Ask the agent |
| 3 | Company, PAN, GST, current account | Payments, SMS and shop agreements all ask for them | Ask your CA which company to use, and how GST applies to delivery | Ask your CA |
| 4 | Hosting | Puts the site online | One small server **with its own disk**. Vercel alone will not keep the current database. | Depends on host |
| 5 | Business mobile number | WhatsApp alerts and support | A new number that is not already used on the WhatsApp app | SIM plan |

## Stage 2: outside services

| # | Service | What it adds | What you create | Settings it fills | Cost |
|---|---|---|---|---|---|
| 6 | Google Maps Platform | Finds a Corner from any typed address | Google Cloud project with billing, Geocoding API only, key limited to our server | `GOOGLE_MAPS_SERVER_KEY` | India pricing lists 70,000 free requests a month, then $1.50 per 1,000 |
| 7 | MSG91 | One-time code to confirm mobile numbers | Account, DLT registration, one approved code template | `MSG91_AUTH_KEY`, `MSG91_OTP_TEMPLATE_ID` | About ₹0.15 to ₹0.25 per SMS, plus about ₹5,900 once for DLT |
| 8 | WhatsApp Cloud API | New-order alert on the shop's WhatsApp | Meta Business account, verified number, approved template `new_order_alert` with one blank for the order number | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | About ₹0.12 to ₹0.13 per message, plus GST |
| 9 | Razorpay | Online payment | Business account with KYC, then ask for **Route**, which splits money between shops | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | 2% listed for the gateway. Route is priced separately. |

**Start 7, 8 and 9 first.** Each one needs an outside approval.

**Risk with Razorpay Route:** Razorpay's own FAQ says accounts can be refused for not meeting a minimum turnover
or RBI transparency rules. A new company may not qualify at first. Until then we collect cash or UPI at the door.

## Stage 3: the first real Corner

| # | What | Detail |
|---|---|---|
| 10 | The sector | Confirm Sector 23, or name another. I also need its exact boundary. |
| 11 | 15 shops | Shop name, owner, mobile number, category, opening hours, and FSSAI, drug or GST number where it applies |
| 12 | Products | 100 to 200 fast sellers per shop with size, MRP and price. Use the Excel sheet from the shop's Products page. |
| 13 | Photos | One clear photo per product, plus the shop front. Drawings stand in until then. |
| 14 | One Runner | Name, licence, vehicle papers, insurance, and who employs them |
| 15 | UPI code | The company's UPI QR for the Runner to show at the door |

## Decisions only you can make

1. Is ₹999 a month plus ₹20 an order right for shops?
2. Is ₹15 delivery, free from ₹199, minimum Bag ₹99 right for shoppers?
3. Who answers when a shop does not accept an order in time?
4. Prescription medicines: stay out until a lawyer clears it. The demo pharmacy sells none.
5. When do shops get their money: daily, or weekly? Shopkeepers will ask this first.
6. Terms, privacy and refund pages: I can draft them, and a lawyer should check them.

## Still to build when the accounts are ready

- Online payment at checkout, refunds and shop payouts
- Moving to a larger database before we run several busy Corners
- Phone apps for the Play Store and App Store

## Sources
- Google Maps India pricing: https://developers.google.com/maps/billing-and-pricing/pricing-india
- WhatsApp pricing: https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing
- WhatsApp India rates (third party): https://whautomate.com/whatsapp-business-api-pricing-india
- MSG91 rates (third party): https://productgrowth.in/numbers/sms-otp-cost-india/
- DLT fee: https://www.infobip.com/docs/essentials/asia-registration/dlt-registration
- Razorpay Route FAQ: https://razorpay.com/docs/payments/route/faqs.md
- Razorpay pricing: https://razorpay.com/pricing/
