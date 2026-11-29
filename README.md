<div align="center">

<br/>

<img src="docs/idg-logo.png" width="460" alt="IDG logo" />

# IDG — Internet Download GO

**A Rust download manager with a Windows 11 Fluent-style desktop interface.**
Developed by **Mustafa Ali**. Supports multiple parallel connections — just like IDM, but free and open source.

<br/>

[![Build](https://img.shields.io/github/actions/workflow/status/Mustafa1p/IDG-internet-download-go/release.yml?branch=main&style=for-the-badge&logo=github&label=Build)](https://github.com/Mustafa1p/IDG-internet-download-go/actions)
[![Release](https://img.shields.io/badge/Latest_Release-v1.6.10-00bcd4?style=for-the-badge)](https://github.com/Mustafa1p/IDG-internet-download-go/releases/latest)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011-0078d4?style=for-the-badge&logo=windows)](https://github.com/Mustafa1p/IDG-internet-download-go/releases/latest)

<br/>

## ⬇️ Download

<a href="https://github.com/Mustafa1p/IDG-internet-download-go/releases/latest/download/IDG-Setup-v1.6.10.exe">
  <img src="https://img.shields.io/badge/Download%20Installer-Windows%20x64-1976d2?style=for-the-badge&logo=windows&logoColor=white" height="42"/>
</a>
&nbsp;&nbsp;
<a href="https://github.com/Mustafa1p/IDG-internet-download-go/releases/latest/download/IDG-extension-v1.6.10.zip">
  <img src="https://img.shields.io/badge/Download%20Extension-Chrome%20%2F%20Edge-F4B400?style=for-the-badge&logo=googlechrome&logoColor=white" height="42"/>
</a>

<br/><br/>

> **No registration. No ads. No limits.**

<br/>

</div>

---

## Benchmarks

Fresh **IDG 1.6.8 x64** production-engine measurements, 7 November 2026.
IDG completed **21/21** transfers with exact size and SHA-256 verification.
Median throughput was **27.2% higher than Prism 1.1.7** on the 2 GiB local test
and **21.9% higher** with random connection drops. Server-limited tests were
effectively tied. **Curl led all three public-download medians.**

Local server fixtures (median MiB/s):

| Scenario | curl (n=1) | aria2c (n=3) | Prism 1.1.7 (n=3) | IDG 1.6.8 (n=3) |
| --- | ---: | ---: | ---: | ---: |
| 1 GiB, 4 MiB/s per connection | 4.00 MiB/s | 63.00 MiB/s | 62.77 MiB/s | 62.79 MiB/s |
| 2 GiB, unlimited localhost | 874.38 MiB/s | 370.69 MiB/s | 1,326.28 MiB/s | 1,687.07 MiB/s |
| 256 MiB, four connections at 2 MiB/s | 2.00 MiB/s | 7.98 MiB/s | 7.99 MiB/s | 7.98 MiB/s |
| 256 MiB, 2% random drops per chunk | Failed (1/1) | Failed (3/3) | 34.49 MiB/s | 42.04 MiB/s |

Public HTTPS files (three runs per tool; median MiB/s):

| Scenario | curl (n=3) | aria2c (n=3) | Prism 1.1.7 (n=3) | IDG 1.6.8 (n=3) |
| --- | ---: | ---: | ---: | ---: |
| 76.2 MiB public Rust archive over HTTPS | 51.52 MiB/s | 43.05 MiB/s | 40.01 MiB/s | 48.39 MiB/s |
| 34.7 MiB official Node ZIP over HTTPS | 48.03 MiB/s | 43.01 MiB/s | 35.70 MiB/s | 42.75 MiB/s |
| 26.9 MiB official Python installer over HTTPS | 32.90 MiB/s | 23.06 MiB/s | 19.49 MiB/s | 31.87 MiB/s |

Windows 11, Ryzen 9 9950X3D, NVMe SSD. Requested connections match across
IDG/Prism/aria2: 16 for A/C/D and public files, 8 for B; curl uses one.
These are engine-CLI tests with explicit connection counts. Timing includes
client startup and file sync; hashing is outside the timed interval. Three
rotating runs are a small sample, and internet results vary by source and network.
Failed attempts remain in the results. See the [method, raw trials, ranges,
resource counters and complete evidence](docs/benchmarks.md).

![IDG 1.6.8 throughput relative to Prism](docs/benchmarks/v1.6.8/comparison.png)

## Desktop and download safety

A roomier IDG desktop with neutral dark surfaces, status tabs, readable transfer rows, state-colored progress,
a live speed overview and selected-file details. New windows start at **1360 x 860**
logical points, with Windows display scaling and multi-monitor support.

Downloads now check exact byte ranges and server validators, reject browser-check
pages, sync output before completion and reserve duplicate filenames without
replacing existing files. See the [desktop changes and before/after screenshots](docs/desktop-refresh.md).

### Optional experimental music backend

Settings > Music retains IDG Music Accounts and the optional original-service
backend from the 1.5.x previews. Spotify browser track/library buttons and metadata
handling are included. **Spotify pairing works, but full audio export remains
unverified and can fail at audio-key access.** Other subscription services also
remain unverified. Bandcamp was verified in the preceding preview. No YouTube
search substitutes are used. The optional worker is GPL-2.0; IDG's Rust application
is MIT. See [music setup and limitations](docs/music-backend.md).

## Current desktop

Windows setup: [**x64 (64-bit)**](https://github.com/Mustafa1p/IDG-internet-download-go/releases/download/v1.6.10/IDG-Setup-v1.6.10.exe) | [**x86 (32-bit)**](https://github.com/Mustafa1p/IDG-internet-download-go/releases/download/v1.6.10/IDG-Setup-v1.6.10-x86.exe).

![IDG Windows 11 Fluent desktop interface](docs/screenshot.png)

The **v1.6.8** interface is implemented directly in Rust/egui. The screenshot
above is captured from the actual app using isolated sample downloads. Status tabs,
search, list/grid views, multi-selection, download details and Settings are interactive.
Compare [before](docs/desktop-before.png) and [after](docs/desktop-after.png).

| Desktop workflow | Where to find it |
| --- | --- |
| New transfer | **New download** or **Ctrl+N** |
| Search and filter | Header search (**Ctrl+F**), sliders menu, or any sidebar category |
| Bulk actions | Select row checkboxes or the header checkbox; Resume, Pause, Remove, Open folder |
| Views and sorting | List/grid controls and Newest first / Oldest first above the table |
| Settings | Sidebar **Settings** or **Ctrl+,**; save folder, connections, browser integration, startup/tray and updates |
| New versions | Update popup and banner with release fixes, progress, Update now, Install and Later |

See the [complete UI and integration route map](docs/ui-navigation.md) and [verification report](docs/fluent-qa.md) and [implementation comparison](docs/fluent-redesign-report.md). At smaller window sizes, statistics and details become compact while the same actions remain available. The normal window starts at 1360 x 860 logical points, respects Windows display scaling, and supports resizing and maximize; saved preferences and user files are preserved. Version **1.4.8** adds compact Settings tabs, an optional per-download speed limit (Unlimited by default), bounded speed sampling and batched file writes. It also detects PHP download endpoints when the browser resolves their filename or MIME type later, preserves token-bearing POST downloads from Adsume/SafeFileHosting and equivalent hidden download forms on other sites, and supports direct links on dynamically inserted `button_dm` download buttons. Token downloads stream once without parallel token replays. Chrome/Edge 111 or newer is required. Update the extension and reload existing website tabs after installation.

---

## ✨ What is IDG?

**IDG (Internet Download GO)** is a free and open-source download manager for Windows.

It works the same way as **IDM (Internet Download Manager)** — it splits every download into multiple parallel connections and downloads all parts at the same time. Parallel connections can improve throughput when the server supports byte ranges; actual speed depends on the source and connection.

| Feature | IDG | Regular Browser |
|---|---|---|
| Parallel segments | ✅ Up to 32 | ❌ 1 |
| Pause & Resume | ✅ | ❌ |
| Browser integration | ✅ Chrome & Edge | — |
| Auto filename detect | ✅ | ❌ |
| Cost | **Free** | — |

---

## 🚀 How to install

### Step 1 — Download the installer

Choose [**x64 setup (64-bit)**](https://github.com/Mustafa1p/IDG-internet-download-go/releases/download/v1.6.10/IDG-Setup-v1.6.10.exe) or [**x86 setup (32-bit)**](https://github.com/Mustafa1p/IDG-internet-download-go/releases/download/v1.6.10/IDG-Setup-v1.6.10-x86.exe).

### Step 2 — Run the installer

**Windows publisher warning:** The v1.6.8 downloads are unsigned and may
trigger “Windows protected your PC” (SmartScreen) or a Smart App Control block.
Trusted signing requires a verified publisher identity. Release signing support
is implemented, but a signed release has not yet been published. See
[Windows signing and release setup](docs/windows-signing.md) for status and setup.

Double-click the downloaded file and follow the wizard:

```
1. Click "Next"
2. Choose install folder  (default: C:\Program Files\IDG)
3. Check "Create Desktop shortcut" if you want one
4. Click "Install"
5. IDG opens automatically when done ✅
```

### Step 3 — Start downloading

- Click **New download** in the sidebar, or press **Ctrl+N**
- Paste a direct download link and review the filename and save folder
- Click **Start download** — IDG uses its existing connection policy

---

## 🔌 How to install the browser extension

**IDG Integration Module** lets IDG automatically intercept downloads from Chrome and Edge.

Hostinger Mail exports are supported: one message downloads as `.eml`, and multiple
selected messages download as the ZIP supplied by Hostinger (containing `.eml` files).
Start the export from your signed-in Hostinger Mail tab with the IDG extension enabled
so it can pass the export's session credentials. Pasting the URL alone may fail if it
requires authentication. Generated exports use one streaming connection; if interrupted,
start a fresh export from Mail.

### Step 1 — Download the extension

👉 **[Download IDG-extension-v1.6.10.zip](https://github.com/Mustafa1p/IDG-internet-download-go/releases/latest/download/IDG-extension-v1.6.10.zip)**

### Step 2 — Extract the ZIP

Right-click the downloaded `.zip` → **Extract All** → remember the folder location.

### Step 3 — Load in Chrome or Edge

1. Open Chrome → address bar → type `chrome://extensions` → Enter
2. Toggle **Developer mode** ON (top-right corner)
3. Click **Load unpacked**
4. Select the extracted folder
5. The IDG icon appears in your browser toolbar ✅

### Step 4 — Test it

Use the updated installer, then remove the old extension and load the new `extension` folder in `chrome://extensions` (or `edge://extensions`). This update gives unpacked installs a stable ID: `blmjnmockbofpnipcniflmalfmiaolcj`.

Open the extension popup to see **IDG is connected**, **IDG is ready**, or **IDG is not connected**. To stop IDG on the current website, click **Pause on this website**. Its download overlays disappear immediately and downloads stay with the browser; other websites keep working. Click **Resume on this website** to restore IDG. Site preferences survive browser restarts and apply to all open tabs for that hostname (`www.youtube.com` and `youtube.com` share a preference). The toolbar shows an amber **!** for a paused site, a green check when integration is active and available, or **OFF** when disconnected or disabled. Browser downloads are forwarded automatically on active sites; use the page's YouTube download overlay or the browser context menu for media links. Confirm filenames, formats, and save locations in the desktop app.

For download lists, open the extension and use **Files on this page**. IDG scans visible links and plain-text URLs, shows sizes when available, and sends the checked files to the desktop queue. Use **Open file page** when a host requires a browser step.

If IDG cannot accept a request, the original browser download resumes. YouTube watch pages, Shorts, Vimeo video pages and embeds, X/Twitter status videos, Instagram Reels/video posts and TikTok videos are sent to the bundled video downloader, including players that use blob URLs. Paste a post URL into New download or use its Download with IDG button. TikTok formats marked as watermarked are excluded; availability varies by post and region, and embedded creator logos are preserved. Instagram carousels download the first video. Sign in to the source website and use the extension for posts that require your session. Stable 1.4.8 does not export Spotify music. The 1.5.2 preview adds an optional original-service music backend with account setup; see the preview section above. On X, click Download with IDG on the video or paste the post URL into New download; /video/1 selection is preserved. Install both the v1.6.10 desktop app and extension, then reload existing X tabs. Generic blob streams, protected media, and downloads Chrome cannot pause remain in the browser.

For source builds or portable integration, keep `IDG.exe` and `IDG-native.exe` together and run:

```powershell
cargo build --release --bins
.\installer\register-native-host.ps1
```

The registration script and installer register the native host for the current Windows user in Chrome and Edge. If Chrome says the native host is missing, rerun the installer or registration script under your browser's Windows account, then reload the extension. A portable EXE alone can receive downloads while open, but requires the bridge and registration for automatic launch.

The extension declares access to all websites, downloads, extension/app/theme management, and native messaging. Website access reads download cookies and adds direct-media buttons. No app or extension is enabled, disabled, or removed by IDG.

Transfer rates use **Mbps** (decimal megabits per second), with 8 bits per byte; file sizes remain in bytes. `Mbps/s` would be a rate of change, so the UI uses `Mbps`.

> **Tip:** Right-click any link or image → **Download with IDG**

---

## 🎯 Features

- **Automatic parallel downloads** — chooses up to 32 connections from file size and verified server support; manual counts are available in Settings
- **Pause & Resume** — pause supported HTTP transfers and continue them in the same running session; YouTube/media jobs do not support pause
- **Auto filename** — automatically reads the correct filename from the server
- **Browser extension** — intercepts downloads from Chrome and Edge
- **Right-click menu** — right-click any link → "Download with IDG"
- **Live speed & ETA** — see real-time download speed and estimated time
- **Category filter** — view All / Downloading / Finished / Paused / Failed
- **Windows 11 Fluent-style UI** — blue surfaces, Segoe typography, native window commands, live cards and a scalable vector empty state
- **List and grid views** — search, category filtering, date sorting and checkbox multi-selection
- **Safe removal** — confirmation removes queue entries and stops their transfers; downloaded files stay on disk
- **Portable or installed** — complete portable ZIP or installer, including the native bridge and media tools
- **Free & open source** — MIT license

---

## Settings

![Current IDG Settings](docs/settings.png)

Settings includes a GitHub source link beside **Developed by Mustafa Ali**.

## Existing persistence limits

Downloads already written to disk remain intact. Download history now persists across restarts. Interrupted transfers remain listed with an explanation; live paused workers are not restored after the application exits. Cookies and authorization headers are excluded from saved history. The Windows folder chooser remains the native OS dialog. Changing the default folder affects manual downloads immediately; the existing browser server takes a fresh default-folder snapshot after restarting IDG.

## BitTorrent downloads

In **New download**, paste a magnet or a direct .torrent link, or choose **Open .torrent file…** for a file already on your PC. The browser extension can hand off .torrent downloads. IDG downloads single-file and multi-file BitTorrent v1, v2, and hybrid torrents into a new folder. Torrents need a reachable peer or web seed. Closing or cancelling a transfer may require starting it again. This version downloads the whole torrent and stops sharing when it finishes.

## YouTube and Vimeo downloads

Install the **complete v1.4.8 package** and reload **IDG Integration Module**. Quit any older IDG through its tray menu first. Opening the new app repairs Chrome/Edge native-host registration for your Windows account; Settings also has **Repair Chrome / Edge integration**.

Open a YouTube or Vimeo video and click **Download with IDG** over the player, use its browser context menu, or paste its video link into IDG. Choose the video format and quality or an audio format in the desktop chooser. Radio and playlist parameters are removed so the selected video is downloaded once. IDG uses bundled yt-dlp and FFmpeg/FFprobe, plus Deno on x64 or Node.js on x86. Cancel through **Remove**; pause/resume is available for regular direct-file downloads.

The media tools are pinned and checksum-verified at build time. Their licenses, versions, and source locations are included in `tools/licenses`. Keep the `tools` folder beside `IDG.exe` for portable use. A standalone EXE alone cannot download YouTube videos. YouTube format lookup and download can retry using a public session when the signed-in extractor returns no matching format. Some videos may require an authenticated session or be unavailable; the extension passes the selected site's cookies in a temporary file that is removed when the media job ends. Errors now explain missing registration or an outdated app instead of only showing “IDG unavailable”.

## Automatic parallel connections

Downloads use **Automatic** mode by default. IDG verifies that the server accepts byte ranges, then chooses up to 32 connections, allowing at least 2 MiB per segment. Larger files use more connections; small files, unknown-size streams, and servers without working range support use one connection. The table shows the actual count after connecting.

To choose a count yourself, open **Settings → Parallel connections → Manual**, enter a number from **1 to 32**, and click **Save**. Choose **Automatic (recommended)** to restore automatic selection. Settings persist across restarts and apply to new desktop and browser downloads. The download confirmation window has no connection slider. Connection counts cannot guarantee a particular speed; the server and network determine the available throughput.

## System tray and automatic startup

IDG keeps downloads and browser integration running when you close its window. Its icon stays in the Windows notification area (system tray), possibly inside the **^** hidden-icons menu.

- Click the tray icon, or right-click it and choose **Open IDG**, to reopen the window.
- Choose **Quit IDG** in the tray menu to stop the app.
- **Settings → Start IDG with Windows** enables or disables startup for your Windows account. It opens in the tray at sign-in.
- **Settings → Keep IDG running in the system tray** controls what the window's close button does.
- Opening IDG again reopens the existing instance. Browser download requests also bring the confirmation window forward.

The installer's **Start IDG when Windows starts** option is selected by default. Portable copies can enable startup through Settings; keep the app in its chosen folder afterward. If creating the tray icon fails, IDG keeps its window accessible and closing it exits normally.

## 🏗️ Build from source

```powershell
# Requirements: Rust stable (edition 2024) and Visual Studio Build Tools 2022

git clone https://github.com/Mustafa1p/IDG-internet-download-go.git
cd IDG-internet-download-go

cargo build --release
# Output: target\release\IDG.exe
```

### Package portable app and extension

```powershell
python installer/fetch-media-tools.py
python installer/package.py
# dist/IDG-portable-v1.4.8.zip and dist/IDG-extension-v1.4.8.zip
```

Extract the portable ZIP, run `installer/register-native-host.ps1` from PowerShell, and load its `extension` folder in Chrome or Edge. Keep `IDG.exe` and `IDG-native.exe` together.

### Build the Windows installer

```powershell
.\installer\build-installer.ps1
# → dist\IDG-Setup-v1.4.8.exe
# (downloads Inno Setup automatically if not installed)
```

---

## 🤝 Contributing

Pull requests are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

```powershell
cargo fmt
cargo clippy
cargo build --release
```

---

## 📄 License

[MIT](LICENSE) © 2026 [mustafa1p](https://github.com/Mustafa1p)

The loopback API uses `127.0.0.1:17843`. Both app and extension must be updated together. If the port is occupied, IDG shows the browser integration error in its window.

## Verification

```powershell
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test --bins
node --test tests/extension.test.cjs
# With IDG closed, verify the real native bridge and app:
python tests/native-smoke.py
# On an interactive Windows desktop, with IDG closed:
python tests/tray-smoke.py
```

Automated tests exercise handoff success/failure, native framing, stable extension identity, saved interception settings, API confirmation, and exact bytes for authenticated parallel downloads. To verify Chrome installation end to end, install the current build, load the extension, close IDG, and download a direct ZIP link. Confirm that IDG opens with an editable filename, then start it and compare the result with the source. The extension popup shows connection status only. Check that failed handoffs resume the original browser download.

### Build Windows x86 packages

```powershell
rustup target add i686-pc-windows-msvc
cargo build --locked --release --bins --target i686-pc-windows-msvc
python installer/fetch-media-tools.py x86
python installer/package.py v1.5.2 x86
./installer/build-installer.ps1 -Architecture x86
```

The x86 package includes 32-bit IDG, native bridge, yt-dlp, FFmpeg/FFprobe and Node.js. The x64 package retains Deno. Packaging validates the PE architecture of every bundled executable and DLL. The x86 updater selects the x86 installer; the existing unsuffixed setup name remains the x64 download for older updater compatibility. Windows 10/11 are the supported OS family; Windows 11 itself requires a 64-bit PC.

### Compact window, visible transfers, and build updates

The normal window starts at 1360 x 860 logical points, respects Windows display scaling, preserves usable saved sizes and supports resize/maximize. IDM's official main-window screenshots were used as a compact, table-first reference; IDM does not specify one fixed default window size.

Browser handoffs switch out of Settings, clear category/search filters, select the new transfer and show IDG. A folder icon with an Open folder tooltip sits at the far right of each download row, after Added, and is also available in the compact details panel; the toolbar can open the default folder without a selection.

Download history is saved under `%LOCALAPPDATA%/IDG/download-history.json`, including completed and failed entries. Cookies, authorization headers, and live download-worker state are excluded. Transfers interrupted by closing/restarting IDG remain listed with an explanation; restarting a transfer requires adding the link again. Existing files are preserved. Older builds did not save history, so this cannot reconstruct their previous session lists.

Updates compare both the version and the published source build. A later 1.4.8 build triggers an alert with its fixes; the installed build is not repeatedly offered, and older releases are ignored. Release notes include a generated `IDG-BUILD` marker. Existing binaries without this logic need a one-time manual installation of this refresh. Windows Setup now uses Restart Manager's force-close fallback and disables automatic app restarting, so close-to-tray cannot leave installation waiting indefinitely. Setup's close-applications confirmation stops running transfers.

The compact statistics use four colored icon cards. The sidebar shows only **Download folder**, with its path hidden in both the row and tooltip. Click it to open the configured folder; change that folder in Settings. The sidebar fits without scrolling, with clear separation between category labels and count badges, and the empty-state Add download split button has been removed. Settings has compact Downloads, App, Updates and Browser tabs with a visible Save/Reset footer. Downloads includes the optional per-download speed limit, with **Unlimited** selected by default. The header links to GitHub, and the App tab credits **Mustafa Ali**. See the [display and speed verification report](docs/display-and-speed-qa.md).
