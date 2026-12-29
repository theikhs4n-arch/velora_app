# VELORA Payment Provider Assessment (Indonesia)

Research date: 2026-12-29. This is a product/technical shortlist, not a statement that VELORA has an approved merchant account or that a provider has accepted VELORA's business model.

## Recommended evaluation order

### 1. Xendit / XenPlatform — strongest first candidate for marketplace-style payout and split routing

Official material describes:
- marketplace partner onboarding and KYC workflows;
- split/routed payments to sub-accounts;
- platform fee collection, transfers, bonuses/refunds;
- centralized transaction reporting and reconciliation;
- disbursement/payout capabilities.

Sources:
- https://www.xendit.co/id/products/sistem-pembayaran/
- https://www.xendit.co/en/marketplace-solutions/
- https://docs.xendit.co/docs/split-payments
- https://www.xendit.co/en-id/blog/understanding-how-a-payment-gateway-works-in-indonesia/

Important constraints:
- Split payment routes are currency-sensitive; the documented flow splits in the same currency.
- Xendit documentation notes split rules and API permission requirements. Confirm account/product eligibility, onboarding/KYC responsibilities, settlement timing, reserves, fees, refunds, chargebacks, and payout coverage directly with Xendit.
- Do not assume marketplace sub-account features are enabled for a newly registered account.

### 2. DOKU — alternative to assess for sub-account / marketplace requirements

DOKU publicly describes payment gateway products, payment links and sub-account capabilities, and lists its Indonesian PJP licensing status and payment methods.

Sources:
- https://www.doku.com/produk/payment-gateway

Confirm whether its current sub-account product supports VELORA's exact creator onboarding, split settlement, payout and reconciliation needs. Obtain written commercial and compliance confirmation.

### 3. Midtrans — candidate for checkout; assess payout and marketplace fit separately

Midtrans provides hosted checkout/payment links and API payment-link creation. Its public pricing page lists disbursement pricing. The public material reviewed here does not establish a dedicated marketplace sub-merchant split flow equivalent to the XenPlatform documentation.

Sources:
- https://docs.midtrans.com/docs/payment-link-overview
- https://docs.midtrans.com/docs/payment-link-via-api
- https://docs.midtrans.com/reference/create-payment-link
- https://midtrans.com/pricing

Use as a checkout candidate only if the settlement-to-creators process is separately approved and designed. Do not infer that payment-link support means marketplace split payouts are available.

## Provisional recommendation

Start technical/commercial discovery with **Xendit XenPlatform** because its public documentation most directly describes marketplace partner onboarding, split payments, platform fees and transfers. Keep DOKU as the second marketplace candidate and Midtrans as a checkout alternative. This is not a final selection: merchant underwriting, business-category acceptance, legal structure, KYC model, fees, reserves, support, payout SLAs and contract terms must be confirmed.

## Questions to send providers before choosing

1. Do you onboard a creator marketplace / UGC platform where creators sell digital serialized novels, comics and video episodes?
2. Must every creator be a sub-merchant, or can the platform collect and pay creators under an approved managed marketplace model?
3. Which party is merchant of record and responsible for refunds, chargebacks, consumer complaints and tax documents?
4. What KYC/KYB is required for the platform and every creator? Can underage creators be excluded or require guardian handling?
5. Are IDR split settlements supported? Can the platform retain commission and reserves?
6. What are the fees for QRIS, VA, e-wallet, cards, refunds, disputes, transfers and failed payouts?
7. What are settlement timelines, payout limits, bank coverage, daily velocity limits and reserve/hold policies?
8. Are signed webhooks, replay protection, event retries, reconciliation APIs and sandbox environments available?
9. Can subscriptions/recurring billing and refunds/partial refunds be supported?
10. Are there restrictions on user-generated content, fiction, comics, video, premium chapters, tips, membership and reward campaigns?

## Integration rule

The provider is an external money-movement rail, not VELORA's ledger. VELORA must still maintain its own immutable double-entry journal, idempotent settlement, entitlement state, creator payable, payout request state and reconciliation records. A provider dashboard balance must never be copied directly into a user's displayed creator balance without verified reconciliation.
