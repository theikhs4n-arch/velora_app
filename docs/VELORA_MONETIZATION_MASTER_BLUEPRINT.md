# VELORA Hybrid Creator Economy — Master Blueprint

Status: approved product direction; implementation staged behind security and operational gates.

## 1. Product decision

VELORA adopts a hybrid monetization model for every supported creator format:
- Novel: paid chapters, reader support, memberships, eligible advertising/revenue share, creator rewards.
- Comic: paid chapters/episodes, reader support, memberships, eligible advertising/revenue share, creator rewards.
- Serialized video: paid episodes, reader support, memberships, eligible advertising/revenue share, creator rewards.

Publishing access and monetization eligibility are separate. Existing direct-publishing rights for creators must remain intact. A creator may publish eligible free content without being enrolled in monetization. Do not silently change the five bottom navigation items or VELORA brand identity.

## 2. Monetization channels

1. **Paid access** — readers buy platform credits or use an approved payment method to unlock individual chapters/episodes or bundles.
2. **Creator support** — one-time tips/support with explicit creator attribution and clear fee disclosure.
3. **Memberships** — recurring tiers with defined benefits, renewal, cancellation, failed-payment and refund handling.
4. **Advertising and revenue share** — only eligible, policy-compliant inventory and qualified activity; no payment for artificial clicks, refreshes or incentivized ad views.
5. **Creator rewards** — campaign-based bonuses using published eligibility rules and anti-fraud review.
6. **Events and competitions** — sponsored or platform-funded prizes with published terms, judging criteria, prize pool and dispute process.
7. **VELORA reader points** — non-cash loyalty points for bounded, meaningful activity. Points are not withdrawable cash and must not be represented as creator earnings or cash-equivalent stored value.

## 3. Financial ledger and accounting invariants

Use integer minor currency units (for IDR, whole rupiah; do not use floating point) and explicit currency codes. Financial facts are immutable ledger entries; corrections are compensating entries, never edits/deletes of posted entries.

Required invariants:
- A posted journal transaction is balanced: total debits equal total credits per currency.
- A payment provider event is processed idempotently using a unique provider + event identifier.
- A business operation has a stable idempotency key; retries cannot create duplicate charges, unlocks, creator credits or payouts.
- Client applications cannot write balances, ledger entries, payment status, payout status or revenue-share calculations directly.
- A creator's withdrawable balance is derived from posted, settled ledger entries less holds, reversals and prior payouts.
- Pending payment is not spendable; payment confirmation comes only from a verified server-side provider webhook/API verification.
- Refunds, chargebacks and disputes create traceable reversals/holds and never erase original history.
- Every financial event has actor/source, correlation ID, timestamps, currency, amount, status and audit metadata.
- No service-role key, payment secret or webhook signing secret is shipped to browser code.

Recommended accounting concepts: platform clearing, payment processor clearing, reader credit liability, creator payable, platform commission revenue, refund/chargeback liability, payout clearing, reward expense and tax withholding payable. Final chart of accounts must be reviewed by an Indonesian accounting/tax professional before real-money launch.

## 4. Core data model (proposed, not yet migrated)

- `monetization_profiles`: creator enrollment, legal/KYC status, tax and payout eligibility metadata; sensitive identity documents stored outside public tables.
- `creator_products`: paid chapter/episode, bundle, membership offer; references works/chapters/video episodes without duplicating content.
- `orders` and `order_items`: buyer, amount, currency, pricing snapshot, status, idempotency key.
- `payment_attempts`: provider, provider reference, amount, status and verified timestamps; unique provider reference.
- `provider_webhook_events`: provider event ID, signature verification result, payload hash, processing status; avoid storing unnecessary sensitive payload.
- `wallet_accounts`: account owner and currency; not directly client writable.
- `ledger_transactions` and `ledger_entries`: immutable double-entry journal, unique source reference, debit/credit, amount, currency.
- `entitlements`: reader access grants for a specific chapter/episode/bundle, linked to a settled order; unique buyer + product entitlement.
- `creator_earnings`: reporting projection from ledger, not the source of truth.
- `payout_methods`: tokenized/verified destination metadata; never expose full bank credentials publicly.
- `payout_requests` and `payout_attempts`: requested, under_review, approved, processing, paid, failed, rejected, cancelled; include reviewer and provider reference.
- `creator_reward_campaigns`, `reward_qualifications`, `reward_awards`: versioned rules, eligibility evidence and ledger-backed award.
- `reader_points_accounts`, `reader_points_ledger`: separate non-cash points ledger, with expiry and reversal rules.
- `membership_subscriptions`: provider subscription reference, tier, renewal, cancellation and entitlement periods.
- `ad_revenue_periods` and `creator_revenue_allocations`: imported/verified network revenue and versioned allocation formula.
- `financial_audit_events`: append-only operational audit trail.

Do not create all these tables blindly. First compare live Supabase schema, existing tables, policies, triggers and functions. Use migrations that are additive, versioned, reversible where practical, and safe to re-run.

## 5. Transaction and entitlement lifecycle

1. Client requests a checkout; server calculates price and creates a pending order with idempotency key.
2. Server creates payment intent/session with provider; client receives only public checkout data.
3. Provider sends webhook; server verifies signature and fetches provider transaction status when needed.
4. A server-side database function locks the order, verifies amount/currency/merchant reference, checks idempotency, posts balanced ledger entries and grants entitlement exactly once.
5. Reader access checks entitlement on the server/RLS boundary; never trust a client-side "paid" flag.
6. Refund/chargeback creates compensating ledger entries and applies a defined entitlement policy.
7. Creator payable is calculated from the settled transaction and versioned revenue-share rules.

## 6. Revenue-share policy

Do not hard-code a percentage until unit economics are modelled. Publish a versioned policy with:
- gross transaction value;
- discounts, taxes and payment processor fees;
- platform commission;
- creator share;
- refunds/chargebacks and reserve;
- payout threshold and schedule.

Each sale stores the policy version and exact calculation snapshot used at settlement. Changes apply prospectively, with notice and creator acceptance where legally required.

## 7. Payout controls

Payouts remain disabled until all launch gates pass:
- creator identity and bank-account ownership verification appropriate to Indonesian requirements;
- verified payout provider and webhook/API reconciliation;
- minimum payout and fee disclosure;
- manual review for first payout, anomalous activity and high-risk accounts;
- velocity limits, account holds and dual-control approval for privileged operators;
- idempotent payout execution and provider reference uniqueness;
- failed payout retry/reversal handling;
- monthly reconciliation and downloadable statements;
- documented complaints, disputes, tax and privacy handling.

Never mark a payout paid because the browser says so. Only verified provider settlement can transition it to paid.

## 8. Security and privacy

- Enable RLS on all user-facing tables; deny-by-default.
- Use SECURITY DEFINER only when required, fixed `search_path`, explicit grants, input validation and minimal ownership.
- Revoke anonymous/authenticated direct writes to financial tables. Grant access only to narrowly scoped RPCs/Edge Functions.
- Keep privileged credentials in Supabase secrets/Edge Function environment, never in GitHub Pages.
- Verify webhook signatures and replay protection; persist event IDs before processing.
- Use row locks/serializable transaction patterns for order settlement, wallet spending and payout reservation.
- Apply rate limits, abuse detection, audit logs, least privilege and operator MFA.
- Separate public creator analytics from private identity/payment data.
- Define retention, access, deletion and breach response policies.

## 9. Creator Studio and reader experience

Creator Studio additions, without removing existing panels:
- Earnings overview (pending, available, on hold, paid);
- revenue breakdown by novel/comic/video and channel;
- transaction and payout history;
- monetization eligibility and policy status;
- product/paid access management;
- membership and support settings;
- reward campaign status;
- analytics with qualified views/readers and clear methodology.

Reader experience:
- clear price and unlock confirmation before checkout;
- receipt and purchase history;
- restore access across devices;
- transparent points balance and expiry;
- easy membership cancellation and support/refund route.

## 10. Implementation stages and acceptance gates

### Stage 0 — Repository and live database audit
Inventory schema, migrations, tables, constraints, indexes, RLS, grants, triggers, functions, Storage policies, auth and existing transactions. Confirm actual deployed schema from Supabase, not only SQL files in Git. No money movement.

### Stage 1 — Ledger foundation
Create accounting model, immutable journal, idempotency, server-only posting functions, audit events and test fixtures. Acceptance: balanced journal tests, duplicate event tests, concurrent settlement tests, RLS penetration checks. No live payouts.

### Stage 2 — Checkout and paid entitlements
Integrate one payment provider in test mode, verified webhooks, order lifecycle, unlock grants, refund and chargeback handling. Acceptance: end-to-end sandbox payment and reconciliation for all three content formats.

### Stage 3 — Creator support and earnings dashboard
Tips/support, creator payable projection, fee transparency and Creator Studio reporting. Acceptance: no direct client writes; all totals reconcile to ledger.

### Stage 4 — Payouts
KYC, payout destination verification, payout reservation, review, provider integration, reconciliation and statements. Launch only after legal/accounting/security sign-off and production provider credentials are configured by the owner.

### Stage 5 — Memberships and bundles
Recurring billing, renewals, cancellation, failed-payment grace periods, refunds and entitlements.

### Stage 6 — Ads and creator revenue share
Qualified activity measurement, ad-network policy compliance, invalid-traffic controls, allocation statements and reserves.

### Stage 7 — Reader points, rewards and events
Separate non-cash points ledger, campaign rules, fraud controls, expiry and award accounting.

### Stage 8 — Scale and governance
Creator dispute workflow, tax documents, sponsor reporting, audit exports, observability, incident response and policy versioning.

## 11. Non-goals and launch restrictions

- No fake/demo balance presented as real earnings.
- No client-side balance mutation.
- No real-money payout before verification and reconciliation.
- No ad-click/refresh rewards or guaranteed income claims.
- No assumption that the existing video pipeline is production-ready.
- No destructive schema reset or blanket RLS relaxation.
- No removal of existing VELORA brand, navigation, Creator Studio, Koleksi or direct-publish capability.

## 12. Current implementation status

The initial repository audit has inspected the committed SQL schema and front-end integration. This is not a live Supabase audit: actual deployed tables, RLS, grants, functions, triggers, Storage policies and auth configuration must be queried in the connected Supabase project before any financial migration. The accompanying preflight SQL is read-only. Real transaction and payout code is intentionally not enabled in this foundation PR.
