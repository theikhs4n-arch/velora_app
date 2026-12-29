# VELORA — Development Roadmap & Acceptance Matrix

Last reviewed: 2026-12-29
Working branch: feat/velora-foundation-hardening

## Product target
VELORA is an Android-first premium platform for serialized novels, vertical comics, and episodic video. Preserve the official V logo, VELORA name, purple/lavender identity, restrained gold accents, and “Enter a World of Stories” positioning.

## Confirmed navigation
Bottom: Beranda, Koleksi, Buat Karya, Studio Kreator, Akun.
Top: Komik, Novel, Video, Ranking, Event.
Video means series and ordered episodes only; never add a Shorts feed.

## Ideas adopted as product direction
1. Discovery Engine: recommendations from reading progress, saved works, followed creators, genre affinity, freshness, and engagement.
2. Creator Pages: creator identity, published works, follower count, biography, and follow action.
3. Chapter Reactions: reactions attached to a chapter/episode, not only the whole work.
4. Creator Analytics: unique readers, chapter completion, returning readers, episode performance, follows, likes, and comments.
5. Reading Journey: opt-in reading goals, milestones, and non-coercive streaks/rewards.
6. Smart Collections: user-defined shelves such as Reading, Favorites, Finished, and Want to Read.
7. Serial Release Calendar: creator-controlled schedule and reader notifications.
8. VELORA Originals: editorially curated promotion, separate from direct creator publishing.

## Work completed on this branch
- Fixed the guest login entry: tapping the account control now opens the Google sign-in panel instead of displaying a misleading disabled-account toast.
- Moved Google OAuth initiation into Supabase Auth SDK signInWithOAuth with the configured redirect and account-selection prompt; removed the hard-coded authorize URL from HTML.
- Deferred authenticated data loading out of onAuthStateChange callback to avoid doing Supabase network work while the auth callback lock is held.
- Preserved guest browsing after sign-out.
- Expanded discovery scoring to use reading progress, saved works, followed creators, genre affinity, freshness, and available like counts. This is a lightweight heuristic, not machine learning.
- Registered a versioned service worker and added conservative app-shell caching. Auth, REST, and Storage requests are excluded; offline behavior is limited to the app shell and static assets.
- Changed PWA display mode from fullscreen to standalone for a more conventional Android app experience.
- Updated cache-busting references in index.html.

## Must verify before merge/release
### Authentication
- Guest opens app and can browse.
- Header account opens login panel.
- Google OAuth success returns to the GitHub Pages redirect.
- OAuth cancellation/error is understandable and retryable.
- Session survives reload; logout returns to guest browsing.
- Verify Supabase Auth allowed redirect URLs include the exact deployed GitHub Pages URL.
- Verify Google provider is enabled in Supabase and OAuth credentials are valid.

### Discovery
- No history: generic discovery shelf.
- Reading history: relevant genres rank higher.
- Saved works: saved genres influence recommendations.
- Followed creators: creator works rank higher.
- Missing/denied optional signal queries do not break the home screen.
- No published works: empty state, not fabricated content.

### PWA
- Installable on Android.
- First load caches only same-origin static shell assets.
- API/auth/storage responses are never cached.
- New app version replaces only old VELORA shell cache.
- Offline navigation shows the cached app shell; authenticated data remains unavailable offline.
- Verify GitHub Pages subpath scope and actual asset URLs.

### Existing core flows (regression)
- Novel create/edit/draft/publish and chapter ordering.
- Comic upload/preview/reorder/edit/publish.
- Creator Studio dashboard, work list, profile.
- Collection save/load.
- Reading progress, comments, likes, reports, follows, notifications.
- All five bottom-nav destinations and top categories.
- Android layouts at 320, 360, 390, and 430 CSS px.

## Remaining implementation — blocked or needs schema/provider confirmation
### Database-dependent
- Chapter/episode reactions: requires schema, RLS, uniqueness constraints, and UI.
- Smart Collections: requires collection/shelf schema and RLS.
- Reading Journey/rewards: requires auditable event ledger, abuse prevention, and reward rules.
- Release Calendar: requires schedule fields/table, timezone policy, and notification delivery.
- Enhanced Creator Analytics: unique readers and completion require event instrumentation; current reading_progress row counts are not unique readership or completion metrics.
- Editorial picks/events: requires editorial/event data model and admin workflow.

### Video provider
- Requires owner-controlled Cloudflare Stream (or alternative) account, verified pricing, account ID, API token, Supabase Edge Function deployment path, and secrets.
- Do not expose provider secrets in browser code.
- Build direct upload, signed upload URLs, webhook verification/idempotency, processing status, episode metadata, playback, captions, access rules, and deletion only after those prerequisites are available.

## Release gates
Do not call VELORA production-ready until:
- Auth and RLS tests pass.
- Data ownership and storage policies are verified.
- Creator write operations are safe against partial failure/data loss.
- Critical reader and creator journeys pass on real Android devices.
- GitHub Actions and GitHub Pages deployment succeed.
- Error/empty/loading states are verified.
- No broken controls, unverified integrations, or demo content presented as real remain.

## Reporting rules
Distinguish code-present, configured, deployed, and end-to-end tested. A successful workflow is not proof that the user journey works. Never claim perfect or bug-free.
