# VELORA Monetization — Database and Security Preflight Audit

Audit date: 2026-12-29  
Repository baseline: main at `39d2c5ccfc6f78db8db591e4303543c98d432dd4`  
Scope: committed repository SQL and front-end references. No live Supabase credentials or database introspection were available during this audit.

## Executive result

**Do not enable real-money transactions, creator balances or payouts yet.** The repository contains a content schema and creator publishing policies, but no verified financial ledger, payment webhook pipeline, entitlement ledger, payout workflow or reconciliation process.

The repository audit is useful for planning only. It cannot establish that the live Supabase database matches the SQL files or that the migrations were executed in the intended order.

## Findings

### Existing content foundation

The committed `supabase/velora_core_schema.sql` defines:
- profiles and creator_profiles;
- works with `kind` values novel, comic and video;
- work_chapters, comic_pages and video_episodes;
- likes, follows, comments, reading_progress and content_reports;
- RLS enablement and policies for these content tables.

The committed `creator_direct_publish.sql` and `velora_audit_repair_v1.sql` allow creator-owned works to be inserted/published and chapters/pages/episodes to be managed for eligible owner work. This publishing capability must be preserved.

### Financial system gaps

No committed SQL files were found defining:
- orders/payment attempts and verified provider events;
- double-entry ledger and immutable financial journal;
- creator payable/available/held balances;
- paid-content entitlements tied to settled orders;
- refunds/chargebacks/reversals;
- payout methods, payout requests, payout attempts and reconciliation;
- membership subscriptions;
- advertising allocation periods;
- creator reward campaigns and a separate non-cash points ledger.

### Security issues to resolve before implementation

1. The existing app is a browser PWA using the Supabase client. Financial state must never be trusted from browser writes.
2. The core schema has RLS enabled on content tables, but this does not establish security for future financial tables. Each financial table requires deny-by-default policies and explicit grants.
3. Existing creator publishing policies intentionally grant direct publishing. Keep those policies scoped to content tables; do not reuse their broad write pattern for wallets or transactions.
4. `velora_is_admin()` reads the JWT app_metadata role. Admin role issuance and privileged operator controls must be audited in the live project.
5. The repository contains several historical repair/permission scripts. Their actual application order and resulting live policy set are unknown. Inspect pg_policies and grants before writing a migration.
6. No payment provider, webhook signature validation, secret storage or server-side payment settlement flow is established by the repository files inspected.
7. Video episode records contain a `video_url`, but that alone does not establish secure video delivery, paid access enforcement or production video processing.

## Required live Supabase checks

Run the read-only `supabase/velora_monetization_preflight_audit.sql` in Supabase SQL Editor and retain its result sets. Confirm:
- expected tables/columns/constraints/indexes;
- RLS enabled/forced state;
- policies and roles;
- table/sequence/function grants;
- trigger/function definitions and SECURITY DEFINER search paths;
- Storage buckets and policies;
- migration history and actual project schema.

Do not paste secrets, service-role keys, bank details or identity documents into chat or GitHub.

## Decision

Proceed with documentation and read-only preflight only. Design financial schema after live results are reviewed. Do not run a speculative money-related migration or expose a wallet/payout interface that could imply real balances before backend settlement and reconciliation exist.
