# PGInfo rent payment reconciliation

Cashfree checkout links and QR codes use one payment intent and one immutable Easy Split allocation. The ledger stores amounts in paise. Finance administrators configure a global commission, an organization override, or an exemption under **Finance → Cashfree rent collections**. Configure a commission before issuing a link. Owners submit bank details and complete Cashfree onboarding under **Money → Bank**. A Cashfree vendor must be active before the API accepts a new collection.

## Provider configuration

Set the Cashfree environment, API credentials, and public HTTPS webhook URL through the deployment secret store. Use `/api/v1/webhooks/cashfree` on the API host. Enable Easy Split in the relevant merchant environment and register payment success, refund, and vendor settlement notifications including reversals. Enable payment-link notifications if using the Cashfree Payment Links API. The API verifies the raw body using the webhook timestamp and HMAC before it looks up the order. Preserve the existing bank encryption key across application instances and backups. Apply the Cashfree Prisma migration to the same database used by the API and billing worker.

Set `CASHFREE_RENT_CHECKOUT_MODE=order` and `CASHFREE_RENT_CHECKOUT_URL` to the public `/api/v1/rent/pay` URL to use Cashfree Orders with hosted Checkout. Whitelist the checkout domain with Cashfree. The API signs and expires the shareable URL, while Cashfree handles the payment session. Mode `link` uses the separate Payment Links API if Cashfree has enabled it for the merchant.

Cashfree accepts the owner split as a fixed amount when creating the order or payment link. PGInfo sends the exact owner share and retains the remainder as commission before provider charges and taxes. Owner earnings estimates are gross, while bank settlements use the Cashfree settlement webhook amount. The billing worker rechecks unresolved captures, refunds, and vendor settlement links. An administrator can also reconcile a specific collection. Reported provider fees or bank totals can differ from the original quote. [Cashfree payment-link API](https://www.cashfree.com/docs/api-reference/payments/latest/payment-links/create-payment-link) · [Vendor settlement webhooks](https://www.cashfree.com/docs/payments/split/webhooks)

Enable `CASHFREE_AUTOPAY_ENABLED` after testing an authorized subscription with Easy Split, validating the payout and refund reports, and whitelisting the checkout domain in Cashfree. Set `CASHFREE_AUTOPAY_CHECKOUT_URL` to the public `/api/v1/rent/autopay` page and register subscription callbacks. Cashfree must activate the merchant Subscriptions profile and the tenant must have an email address. AutoPay uses on-demand monthly charges against an unpaid rent bill. The vendor percentage must express the exact owner share. If a fixed commission cannot be represented exactly, use a payment link. Changes to rent, commission, or settlement account require reviewing and replacing the mandate. The subscription refund API lacks an explicit vendor adjustment parameter. PGInfo records verified provider-initiated subscription refunds, and initiation with a vendor debit requires confirmation from Cashfree. [Cashfree subscription API](https://www.cashfree.com/docs/api-reference/payments/latest/subscription/create-subscription) · [Cashfree subscription refund API](https://www.cashfree.com/docs/api-reference/payments/latest/subscription/create-a-refund)

## Admin reconciliation

- Verify the gateway payment and ledger allocation before taking action on a disputed collection. **Apply to dues** is available for eligible link captures with an unchanged split and no refunds.
- A settlement ID identifies a vendor batch. Compare the batch status and bank reference with Cashfree and the owner’s bank statement. Processing, failed, and reversed batches are visible in the Cashfree dashboard.
- A link refund reserves the amount before submitting it to Cashfree. Retries in the same admin dialog reuse the request ID. Review the provider refund before changing the amount or starting a separate refund. Successful refunds reverse the original allocations and reopen dues when appropriate.
- **Legacy collections and payouts** covers Razorpay transactions initiated before cutover. Keep its webhook and historical credentials available until existing links, mandates, refund windows, and payout cases are resolved. Existing mandates must be cancelled at Razorpay and authorised again by tenants in Cashfree.

## WhatsApp templates

For the English `rent_reminder` template, set the dynamic Pay button to `https://app.pginfo.business/api/v1/rent/reminder#invite={{1}}`. Use `https://app.pginfo.business/api/v1/rent/reminder#invite=example` for Meta’s review sample. Once approved, set `META_WHATSAPP_RENT_REMINDER_BUTTON_PREFIX` to the Website URL prefix through the equals sign. Set `META_WHATSAPP_RENT_OVERDUE_BUTTON_PREFIX` only when Meta has separately approved that template with the same Pay button. The reminder link expires after seven days and loads the tenant’s outstanding balance when opened.

Use the languages and positional variables in `templates/templates.md`. The payment-link template uses `en_US` and six body fields. Set `META_WHATSAPP_PAYMENT_LINK_BUTTON_PREFIX` to the fixed URL prefix of the approved dynamic button. The generated checkout URL must match that prefix. For Orders with hosted Checkout, the approved button needs the PGInfo checkout origin and path. Verify a delivery in Meta before enabling customer messaging. Set `META_WHATSAPP_TENANCY_TEMPLATES_ENABLED` after verifying the approved welcome, expiry, and vacancy templates and their recipients. Tenant messages use the resident's WhatsApp preference. Vacancy alerts go to the configured property contact.

### Three additional rent templates

| Template | Positional body fields |
| --- | --- |
| `rent_autopay_mandate_invite` | Tenant, property, room, rent, billing day, authorization URL |
| `rent_autopay_failed_fallback` | Tenant, property, failed amount in rupees, payment URL or contact instruction |
| `rent_refund_confirmation` | Tenant, property, refunded amount in rupees, refund reference |

The supplied `payment_confirmation` is shared by link and AutoPay captures. Provider acceptance and later delivery confirmation are distinct. The API records the provider message ID or a sanitized delivery error.

## Verification

Run the integration tests against isolated PostgreSQL and Redis. The Cashfree test exercises Bank onboarding, commission configuration, payment link creation, signed webhooks, duplicate delivery, ledger allocation, settlement matching, and partial refunds with a stubbed provider. For production acceptance, use an authorised payer and vendor, then compare the owner bank credit, Cashfree report, tenant receipt, and refund adjustment in the same cycle.
