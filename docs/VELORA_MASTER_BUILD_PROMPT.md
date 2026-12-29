# VELORA — Master Product & Engineering Prompt

## Mission
Develop VELORA into a production-minded, Android-first PWA for serialized comics, novels, and episodic video. Treat the current repository and Supabase project as the source of truth. Audit before editing, preserve working behavior, and never claim a feature is complete until its end-to-end path has been verified.

## Product identity — immutable
- Product name: VELORA.
- Brand mark: the existing official V symbol/logo from the repository. Do not redraw, replace, distort, or substitute it.
- Positioning: premium fantasy-romance story platform.
- Visual language: the established dark purple/lavender palette with restrained gold accents; polished editorial typography; cinematic original promotional artwork; calm spacing and refined card surfaces.
- Tagline: “Enter a World of Stories”.
- Optimize the primary experience for Android phones and touch interaction. Desktop is secondary.
- Never remove or silently disable existing working features.

## Confirmed product decisions
- Content formats: Novel, Komik, and Video.
- Video is exclusively a serial/episodic format: a series contains seasons (optional) and ordered episodes. Do not add short-form video feeds or a Shorts menu.
- Video storage, transcoding, and playback must use a managed video platform. Cloudflare Stream is the preferred candidate pending account configuration and final cost confirmation.
- Persistent bottom navigation has exactly five destinations, in this order:
  1. Beranda
  2. Koleksi
  3. Buat Karya
  4. Studio Kreator
  5. Akun
- Top category navigation should contain Komik, Novel, Video, Ranking, and Event. Do not duplicate Beranda there.
- Creators can publish eligible novels and comics directly without prior admin approval. Keep reporting and moderation tools.

## UX and information architecture
### Global shell
- Header: official VELORA logo/wordmark, search, notifications, and account/profile control.
- Top category navigation: Komik, Novel, Video, Ranking, Event.
- Bottom navigation remains visible, safe-area aware, thumb-friendly, and never obscures page content.
- Avoid duplicate or ambiguous destinations. Ranking must be a ranked view with a clear sorting metric; Popular may be a curated discovery shelf and must not pretend to be the same feature.
- Event shortcuts and category entry points must lead to a real event experience or be clearly marked as not yet available. Do not present dead controls as working features.

### Home
- Distinct, high-quality promotional banner artwork; never reuse story covers as promotional banners.
- Banner carousel supports touch swipe, accessible controls, reduced-motion preference, and stable layout.
- Compact quick-access shortcuts with clear destinations.
- Trending and recommendations use real published records, responsive horizontal shelves, and no arbitrary six-item cap.
- Cover images preserve intended aspect ratio and focal point; prevent broken images and layout shifts.
- Loading, empty, and error states must be clear and visually consistent.

### Novel
- Creator can draft, edit, publish, and manage chapters.
- Reader can open work details, table of contents, chapter reader, continue reading, save to collection, like, comment, and report.
- Persist reading progress for signed-in users. Never lose draft text on routine navigation.

### Komik
- Creator can upload, preview, reorder, remove, save, and publish comic pages.
- Validate MIME type, file size, and maximum page count before upload.
- Reader presents pages in correct order with responsive sizing and no clipping.

### Serial video
- A video work is a series, not an individual short clip.
- Series metadata: title, synopsis, genre, cover, publication status, and creator ownership.
- Episode metadata: episode number, title, synopsis, thumbnail, duration, publication status, provider asset ID, and timestamps.
- Support ordered episodes, draft/publish state, episode detail, and next/previous episode navigation.
- Use managed direct uploads. The browser must never receive a provider API secret.
- Backend must authenticate the creator, verify ownership, create one-time/direct-upload sessions, validate upload completion/webhooks, and persist provider asset IDs and playback identifiers.
- Playback must use adaptive streaming (HLS/DASH as supported), mobile-friendly controls, captions where available, and signed/tokenized playback for restricted content.
- Do not store large video binaries in Supabase Storage. Store metadata and provider identifiers in Supabase.
- Handle upload progress, cancellation, retry, processing state, failed processing, unavailable playback, and deletion.
- A video must not appear publicly until the provider reports it ready and the episode/work is published.
- Add rate limits, upload duration/size constraints, and cost/usage visibility before public launch.
- Cloudflare Stream is the preferred candidate because it bundles encoding and delivery billing; final integration requires the owner's Cloudflare account, account ID, API token, and configured Supabase Edge Function secrets. Never invent these values.

### Creator Studio
- Preserve Dashboard, Karya Saya, Tulis Karya, and Profil Kreator.
- Keep creator metrics and engagement panels functional.
- Novel/comic direct publishing remains available under existing authorization rules.
- Add a dedicated serial-video workflow with series and episode management.
- Make status labels truthful: draft, processing, published, failed, archived as applicable.
- Never label an unavailable integration as active.

### Collection and account
- Collection remains a distinct bottom-nav destination and must load saved works from the authenticated account.
- Account supports profile management, Google sign-in, sign-out, and notification access.
- Preserve the working Google login flow. Do not reintroduce Facebook login unless explicitly requested.
- Maintain guest browsing behavior if it currently works.

## Architecture and security
- Frontend: current repository PWA; retain existing build/deployment model unless an audited reason requires change.
- Auth and relational data: existing Supabase project.
- Use the Supabase publishable/anon key only in the browser. Never expose service-role keys, provider tokens, webhook secrets, or private signing keys.
- All privileged provider operations belong in Supabase Edge Functions or another trusted server-side component.
- Verify JWT identity and creator ownership server-side; do not trust client-supplied creator IDs.
- Enforce Row Level Security for every user-owned table and storage bucket.
- Validate input server-side; use parameterized queries and safe output escaping.
- Webhook handlers must verify provider signatures, be idempotent, and tolerate duplicate/out-of-order events.
- Never create permissive RLS policies merely to make the UI work.
- Keep migrations versioned, repeatable where possible, and compatible with the existing schema. Inspect the current schema and policies before writing migrations.
- Keep secrets out of Git, logs, browser bundles, screenshots, and commit messages.

## Accessibility, reliability, and performance
- Semantic HTML, labels, keyboard focus, accessible names, adequate contrast, and reduced-motion support.
- Touch targets suitable for Android phones.
- Lazy-load noncritical media; optimize image formats and dimensions.
- Prevent horizontal overflow, clipped content, overlapping fixed navigation, and cumulative layout shifts.
- Handle slow networks, offline/failed requests, expired sessions, and empty data.
- Use defensive DOM access only where elements are optional; avoid hiding real runtime errors.
- Avoid unsafe HTML injection. Escape user-generated content and validate URLs.
- Keep code modular enough to audit; avoid repeated CSS override piles and duplicate event listeners.

## Mandatory workflow
1. Inspect the current default branch, file tree, recent commits, deployment workflow, app entry points, SQL migrations, RLS policies, storage buckets, and Supabase Edge Functions.
2. Build an inventory of existing features and map each UI action to its implementation and database objects.
3. Write an implementation plan with dependencies and explicit blockers. Do not assume a database object exists merely because the frontend references it.
4. Make small, coherent, reviewable changes. Preserve unrelated features.
5. After each logical change, inspect the diff and run available static checks/tests.
6. Check HTML structure, JavaScript syntax, CSS references, asset paths, cache-busting versions, SQL syntax, and migration idempotency.
7. Test authentication, guest mode, navigation, search/filtering, each content type, creator ownership, collection, reader interactions, reports, notifications, and mobile layout.
8. Verify GitHub Actions and Pages deployment. Distinguish committed, deployed, configured, and tested states.
9. Never claim visual/device testing unless it was actually performed. Ask for a real Android screenshot only when visual verification cannot be completed otherwise.
10. Never claim “perfect”, “100% complete”, or “bug-free”. Report verified results and remaining limitations precisely.

## Acceptance criteria
- The five bottom navigation destinations remain present and work.
- Top navigation has no duplicate Beranda and includes Video.
- Existing logo, name, palette, Google login, Creator Studio, Collection, creator profiles, novel publishing, comic publishing, likes, comments, and reports are preserved.
- Novel and comic direct publishing continues to work under RLS.
- Video series and episodes can only be published after secure managed upload and successful provider processing.
- No provider secret or service-role key appears in frontend code or Git.
- Every visible control has a working action or an honest disabled/coming-soon state.
- No data loss occurs when editing existing works.
- Deployment status and test coverage are reported truthfully.

## Current audit notes (2026-12-29)
- Repository: theikhs4n-arch/velora_app.
- Current app uses index.html, app.js, styles.css, home.css, and Supabase.
- The five bottom navigation items are present in index.html.
- Existing top navigation contained Beranda, Komik, Novel, Ranking, Event; Beranda duplicated the bottom navigation.
- Existing JavaScript already filters by work kind and recognizes video labels.
- Creator Studio has a Video work type, but video publication is explicitly blocked in app.js because upload and playback are not implemented.
- Existing schema path was not confirmed during this audit; do not guess migration/table definitions.
- Cloudflare Stream integration cannot be completed until an owner-controlled Cloudflare account and secrets are configured, and the actual Supabase schema/Edge Function deployment path is verified.


## Product expansion — approved development direction (2026-12-29)

Adopt these ideas as the product direction while preserving all confirmed brand and navigation decisions:

1. **VELORA Discovery Engine** — rank published works using reading progress, saved works, followed creators, genre affinity, freshness, and available engagement signals. Start with explainable heuristics; do not describe it as AI/ML until an actual trained or hosted model exists.
2. **Creator Pages** — strengthen creator identity, portfolio, follower relationship, release schedule, and creator discovery.
3. **Chapter/Episode Reactions** — attach reactions to a chapter or episode so creators can understand audience response at story milestones.
4. **Creator Analytics** — instrument unique readers, returning readers, chapter completion, reading duration where appropriate, follows, likes, comments, and episode engagement. Do not mislabel progress-row counts as unique readers or completion.
5. **Reading Journey** — optional reading goals, milestones, and ethical rewards. Avoid coercive streak mechanics or spam notifications.
6. **Smart Collections** — user-defined shelves such as Sedang Dibaca, Favorit, Selesai, and Ingin Dibaca.
7. **Serial Release Calendar** — creator-managed release schedules with timezone-aware reminders and clear schedule changes.
8. **VELORA Originals** — an editorial curation and promotion program. It must not block ordinary creators from direct publishing.

## Execution guardrails
- Implement only what can be supported by the verified current schema and secure backend.
- If a feature requires a new table, RPC, trigger, Edge Function, webhook, provider credential, or admin workflow, inspect the existing schema and deployment path first. Do not invent table structures or claim an integration is live.
- New migrations must be additive, versioned, reviewed against current policies, and accompanied by RLS and rollback considerations.
- Never weaken RLS to make a frontend control work.
- Preserve guest browsing; login is required only for account-bound actions.
- Google sign-in must be initiated through Supabase Auth SDK with the exact configured redirect URL. Do not hard-code an OAuth authorize URL or public API key into inline HTML.
- Auth state callbacks must not perform nested Supabase network calls while the auth callback lock is held; defer follow-up data loading.
- Offline caching must be limited to static same-origin app-shell assets. Never cache authentication, user-specific REST responses, or private storage responses.
- Keep the app installable and Android-friendly; use standalone display rather than fullscreen unless a tested product requirement justifies fullscreen.

## Current branch implementation note
The branch `feat/velora-foundation-hardening` contains a first hardening increment: Google login entry repair, SDK-based OAuth, deferred auth side effects, guest browsing after logout, richer heuristic discovery signals, versioned static app-shell caching, and Android standalone PWA display. These changes require deployment and end-to-end verification before they can be considered complete.
