# VELORA Live Supabase Preflight — Findings

Audit timestamp: 2026-12-29T15:18:45Z (from the exported read-only catalog snapshot).
Source: owner-exported `velora_audit_json` from the Supabase SQL Editor. This is a metadata snapshot, not a penetration test and not a review of provider credentials or live payment flows.

## Executive decision

**Do not deploy monetization or real-money payout migrations yet.** The live project already contains `purchases` and `entitlements`, so a new design must extend or safely replace their responsibilities rather than create duplicate competing purchase systems. More importantly, the catalog reports `TRUNCATE`, `TRIGGER`, and `REFERENCES` table privileges for both `anon` and `authenticated` across all 20 public tables. RLS does not protect TRUNCATE. This requires immediate privilege verification and least-privilege hardening before financial data is introduced.

## Live schema inventory

20 public tables were reported:
`comic_pages`, `comments`, `content_reports`, `creator_follows`, `creator_profiles`, `entitlements`, `episode_pages`, `episodes`, `library_items`, `notifications`, `profiles`, `purchases`, `reading_progress`, `stories`, `user_library`, `video_episodes`, `work_chapters`, `work_comments`, `work_likes`, `works`.

There are two overlapping content models:
- Legacy/alternate: `stories`, `episodes`, `episode_pages`, `comments`, `library_items`, `purchases`, `entitlements`.
- Current creator content: `works`, `work_chapters`, `comic_pages`, `video_episodes`, `work_comments`, `user_library`.

Do not assume these models are synchronized. Monetization product references must explicitly target the canonical model and preserve existing records.

## Existing purchase and entitlement structures

### purchases
- `id uuid` primary key.
- `user_id uuid` required, FK to `profiles(id)` with ON DELETE CASCADE.
- `provider text` required.
- `provider_reference text` nullable, UNIQUE.
- `amount integer` required, CHECK amount >= 0.
- `currency text` required, default IDR.
- `status text` required, default pending; allowed pending/paid/failed/refunded.
- `created_at timestamptz` default now().
- Only observed RLS policy: authenticated user can SELECT own purchase rows.
- No ledger, line items, immutable journal, webhook event store, idempotency key, refund event history, or payout relationship was present in this table definition.

### entitlements
- Composite primary key (`user_id`, `entitlement_key`).
- Optional `expires_at`.
- Optional `source_purchase_id` FK to purchases with ON DELETE SET NULL.
- Only observed RLS policy: authenticated user can SELECT own entitlements.
- This table can represent access grants, but its current shape does not itself prove that grants are issued only after verified server-side settlement.

## Critical privilege finding

The exported `information_schema.role_table_grants` reports, on **each of the 20 public tables**:
- `anon`: REFERENCES, TRIGGER, TRUNCATE.
- `authenticated`: REFERENCES, TRIGGER, TRUNCATE.

It also reports expected table-specific SELECT/INSERT/UPDATE/DELETE grants for some user-facing operations. The broad TRUNCATE grants are high priority because RLS does not constrain TRUNCATE. Confirm these are effective grants in the live project, inspect default privileges and inherited roles, and revoke unnecessary privileges from anon/authenticated. Do not blindly run a broad revoke until all existing application operations and owner grants are mapped. The SQL editor's role context and the exact grant origin should be confirmed.

## RLS status

RLS is enabled on all 20 listed public tables. `relforcerowsecurity` is false on all 20. This is not automatically a vulnerability: table owners and privileged roles can bypass RLS. It does mean RLS alone is not a complete protection boundary for privileged code.

Important observed policies:
- `purchases`: authenticated SELECT where auth.uid() = user_id; no client INSERT/UPDATE policy observed.
- `entitlements`: authenticated SELECT where auth.uid() = user_id; no client INSERT/UPDATE policy observed.
- `works`: published content, owner and admin read; creator INSERT/UPDATE policies exist, including status checks.
- `work_chapters`: creator owner checks through works; published/owner/admin read.
- `video_episodes`: owner management and published/owner/admin read.
- `profiles`: public SELECT policy USING true; self update/insert policies.
- `creator_profiles`: public read, self insert, self/admin update.
- Legacy `stories`/ `episodes` have separate policies and status semantics.

Policy review must be performed against product requirements and actual client queries before changes. Preserve creator direct publishing.

## Functions and triggers

8 public triggers were reported, covering creator follows, creator profiles, profiles, video episodes, work chapters, work comments, work likes and works. Notification and updated_at triggers are present.

5 public functions were reported:
- `handle_new_user()`: SECURITY DEFINER, search_path=public.
- `velora_handle_new_user()`: SECURITY DEFINER, search_path=public.
- `velora_create_activity_notification()`: SECURITY DEFINER, search_path=public.
- `velora_is_admin()`: invoker (not SECURITY DEFINER), reads JWT app_metadata role.
- `velora_touch_updated_at()`: invoker trigger function.

There are two new-user trigger functions with similar purposes. The export did not show the auth schema triggers, so confirm which function is attached to auth.users before any cleanup. For SECURITY DEFINER functions, review EXECUTE grants, owner, fixed search_path, schema qualification and input assumptions.

## Storage

Two public buckets:
- `comic-pages`: public, max 8 MiB, JPEG/PNG/WebP.
- `creator-covers`: public, max 5 MiB, JPEG/PNG/WebP.

Public buckets are suitable only for assets intended to be public. Do not store paid/private video or premium chapter assets in public buckets. Storage policy rows were included in the export but must be reviewed before uploads or premium media are introduced.

## Migration history and missing monetization foundations

The audit returned no tables under `supabase_migrations`. This does not prove no migrations have ever run; the project may use another migration schema or migration tracking arrangement. Establish the actual migration workflow before applying a migration.

No separate financial ledger, ledger entries, payment attempts, webhook event table, payout requests/attempts, payout methods, membership subscriptions, ad allocations or reader points ledger appeared in the 20-table inventory.

## Required next steps

1. Verify effective grants and default privileges for anon/authenticated; prioritize removal of unnecessary TRUNCATE/TRIGGER/REFERENCES privileges using a reviewed, least-privilege migration.
2. Export/check Storage policies and auth.users trigger definitions, plus function EXECUTE grants and default privileges.
3. Map the active canonical content model and existing purchase/entitlement call sites in the app.
4. Design an additive ledger that integrates with existing purchases and entitlements; do not create a second conflicting purchase table.
5. Implement server-only settlement and entitlement RPC/Edge Function with idempotency, webhook verification and balanced double-entry posting.
6. Add provider sandbox tests and payout controls only after steps 1–5 pass.

## Limitations

This snapshot contains catalog metadata only. It does not verify real provider accounts, secrets, Edge Functions, webhook delivery, live payment reconciliation, client penetration resistance, business/legal compliance or production backups. No live database changes were made by this audit.
