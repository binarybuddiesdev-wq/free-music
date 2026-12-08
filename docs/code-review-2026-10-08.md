# Code review issues — 2026-10-08

Reviewed revision: `890f0ef`.

## Scope and verification

This is a source-level review of the active web application: pages, API routes, components, stores, library modules, CSS, service worker, offline page, manifest, and build/test configuration. The review traces related code across files rather than treating individual lines in isolation. Existing test implementations were inspected for relevant coverage gaps. Archived specifications, generated output, dependencies, binary assets, and the legacy `prototype/index.html` are outside this review.

Only this report was added; application code was not changed.

| Check | Result |
| --- | --- |
| `pnpm --filter web test` | Passed: 147 tests, zero failures |
| `pnpm --filter web lint` | Passed: zero warnings or errors |
| `pnpm --filter web build` | Passed: production compilation, type checking, and static page generation |
| Targeted local reproductions | Confirmed fade completion after pause, stale prefetch append, deduplication replacement loss, unbounded lyrics offset, same-song loading state, stale video seek, and playlist ID collision |
| Browser/E2E execution | Not run; browser-dependent reproduction steps below still need browser verification |

Local reproductions used the actual pure modules, transpiled store implementations with mock audio, and extracted/transpiled callback implementations with controlled scheduling. They do not establish real-browser event ordering.

## Priorities

- **P1 — High:** crashes, playback overriding user intent, or competing track transitions.
- **P2 — Medium:** broken behavior in a supported flow, offline reliability, accessibility, or misleading verification.
- **P3 — Low:** narrower edge cases.

There are **28 findings: 4 P1, 23 P2, and 1 P3**. Findings are source-confirmed unless an explicit browser validation limitation is stated. No dependency vulnerability assessment or live upstream catalog audit was performed.

## Issues

### 01. [P1] Backup imports accept records that crash application consumers

**Location:** `apps/web/app/settings/page.tsx:327–352`; consumers in `apps/web/components/home/ForYouSection.tsx:18`, `apps/web/lib/song-dedup.ts:17`, and `apps/web/app/library/page.tsx:62`.

The importer accepts history/liked records when they merely have a truthy `id`, and playlists when `songs` is an array. Required song fields and playlist fields are not validated. Consumers call string methods on `title` and `artist`, and assume each playlist song is a valid object. These invalid records are persisted.

**Reproduce:** import `{"history":[{"id":"1"},{"id":"2"},{"id":"3"}]}`. The home page's artist selection calls `.split()` on an absent artist; deduplication also assumes titles exist. A playlist containing `null` can fail during rendering.

**Fix:** validate the entire backup schema before replacing the library, including every nested song, string field, finite duration, playlist ID/name, and record-key consistency. Reject invalid backups without overwriting the existing library.

### 02. [P1] Crossfade callbacks survive pause, seeking, and track replacement

**Location:** `apps/web/components/AudioManager.tsx:227–249, 395–414`.

The fade loop tracks wall-clock time and does not retain a cancellable animation-frame ID or a track generation. Its completion callback calls `next()` even if playback was paused, the sleep timer fired, the user sought backward, or another song was selected. `next()` starts playback again through `startTrack()`.

**Reproduce:** enable a long crossfade, enter the final seconds, then pause or choose another track before the fade completes. The old completion can advance the new selection and resume playback. A local execution of the actual fade helper confirmed that it changes volume and runs its completion after the mocked element is paused.

**Fix:** cancel fades on those state changes and unmount; bind completion to the initiating track and playback generation. Restore the desired volume when cancelling.

### 03. [P1] Crossfade completion and `ended` can both advance the queue

**Location:** `apps/web/components/AudioManager.tsx:406–413, 482–509`.

The fade runs for the remaining playback interval and calls `next()` at completion. Independently, `onEnded` also calls `next()`. The `crossfadedSongIdRef` guard prevents another fade from starting, but the ended handler does not check it or `isFadingRef`. A delayed animation frame can let `ended` advance first and the old fade advance again.

**Reproduce:** use a three-track queue with crossfade enabled and delay animation frames near the first track's end. The two handlers can move from A to B to C, skipping B. This event-order reproduction needs browser verification.

**Fix:** give each track exactly one transition owner; cancel or consume the pending fade when handling `ended`, and reject completion callbacks belonging to an old source.

### 04. [P1] Recommendation responses mutate a replacement queue and can skip a new selection

**Location:** `apps/web/components/AudioManager.tsx:342–360, 491–509`; `apps/web/components/player/ExpandedPlayer.tsx:347–356`.

Prefetch appends to whichever queue exists when the request finishes. The ended handler additionally calls `next()` after awaiting its request, without rechecking the song, queue, autoplay setting, or whether the user paused. The expanded player's radio request similarly replaces the queue using the old captured song.

**Reproduce:** delay recommendations for A, then play a different album or song B. Resolve A's request. Prefetch appends A's recommendations to B's queue; the ended path can advance past B. Stale prefetch appending to a replacement queue was locally reproduced.

**Fix:** introduce a queue generation and abort controller. After every await, verify the initiating generation, current track, and relevant settings before mutating the queue or advancing playback.

### 05. [P2] Selecting a track without a media URL leaves the previous source active

**Location:** `apps/web/components/AudioManager.tsx:157–161`.

When `targetUrl` is empty, the manager reports an error and schedules a skip but does not pause or clear the old audio source. The UI has already switched to the unplayable song, while the previous song can remain audible and continue emitting progress and end events.

**Reproduce:** while A plays, select B with an empty `downloadUrl` and no offline record. A can keep playing during the skip delay; on a final queue entry there may be no successor.

**Fix:** stop the previous source and reset loading/progress consistently before scheduling recovery. Associate subsequent element events with the loaded source.

### 06. [P2] Automatic `play()` rejections leave the player in a false playing/loading state

**Location:** `apps/web/components/AudioManager.tsx:106, 171–174`; `apps/web/stores/player.store.ts:148–154`.

Source loading and switching back to audio swallow all play rejections. A policy rejection can occur without a media `error` event, so the error handler does not recover the store. `togglePlay()` handles this case, but the initial song-start and audio-handoff paths do not.

**Reproduce:** reject `play()` with `NotAllowedError` after a new source is assigned or audio mode is restored. The store can remain playing, and the initial loading flag can remain true without audible playback.

**Fix:** share rejection handling that ignores superseded `AbortError`s but clears loading/playing for the current rejected attempt and provides a retry path.

### 07. [P2] Restarting the current offline track can leave the loading spinner stuck

**Location:** `apps/web/stores/player.store.ts:72–81`; `apps/web/components/AudioManager.tsx:134–136`.

`playSong()` always sets `isLoading: true`, including for the current song. The source effect returns immediately for the same offline blob. If the element is already playing, restarting its time and calling `play()` does not require a new `playing` or `canplay` event to clear that flag.

**Reproduce:** play a downloaded track, then click the same track again while it is playing. The actual store reproduction confirmed that the second `playSong()` sets loading true; the source fast path has no clearing operation.

**Fix:** use the same-song loading behavior already implemented in `startTrack()` and `playQueueIndex()`, or explicitly clear loading in the offline fast path.

### 08. [P2] Video handoff time leaks into a subsequently selected track

**Location:** `apps/web/stores/player.store.ts:72–81, 115–116, 147–154, 186–194`.

`playSong()` and `startTrack()` change the track without clearing `savedTimeForVideo`. `switchToAudio()` seeks the currently loaded element to that saved time, without checking which song it belongs to.

**Reproduce:** save video position 80 seconds for A, select B, then switch to audio. A local execution of the actual stores sought B's mock audio element to 80 seconds.

**Fix:** keep the handoff position with its song ID, clear it on track changes, and apply it only to the matching track.

### 09. [P2] Video playback is disconnected from player state, position, and pause controls

**Location:** `apps/web/components/player/ExpandedPlayer.tsx:45–57, 176–190`; `apps/web/app/watch/page.tsx:87–95`; `apps/web/stores/player.store.ts:90–117, 147–154`; `apps/web/components/AudioManager.tsx:187–200`.

The expanded player renders an iframe but has no video event/time integration. Its saved position remains the audio position at entry, so returning to audio after watching resumes from the old time. The watch page captures time only for its dedicated switch button and does not register state-change handling. Global pause and the sleep timer pause the HTML audio element, leaving an active YouTube player unaffected.

**Reproduce:** enter video mode at 30 seconds, watch for a minute, then select Song in the expanded player. Audio resumes near 30 seconds. Let a sleep timer expire during video playback; the video has no pause path from the timer.

**Fix:** connect video state, position, and pause/resume operations to the existing player lifecycle. Make handoff and sleep-timer behavior consistent across both video surfaces.

### 10. [P2] Offline caching misses App Router client-navigation requests

**Location:** `apps/web/public/sw.js:41–55`; `apps/web/components/layout/Sidebar.tsx:101–142`.

The worker handles HTML navigation, static files, fonts, and images. App Router client transitions request route data rather than `request.mode === 'navigate'`, and those requests match none of the cache branches. A previously cached document does not by itself supply the route data needed for a client transition after the router's memory cache is gone.

**Reproduce:** in production, visit Library, reload Home, go offline, and click the Library sidebar link after its router cache is unavailable. The route-data request has no offline handler. Browser verification is required for the exact fallback behavior.

**Fix:** support offline route transitions with a deliberate route-data strategy or cached document navigation fallback. Preserve the distinction between HTML and route-data responses.

### 11. [P2] Downloaded-song artwork is not available from the service-worker image cache

**Location:** `apps/web/public/sw.js:53–55`; `apps/web/lib/offline-storage.ts:90–103`; `apps/web/components/home/SongCard.tsx:61–70`.

Offline records store only the artwork URL. Artwork is usually requested directly from the CDN because the components use `unoptimized`, while the worker caches images only from its own origin. Downloading audio therefore does not save the associated artwork.

**Reproduce:** download a song, clear the browser HTTP cache while retaining IndexedDB, go offline, and open Downloads. The audio blob remains available, but its CDN artwork has no application-owned offline copy.

**Fix:** save artwork alongside downloaded audio or implement a bounded CDN artwork cache with appropriate response handling.

### 12. [P2] Background service-worker cache writes are not protected by event lifetime

**Location:** `apps/web/public/sw.js:64, 82, 87–99`.

`cacheFirst()` does not await `cache.put()`. `staleWhileRevalidate()` returns a cached response immediately while its network refresh and cache write run independently. These operations and cache trimming are not registered with `event.waitUntil()`, so a worker can be terminated after its response completes and before persistence completes.

**Reproduce:** serve a cached image/font or first-load static asset, then allow the worker to become idle while the refresh/write remains pending. The response can succeed without the new resource being persisted. Browser lifecycle verification is required.

**Fix:** await necessary cache writes and register refresh/trim promises with the fetch event's `waitUntil()`; handle cache-write failures separately from delivery failures.

### 13. [P2] Upstream failures are converted into cacheable successful empty results

**Location:** `apps/web/lib/saavn.ts:279–308, 311–330, 333–385, 440–456`; `apps/web/lib/lrclib.ts:6–18`; `apps/web/lib/youtube.ts:29–47`; API success headers in `apps/web/app/api/search/route.ts:37–40`, `apps/web/app/api/lyrics/route.ts:18–21`, and `apps/web/app/api/video-id/route.ts:18–21`.

Several primary catalog lookups swallow network/upstream errors and return empty results, and lyrics/video resolution return `null` for outages. Recommendations can also return an empty successful list when both sources fail. The routes then return HTTP 200 with public cache directives, including a one-day stale serving window. A transient outage becomes indistinguishable from an actual absence.

**Reproduce:** make the upstream album/playlist search fail. The API can return a successful empty list rather than its no-store error response, allowing shared caches to retain the failure result.

**Fix:** distinguish not-found from upstream failure. Propagate primary failures to a non-cacheable error response while keeping optional secondary-source failures tolerant.

### 14. [P2] Client query functions cache HTTP failures as valid data

**Location:** `apps/web/components/layout/Header.tsx:112–121`; `apps/web/app/explore/page.tsx:24–29`; `apps/web/components/player/LyricsPanel.tsx:21–34`; `apps/web/components/player/ExpandedPlayer.tsx:35–42, 452–459`; `apps/web/app/watch/page.tsx:52–58`.

These fetchers parse JSON without checking `res.ok`. A JSON 429/502 response resolves the query instead of triggering retries/error handling. Lyrics and video queries use infinite stale time, so a temporary failure can look like permanently unavailable content for the lifetime of the cache entry.

**Reproduce:** return JSON 429 from `/api/lyrics` or `/api/video-id`. The query resolves with missing content instead of rejecting; reopening the view need not retry.

**Fix:** check HTTP status in a shared client fetch helper, reject failed requests, and show recoverable error states with suitable cache/retry policies.

### 15. [P2] Pagination discards original-release replacements produced by deduplication

**Location:** `apps/web/app/search/page.tsx:128–133`; `apps/web/lib/song-dedup.ts:118–126`.

`dedupSongs()` can replace a compilation entry already in the list with an original release. Pagination takes only `.slice(items.length)` from the merged result, then appends that tail to the old list. Changes to earlier positions are lost.

**Reproduce:** page 1 contains `Track (From "Film")` on album Hits; page 2 contains the matching original Track on Film. The local reproduction returned the original from `dedupSongs()`, but the pagination slice returned an empty array. The UI retains the compilation and can stop pagination.

**Fix:** update the complete merged list atomically. Determine pagination progress independently from changes in rendered list length.

### 16. [P2] A duplicate-only result page prematurely ends pagination

**Location:** `apps/web/app/search/page.tsx:127–139`.

If a nonempty upstream page contains only recordings already displayed, the UI sets `hasMore` false and does not advance its page cursor. Compilation overlap is already a supported catalog condition, so duplicate-only pages do not prove the following page is empty.

**Reproduce:** page 1 contains A, page 2 contains alternate IDs for A, and page 3 contains B. Loading page 2 hides Load more and makes B unreachable.

**Fix:** advance the upstream page cursor even when no new rendered entries survive, and use an explicit end signal or a bounded subsequent-page search.

### 17. [P2] Nested controls trigger their parent row/card's keyboard action

**Location:** `apps/web/lib/utils.ts:51–55`; `apps/web/components/search/AlbumCard.tsx:54–55`; `apps/web/components/search/PlaylistCard.tsx:54–55`; `apps/web/components/home/QuickPicksSection.tsx:83–86`; `apps/web/components/player/QueueDrawer.tsx:54–56`; `apps/web/app/playlist/[id]/page.tsx:56–58`.

Parent keyboard handlers process Enter/Space events bubbling from child controls. Preventing a child's click from bubbling does not prevent its keydown from reaching the parent. Album/playlist play buttons can navigate their parent card instead of performing their own keyboard activation; row like/remove controls can also play the row.

**Reproduce:** focus an album's inner Play button and press Enter or Space. Its keydown reaches the card handler, which navigates and prevents the key's default behavior. Repeat with a queue remove button or Quick Pick like button.

**Fix:** act only when `event.target === event.currentTarget`, or give controls separate native interaction surfaces with explicit propagation handling.

### 18. [P2] Playback slider arrow keys are also handled by global shortcuts

**Location:** `apps/web/components/player/MiniPlayer.tsx:201–205`; `apps/web/components/AudioManager.tsx:591–604, 625–630`.

The slider handles arrow keys but does not stop propagation or prevent their default action. The global handler does not ignore an already-handled event or a `role="slider"` target. One keypress can seek locally and then seek again using the updated element time; it can also scroll the document.

**Reproduce:** focus the progress slider while a song plays and press ArrowRight once. Both handlers can apply their five-second seek.

**Fix:** prevent default and propagation in the slider; have global shortcuts ignore handled events and interactive ancestor roles.

### 19. [P2] The UI font-size preference does not scale the app's explicit pixel text

**Location:** `apps/web/app/globals.css:114–116`; representative consumers `apps/web/components/layout/Sidebar.tsx:124`, `apps/web/components/player/MiniPlayer.tsx:84`, and `apps/web/app/settings/page.tsx:23–24`.

The preference changes the root font size, but most app text uses numeric inline `fontSize` values, which produce pixels, or explicit CSS pixel sizes. Those values do not respond to the root size.

**Reproduce:** select Small, Medium, then Large. Compare the explicit-size sidebar, track title, and setting labels; their declared sizes remain unchanged.

**Fix:** use scalable typography tokens or rem values for the UI font-size setting, including component labels and controls.

### 20. [P2] Expanded-player text and controls violate semantic theming

**Location:** `apps/web/components/player/ExpandedPlayer.tsx:127, 144–145, 160–161, 223, 234`.

The expanded player's left side uses fixed white and translucent-white text/control colors while its surrounding theme can be light. This violates the repository's semantic-color invariant. In particular, with missing artwork there is no dark artwork overlay and fixed white track text can sit over the light base background.

**Reproduce:** use the light theme and expand a song with an empty image. Check title/artist contrast and the inactive mode buttons.

**Fix:** use semantic text/surface tokens or define an explicit themed media-surface token set that maintains contrast for both missing-artwork and image-backed states.

### 21. [P2] The visualizer runs an animation loop while playback is paused

**Location:** `apps/web/components/player/VisualizerCanvas.tsx:65–68, 95–98`.

The paused branch draws flat bars but still schedules another frame forever. An expanded paused player continues allocating drawing work and gradients each frame, contrary to the stated zero-CPU-while-paused invariant.

**Reproduce:** enable the visualizer, expand the player, pause, and profile animation-frame callbacks. The loop continues while mounted.

**Fix:** draw the idle state once and stop scheduling frames when paused. Restart the loop when playback resumes.

### 22. [P2] Offline deletions report success before transaction commit

**Location:** `apps/web/lib/offline-storage.ts:122–135, 200–213`.

Delete and clear resolve on the request's `onsuccess` and notify subscribers before the transaction commits. A transaction can subsequently abort; neither function registers transaction completion/abort handling. Saving already uses the correct commit-based pattern.

**Reproduce:** let a delete/clear request succeed and then abort the containing transaction. The caller has already received success even though records remain.

**Fix:** resolve and notify on `tx.oncomplete`; reject on transaction error/abort, consistently with `saveOfflineSong()`.

### 23. [P2] Lyrics offset is unbounded despite a test claiming it is clamped

**Location:** `apps/web/stores/settings.store.ts:150–151`; `apps/web/components/player/LyricsPanel.tsx:115–119`; `apps/web/lib/stores.test.mjs:82–89`.

The real setter stores any supplied value. Repeated nudge clicks can grow the offset beyond the tested minus/plus five-second range. The test validates a locally defined clamp function that the store does not use.

**Reproduce:** call the actual store's `setLyricsOffset(99)`; the locally reproduced stored value was 99. Repeated UI nudges likewise pass larger values through unchanged.

**Fix:** validate, round, and clamp in the actual setter, and test that implementation. Report the stored/clamped value in the nudge toast.

### 24. [P2] Tests can pass without exercising the behavior their names promise

**Location:** `apps/web/lib/stores.test.mjs:16–100`; `apps/web/lib/offline-autoplay.test.mjs:69–87, 118–137`; `apps/web/e2e/player.spec.ts:18–26`; `apps/web/e2e/pwa-offline.spec.ts:4–35`; `apps/web/playwright.config.ts:33`.

Several unit tests reimplement store logic locally instead of invoking production stores. The actual unbounded lyrics offset passes a test named as if it checks the store's clamp. The queue E2E case silently succeeds when its button is absent and makes no open/close assertion. The offline suite never puts a browser offline or tests downloaded playback, and its development server does not register the production worker.

**Reproduce:** the existing suite passed all 147 tests while a direct call to the actual settings store accepted offset 99. Review the conditional queue case and HTTP-only offline checks.

**Fix:** test production helpers/stores rather than copies, require expected controls to exist, assert their effects, and run offline integration tests against a production server with its service worker active.

### 25. [P2] The page shell does not reserve space for the fixed mini player

**Location:** `apps/web/components/layout/MainShell.tsx:9–13`; `apps/web/app/layout.tsx:96`; `apps/web/components/player/MiniPlayer.tsx:38–47`.

The player is fixed at the bottom and adds safe-area padding, but the shared page shell has no corresponding bottom inset. Some pages add their own extra padding while Home, Library, and Explore do not consistently do so. Final content/actions can scroll underneath the player and remain partly obscured.

**Reproduce:** select a song, open Library or Explore, and scroll to the last content row, especially on a phone with a bottom safe area. Compare the content inset with the player's actual height.

**Fix:** reserve the active player's full height plus safe-area inset in the shared shell, and keep overlay offsets consistent with that value.

### 26. [P2] Playlist rename drafts are not initialized from the currently displayed name

**Location:** `apps/web/app/playlist/[id]/page.tsx:124–127, 147–152, 308`.

`editName` is initialized once, before persisted playlists may hydrate. Entering rename only toggles `editingName`; it does not copy the current name. A reload can therefore show a blank rename field, and navigating between playlist IDs within the same mounted page can show the previous playlist's draft.

**Reproduce:** directly reload a saved custom playlist page, then double-click its name after hydration. Alternatively, rename A, navigate to B, and begin renaming B.

**Fix:** initialize the draft from the current playlist when entering edit mode, and reset edit state when the route's playlist ID changes.

### 27. [P3] Playlist IDs collide when creation occurs in the same millisecond

**Location:** `apps/web/stores/library.store.ts:44–52`.

The ID is only `playlist-${Date.now()}`. Two creations at the same timestamp write the same dictionary key, replacing the first playlist rather than creating a second.

**Reproduce:** create two playlists with the same mocked clock value. The actual store reproduction returned identical IDs and retained only the second name.

**Fix:** use a collision-resistant ID such as `crypto.randomUUID()` while retaining the separate creation timestamp.

### 28. [P2] New-release and quick-pick queries remain pinned to 2025

**Location:** `apps/web/lib/saavn.ts:177–178`.

Most language queries for New releases and Quick picks contain the literal year 2025. In the current 2026 review, those browse requests still explicitly ask the catalog for last year's results. The New releases label does not communicate a historical filter.

**Reproduce:** inspect the query built for `getSectionSongs('new-releases', 'telugu')`: it requests `new telugu 2025` regardless of the date. Actual catalog ranking was not queried during this review.

**Fix:** use a current-year or year-independent discovery query according to the intended feature, with a fallback suitable for smaller catalogs.

## Suggested repair order

1. Validate backup imports and protect every asynchronous playback transition with cancellation/generation checks: 01–04.
2. Correct source failure handling and audio/video handoff: 05–09.
3. Complete offline behavior and distinguish upstream errors from valid missing content: 10–14, 22.
4. Repair pagination, keyboard handling, preferences, and layout: 15–21, 23, 25–28.
5. Add meaningful regressions for the repaired behavior and strengthen integration coverage: 24. Re-run the existing tests, lint, and build after changes.

## Architectural checks that were preserved

- Audio elements remain centralized in `AudioManager.tsx`.
- Curated section fetching does not route through the user-search entity relevance filter.
- The top-level `self` compatibility guard remains in `next.config.ts`.
- Audio URL quality selection uses `getAudioQualityUrl()`.
- Offline audio lookup precedes CDN source selection, and replaced blob URLs are revoked.
- The manager guards `createMediaElementSource()` creation with a source-node reference.

The passing checks above do not rule out the asynchronous, offline, and UI behavior findings in this report.

## Resolution status (2026-12-08)

Fixed in code, each with tests where the logic is testable outside a browser:

| Issues | Status |
| --- | --- |
| 01 backup validation | Fixed — `lib/library-backup.ts`, all-or-nothing import |
| 02, 03 crossfade ownership | Fixed — fades cancel on pause/seek/track change/`ended`; `ended` ignores a store that already moved on |
| 04 stale recommendations | Fixed — one shared request per seed, identity re-checked after every `await`, radio in expanded player guarded |
| 05, 06 empty URL / `play()` rejection | Fixed — old source silenced; `playElement()` resets UI on rejection |
| 07, 08 same-song loading, video time leak | Fixed in `player.store.ts` |
| 09 video ↔ player lifecycle | Fixed — `VideoPlayer` (YouTube IFrame API) mirrors position/duration into the store, pause/sleep timer hand the position to audio, video end advances the queue. Not verified against live YouTube playback |
| 10 offline route data | Fixed — network-first RSC cache in `sw.js` (`CACHE_VERSION` v3, prefetch payloads kept under their own key); verified by `e2e/offline.prod.spec.ts` |
| 11 offline artwork | Fixed — cover saved with the download (`imageData`, best effort: skipped if the CDN blocks CORS or the image exceeds 400 KB); Downloads list and player use it |
| 12 SW cache writes | Fixed — writes registered with `waitUntil` |
| 13 upstream failures cached | Fixed — libs throw, routes return uncacheable 502 |
| 14 unchecked `res.ok` | Fixed — `fetchJson` everywhere |
| 15, 16 pagination | Fixed — `useInfiniteQuery` + `lib/search-pages.ts` |
| 17, 18 nested/slider keys | Fixed — `onEnterSpace`, slider, global shortcuts |
| 19 font-size setting | Fixed — all inline `fontSize` values converted to `rem`; the lyrics size keeps its own px setting |
| 20 expanded player theming | Fixed — `--media-*` tokens |
| 21 visualizer idle loop | Fixed |
| 22 IndexedDB commit | Fixed |
| 23 lyrics offset | Fixed (store, persisted value, toast) |
| 24 weak tests | Fixed — tests drive the real stores; vacuous e2e removed/rewritten. Offline e2e against a production build added (`pnpm --filter web test:e2e:offline`) |
| 25 player inset | Fixed — `--player-inset` |
| 26 rename draft | Fixed |
| 27 playlist ids | Fixed |
| 28 hard-coded 2025 | Fixed |
