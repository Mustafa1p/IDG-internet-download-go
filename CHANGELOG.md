## 1.6.10 - 2026-11-29

- Add Files on this page to the browser extension. Detect direct links, plain-text download lists, and multipart archive links. Show available sizes and send only the selected files to the desktop queue.
- Resolve exposed file targets from supported host pages. Keep failed handoffs available to retry and offer a link to the file page when the host requires attention.
- Update the README artwork and Windows, installer, tray, and extension icons.

## 1.6.9 - 2026-11-27

- Route Vimeo video pages and embedded players to Vimeo's player URL while retaining unlisted access hashes and the embedding page's referrer.
- Refresh the bundled yt-dlp builds. Retry YouTube format lookup or download without browser cookies when they yield no compatible format or player response. Keep the selected format and resolution.
- Download BitTorrent v1, v2, and hybrid torrents from magnet links and local or browser-provided .torrent files. Save the verified payload into a dedicated folder.

## 1.6.8 - 2026-11-07

- Reuse a validated initial 2 MiB response for eligible automatic and single-connection downloads, reducing startup requests while retaining fallback for incompatible sources.
- Recover multiple stalled original ranges through idle workers from disk-acknowledged offsets.
- Preserve pending response headers, brief healthy response gaps and tiny remaining tails. Avoid discarding a valid stream and triggering an unnecessary HTTP 403 on its replacement.
- Retain validator, credential, origin-capacity, pause/cancel and single-use export safeguards.
- Add real-server recovery regressions, browser feed/closed-tab checks and complete measured evidence. Experimental downloader strategies remain outside the desktop policy; no universal speed claim is made.

## 1.6.7 - 2026-11-07

- Fix password-only URL authentication: an empty username no longer causes data ranges to lose credentials after the initial probe. Preserve explicit authorization overrides and source-origin credential boundaries.
- Queue downloads when a server repeatedly closes excess TCP connections without HTTP 429/503, rather than exhausting probes while another file occupies the server's connections.
- Keep quick retries for isolated connection failures and test recovered capacity with at most one GET/HEAD trial at a time. Single-use generated GET exports and forms are neither replayed nor used to probe capacity, including after form redirects to GET.
- Fix a queue wake-up case involving a waiting form. Preserve cancellation, validated byte offsets, origin isolation, metadata deadlines and bounded failure when no healthy peers remain.
- Add real-socket coverage for reset/EOF caps, recovered capacity, malformed HTTP, queued cancellation and form safety. Benchmark reports retain independent CPU-cycle coverage and complete trial evidence.

## 1.6.6 - 2026-11-06

- Recover stalled and interrupted range requests from disk-acknowledged offsets, keeping short buffers and partial files. Stop promptly on permanent authorization, range-validation and disk errors.
- Share server capacity fairly between files. Pausing a resumable download frees connections for other files; one-use form exports keep their accepted stream without replaying the form.
- Keep captured credentials on their source origin across redirects. Reuse connections across authenticated files without sharing their headers. Preserve form redirect methods and updater integrity checks.
- Replace the redundant metadata round trip with one validated GET probe and queue bounded smaller ranges for available workers.
- Expand real-socket and Windows regression coverage, retaining complete benchmark evidence and failures. Throughput varies by server and workload; no universal speed claim is made.

## 1.6.5 - 2026-11-06

- Include all v1.6.4 dialog, extension performance and media recovery fixes; v1.6.4 packaging was blocked before app assets were published.
- Preserve the original checksum-pinned x64/x86 FFmpeg archives in repository release storage after their upstream nightly release was removed. Keep upstream URLs and license/source references in the manifests.

## 1.6.4 - 2026-11-06

- Fix zero-height video download dialogs and separate format/quality controls.
- Catch closed-tab badge races; avoid YouTube homepage preview overlays and unrelated DOM rescans.
- Coalesce overlay positioning and avoid rewriting unchanged styles.
- Re-extract transiently failed video links once with partial files and format selections preserved; abort on missing fragments instead of producing incomplete media.
- Add process recovery, persistent-403, real-browser feed churn and scaled desktop interaction checks.

## 1.6.3 - 2026-10-31

- Preserve SafeFileHosting download POST tokens even when the website renames or removes the form ID.
- Reject bare token-only endpoint URLs with instructions to obtain a fresh download through the browser extension.
- Fall back to a streaming GET when servers reject HEAD and range probes; reuse the response without a second download request.
- Add exact-byte transfer, token handling and real-browser form regressions.

## 1.6.2 - 2026-10-31

- Rebuild the desktop library around a single command bar, slimmer grouped sidebar and aligned transfer columns.
- Keep readable 14-point filenames, source hosts and full-width state-colored progress bars.
- Add separate Queued, Programs and Images navigation; search filenames and source hosts together.
- Keep active counts separate from queued transfers and reserve inspector actions when filenames are long.
- Keep Settings and Download folder visible at 800 x 500; adapt secondary columns to available space.
- Start new windows at 1360 x 860 logical points and preserve saved sizes and Windows DPI behavior.
- Virtualize list rows and retain list/grid, selection, context menus, keyboard shortcuts and download actions.
- Add expanded-queue, long-filename and sidebar visibility checks.

## 1.6.1 - 2026-10-30

- Replace per-batch asynchronous seek/write locking with one bounded, acknowledged disk writer and reusable buffers; use Windows offset writes and best-effort sparse setup.
- Queue ranges after HTTP 429/503 connection refusals, preserving at least one slot.
- Preserve short validated buffers across broken streams and reset the retry budget after productive reconnects.
- Retain filename protection, exact range/validator checks, cancellation, rate limiting and completion sync.
- Add a production-engine CLI and reproducible benchmark harness, all raw trials/logs and a same-machine comparison against Prism 1.1.7, aria2c and curl.
- Measured median throughput: 33.3% above Prism on 2 GiB unlimited localhost; 28.3% above Prism under random drops. Server-limited tests tied; the internet test favored Prism.

## 1.6.0 - 2026-10-30

- Refreshed transfer layout, status filters, readable rows, live speed overview and file inspector.
- Larger 1280 x 800 default and pending Windows per-monitor DPI fixes.
- Exact range/server-validator checks, browser-page rejection and durable completion.
- Atomic numbered duplicate filenames preserve existing files and simultaneous downloads.
- Include pending Spotify browser actions, metadata and overlay fixes; subscription audio remains experimental.
- Matching Windows x64/x86 installers, portable apps, browser extension and checksums.

## 1.4.3 — 2026-10-24

- Rebuild the existing Rust/egui interface around the supplied Windows 11 Fluent reference: blue sidebar, integrated search/title bar, separate live statistic cards, table and vector folder empty state.
- Add working list/grid views, date sorting, checkbox multi-selection, bulk transfer actions and remove-from-list confirmation that preserves files.
- Refresh Settings, download/media dialogs, details and update prompts; retain all engine, browser/native-host, startup/tray and updater behavior.
- Support custom native minimize/maximize/restore/close, draggable chrome and resize edges, with reduced-motion preference and responsive layouts.
- Add real desktop render checks across five window sizes and four rendering scales, debug-only interaction checks, and controlled pause/resume integrity coverage.

- Announce newer releases in a centered popup with release fixes, download progress, Update now, installation, and Later controls.
- Check for updates at startup and hourly even while IDG is hidden in the tray; announce each new version once per session.
- Publish unsigned Windows releases without Azure credentials by default; retain opt-in signing through `IDG_SIGN_RELEASE=true` and label unsigned downloads in release notes.

- Keep the last usable window size and position when IDG is minimized or hidden in the tray, preventing tiny windows at the screen edge on restart.
- Recover window settings already affected by minimized-window autosaves and preserve maximization when browser downloads or tray actions reopen IDG.

## 1.4.2 — 2026-10-22

- Support authenticated Hostinger Mail exports from Inbox and Sent, preserving repeated message-selection parameters.
- Download single-message EML files and server-generated ZIP archives through one streaming GET, without HEAD or range probes.
- Forward the export request's browser session and allowed authentication headers; recognize small EML downloads.
- Replace the fixed total download timeout with a read timeout so active exports can finish.
- Explain missing or expired mail sessions and reject sign-in pages or JSON API errors before saving an export.
- Flush buffered file writes before marking downloads complete.
- Add regression tests using an authenticated export server and a ZIP fixture containing EML messages.

## 1.4.1 — 2026-10-19

- Slim the page's Download with IDG overlay to 28px with smaller typography and padding.
- Add an accessible close button and Escape dismissal; keep the overlay hidden for that media until the page reloads.
- Show the overlay for different videos and prevent dismissed or navigated overlays from returning after an in-flight request finishes.
- Dismiss error notices with the overlay and preserve YouTube SPA routing.

## 1.4.0 — 2026-10-19

- Redesign the desktop library with a compact dark teal interface inspired by the supplied reference.
- Open at 960×600, support 800×500, and add live summaries, file-type categories, search/sorting, inline progress/actions, and selected-download details.
- Keep Mbps speed reporting and existing YouTube/update/startup functionality.
- Reduce the extension popup to connection status only; retain automatic browser handoffs, page overlays, and context-menu actions.
- Migrate the removed capture switch once so a stale disabled setting does not silently prevent capture.

## 1.3.1 — 2026-10-19

- Stop automatic update retries after an installer failure until the user explicitly retries, avoiding repeated download/restart cycles.
- Include all in-app updates, extension synchronization, YouTube format choices, Windows icon, and startup changes from 1.3.0.

## 1.3.0 — 2026-10-19

- Add verified in-app update downloads, installation/restart, optional automatic installation when idle, and periodic checks.
- Reject incomplete/checksum-mismatched update installers; defer browser handoffs during installation and keep queued/paused downloads from being interrupted.
- Detect and update IDG's existing unpacked Chrome/Edge extension; support a saved custom folder, version reporting, safe reloads, and an automatic-update setting.
- Add YouTube format/quality choices: MP4/MKV/WebM video with source resolution discovery and MP3/M4A/Opus/WAV/FLAC audio conversion.
- Embed Windows executable/installer icons, add a consistent taskbar AppUserModelID, and match shortcut identity.
- Enable tray startup on first portable run and preserve the user's later startup choice.
- Verify selected 480p MP4/WebM and MP3 conversion with the supplied live YouTube video.

## 1.2.1 — 2026-10-19

- Resolve redirected download filenames from server metadata instead of saving GitHub archives as main or main.zip.
- Share filename detection between the desktop dialog and browser API; decode URL and UTF-8 header filenames correctly.
- Preserve filenames explicitly edited by the user; test redirected downloads and exact output bytes.

## 1.2.0 — 2026-10-19

- Add YouTube watch-page, Shorts, and short-link downloads using bundled, checksum-verified yt-dlp, FFmpeg, and Deno.
- Download one selected video and merge video/audio into MP4; remove radio/playlist parameters.
- Route YouTube blob players through the page URL and add a download action in the extension popup.
- Automatically repair native-host registration when the full app starts; add a repair action in Settings.
- Show actionable connection errors and reject YouTube handoffs to older apps without media support.
- Correct the release badge and include media dependencies/licenses in installer and portable packages.

## 1.1.0 — 2026-10-19

- Select parallel connections automatically, scaling to 32 for larger files after verifying server byte-range support.
- Move manual connection counts to Settings and persist them for desktop and browser downloads.
- Remove the per-download connection slider and show the actual connection count after probing.
- Use one stream when file size is unknown or a server advertises ranges but ignores them.
- Publish reproducible locked builds, checked release assets, portable packages, and SHA-256 checksums.

- Keep IDG running in the Windows system tray when its window is closed; add Open IDG and Quit IDG tray actions.
- Add a current-user Windows startup setting and background startup mode; enable startup by default in the installer.
- Reopen the existing app on a second launch and restore hidden windows for browser download confirmation.

- Redesigned desktop library and browser popup with clearer actions, search, calmer selection, and connection feedback.
- Display transfer rates as decimal Mbps and make filenames editable before downloading.
- Add a real native messaging bridge and stable unpacked extension identity; register Chrome/Edge integration during installation.
- Pause browser downloads during handoff; resume them if IDG cannot accept the request.
- Open an IDG confirmation window for browser downloads and forward cookies, referrer, and user agent through probe and segment requests.
- Correct popup API fields, retain interception settings across worker restarts, and add regression tests.
- Move the browser API to port 17843 to avoid a verified port 1001 conflict; show bind failures in the desktop UI.
- Fix duplicate release workflow definitions and package the native bridge.

# Changelog

All notable changes to IDG are documented here.  
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).  
Versions follow [Semantic Versioning](https://semver.org/).

---

## [Unreleased]

---

## [1.0.0] — 2026-10-19

### Added
- Multi-segment parallel HTTP download engine (`Range: bytes=X-Y`)
- Native Windows GUI — compact IDM-style layout (egui/eframe)
- Chrome / Edge browser extension (Manifest V3)
  - `webRequest.onHeadersReceived` download interceptor
  - Context-menu "Download with IDG" on links, images, and video
  - Extension popup with live download queue
- Native messaging host bridge (`com.rust_idm.host`)
- HEAD probe with `Accept-Ranges` detection and `Content-Disposition` filename
- Per-segment retry with exponential back-off (up to 5 attempts)
- Pre-allocated output files to prevent filesystem fragmentation
- Pause / Resume / Cancel with atomic flags
- 4-second rolling speed average and ETA per download
- Category sidebar: All · Downloading · Finished · Paused · Failed
- Persistent settings (default save dir + segment count)
- Inno Setup 6 installer script with native host registration
- GitHub Actions CI: build on push, release on tag

[Unreleased]: https://github.com/mustafa1p/IDG/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/mustafa1p/IDG/releases/tag/v1.0.0
