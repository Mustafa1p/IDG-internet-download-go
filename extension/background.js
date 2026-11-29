/**
 * IDG – Internet Download GO — browser extension background service worker
 *
 * Sends downloads over the loopback API, using native messaging to launch IDG when closed.
 *
 * MV3-compatible approach:
 *  1. chrome.downloads.onCreated  — catches all browser download starts
 *  2. Pauses the browser download while IDG acknowledges the handoff
 *  3. Cancels only after acceptance; resumes on failure
 */

importScripts("page-links.js");

const API_BASE        = "http://127.0.0.1:17843";
const MIN_SIZE_BYTES  = 1024 * 100;   // ignore files < 100 KB

// File extensions that should always be intercepted
const INTERCEPT_EXT = new Set([
  "exe","msi","dmg","pkg","deb","rpm","apk",
  "zip","rar","7z","tar","gz","bz2","xz","cab","iso",
  "pdf","doc","docx","xls","xlsx","ppt","pptx",
  "mp3","mp4","avi","mkv","mov","wmv","flv","webm","m4v","m4a",
  "wav","ogg","flac","aac","mp2","wma",
  "torrent","eml",
]);

// MIME types to intercept
const INTERCEPT_MIME = new Set([
  "message/rfc822",
  "application/octet-stream",
  "application/zip","application/x-zip","application/x-zip-compressed",
  "application/x-rar","application/x-rar-compressed","application/x-7z-compressed",
  "application/x-tar","application/gzip","application/x-gzip",
  "application/pdf","application/msword",
  "application/x-dosexec","application/x-msdos-program","application/x-msi",
  "application/x-bittorrent","application/torrent",
  "video/mp4","video/x-mp4","video/mpeg","video/webm","video/avi",
  "video/x-msvideo","video/quicktime","video/x-flv","video/flv",
  "video/x-ms-wmv","video/3gpp","video/mkv",
  "audio/mpeg","audio/mp3","audio/mp4","audio/ogg","audio/wav","audio/x-ms-wma",
]);

let interceptEnabled = true;
let serverOnline = false;
let installed = false;
let connectionError = "";
let lastHealth = null;
let activeHandoffs = 0;
let pausedSites = [];
const settingsReady = chrome.storage.local.get({ interceptEnabled: true, statusOnlyPopup: false, pausedSites: [] }).then(async settings => {
  pausedSites = Array.isArray(settings.pausedSites) ? settings.pausedSites.filter(site => typeof site === "string") : [];
  interceptEnabled = settings.statusOnlyPopup ? settings.interceptEnabled : true;
  if (!settings.statusOnlyPopup) await chrome.storage.local.set({ interceptEnabled: true, statusOnlyPopup: true });
});

function validUrl(value) {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}

// Treat www and the bare hostname as the same site; never match suffix lookalikes.
function siteHost(value) {
  try { return validUrl(value) ? new URL(value).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "") : null; }
  catch { return null; }
}
function isSitePaused(value) { return pausedSites.includes(siteHost(value)); }
function siteStatus(url) {
  return { site: siteHost(url), paused: isSitePaused(url), enabled: interceptEnabled && !isSitePaused(url) };
}
async function updateTabBadge(tab) {
  if (tab?.id == null) return;
  // Tabs can disappear between the event/query and any of these API calls.
  try {
    const paused = isSitePaused(tab.url);
    const ready = interceptEnabled && (serverOnline || installed);
    await chrome.action.setBadgeText({ tabId: tab.id, text: paused ? "!" : ready ? "✓" : "OFF" });
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: paused ? "#c48118" : ready ? "#16865b" : "#dc5662" });
    await chrome.action.setTitle({ tabId: tab.id, title: paused ? `IDG: Paused on ${siteHost(tab.url)}` : ready ? "IDG: Active on this site" : "IDG: Not connected or disabled" });
  } catch { /* A closed tab has no badge to update. */ }
}
async function refreshSiteTabs() {
  const tabs = await chrome.tabs.query({});
  await Promise.all(tabs.map(async tab => {
    try {
      await updateTabBadge(tab);
      await chrome.tabs.sendMessage(tab.id, { type: "siteStateChanged", ...siteStatus(tab.url) });
    } catch { /* Closed tabs, internal pages, or tabs without a content script. */ }
  }));
}
chrome.tabs.onUpdated.addListener((id, change, tab) => {
  if (change.url || change.status === "loading") void settingsReady.then(() => updateTabBadge(tab)).catch(() => {});
});
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  await settingsReady;
  try { await updateTabBadge(await chrome.tabs.get(tabId)); } catch { /* Tab closed. */ }
});
void settingsReady.then(refreshSiteTabs);

function isMailExport(value) {
  try {
    const url = new URL(value);
    return validUrl(value) && url.hostname === "mail.hostinger.com" &&
      /^\/bridge\/api\/v3\/mailboxes\/[^/]+\/messages\/sources\/export$/.test(url.pathname);
  } catch { return false; }
}

function isTokenDownload(value) {
  try {
    const url = new URL(value);
    return /^[a-z0-9-]+\.safefilehosting\.com$/i.test(url.hostname) && url.pathname === "/files/download.php";
  } catch { return false; }
}

// Never convert an unrecognized browser POST download into a tokenless GET.
// This stores only method/URL metadata, not form contents or credentials.
const browserPosts = new Map();
chrome.webRequest.onBeforeRequest.addListener(details => {
  if (details.method !== "POST" || details.tabId < 0) return;
  browserPosts.delete(details.url);
  browserPosts.set(details.url, Date.now());
  for (const [url, time] of browserPosts) {
    if (Date.now() - time > 120000 || browserPosts.size > 256) browserPosts.delete(url);
  }
}, { urls: ["<all_urls>"], types: ["main_frame", "sub_frame", "other"] });
function browserPosted(url) {
  return Date.now() - (browserPosts.get(url) || 0) < 120000;
}

// Some webmail sessions use authorization/CSRF headers as well as cookies.
// Keep only the exact export request's credentials, in memory for two minutes.
const exportRequests = new Map();
chrome.webRequest.onBeforeSendHeaders.addListener(details => {
  if (!isMailExport(details.url) || details.method !== "GET" || details.tabId < 0) return;
  const headers = {};
  for (const header of details.requestHeaders || []) {
    const name = header.name.toLowerCase();
    if (["authorization", "cookie", "referer", "origin", "user-agent", "x-csrf-token", "x-xsrf-token", "x-requested-with"].includes(name) && typeof header.value === "string") headers[name] = header.value;
  }
  exportRequests.delete(details.url);
  exportRequests.set(details.url, { headers, time: Date.now() });
  for (const [url, request] of exportRequests) {
    if (Date.now() - request.time > 120000 || exportRequests.size > 64) exportRequests.delete(url);
  }
}, { urls: ["https://mail.hostinger.com/bridge/api/v3/mailboxes/*/messages/sources/export*", "http://mail.hostinger.com/bridge/api/v3/mailboxes/*/messages/sources/export*"] }, ["requestHeaders", "extraHeaders"]);

function nativeRequest(message) {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendNativeMessage("com.rust_idm.host", message, response => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else if (!response?.ok) reject(new Error(response?.error || "IDG did not accept the request"));
      else resolve(response);
    });
  });
}

async function pingServer() {
  try {
    const response = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(1500) });
    const health = await response.json();
    const valid = response.ok && health.status === "ok" && typeof health.version === "string";
    lastHealth = valid ? health : null;
    return valid;
  } catch { return false; }
}

async function reportIntegration() {
  try {
    const self = await chrome.management.getSelf();
    const response = await fetch(`${API_BASE}/extension/heartbeat`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: chrome.runtime.getManifest().version, install_type: self.installType }),
      signal: AbortSignal.timeout(4000),
    });
    if (response.ok) {
      serverOnline = true;
      await settingsReady;
      await refreshSiteTabs();
      const update = await response.json();
      if (update.reload === true && self.installType === "development" && activeHandoffs === 0) {
        const disk = await fetch(chrome.runtime.getURL("manifest.json"), { cache: "no-store" });
        const manifest = await disk.json();
        if (manifest.version === update.version && chrome.runtime.getManifest().version !== update.version && activeHandoffs === 0) chrome.runtime.reload();
      }
    }
  } catch { /* IDG may be closed; polling never launches it. */ }
}
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === "idg-integration") void updateServerStatus();
});
chrome.alarms.create("idg-integration", { periodInMinutes: 1 });
chrome.runtime.onStartup.addListener(() => void reportIntegration());
void reportIntegration();

async function updateServerStatus() {
  serverOnline = await pingServer();
  if (serverOnline) await reportIntegration();
  try {
    const response = await nativeRequest({ type: "ping" });
    installed = response.installed;
    connectionError = "";
  } catch (error) {
    installed = false;
    connectionError = error.message;
  }
  await refreshSiteTabs();
  return { interceptEnabled, serverOnline, installed, serverVersion: lastHealth?.version, youtubeReady: lastHealth?.capabilities?.youtube === true, error: connectionError };
}

function torrentMime(mime) {
  return ["application/x-bittorrent", "application/torrent"].includes(mime?.split(";")[0].trim().toLowerCase());
}

function shouldIntercept(url, mime, filesize, filename = "") {
  if (!interceptEnabled || !validUrl(url)) return false;
  if (torrentMime(mime) || isMailExport(url) || mime?.split(";")[0].trim().toLowerCase() === "message/rfc822") return true;
  if (mime && INTERCEPT_MIME.has(mime.split(";")[0].trim().toLowerCase()) &&
      (!filesize || filesize < 0 || filesize >= MIN_SIZE_BYTES)) return true;
  return [new URL(url).pathname, filename].some(name => INTERCEPT_EXT.has(name.split(".").pop().toLowerCase()));
}

function youtubeVideoUrl(value) {
  try {
    const url = new URL(value);
    let id;
    if (url.hostname === "youtu.be") id = url.pathname.slice(1);
    else if (["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "www.youtube-nocookie.com"].includes(url.hostname)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else if (/^\/(shorts|embed|live)\//.test(url.pathname)) id = url.pathname.split("/")[2];
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? `https://www.youtube.com/watch?v=${id}` : null;
  } catch { return null; }
}

function nativeError(message) {
  if (/not found|missing|forbidden|access.*denied/i.test(message)) {
    return "IDG browser integration is not registered. Install the full IDG package, open IDG once, then reload this extension.";
  }
  return message;
}

async function sendDownloadToIDG(...args) {
  activeHandoffs++;
  try { return await sendDownloadRequest(...args); }
  finally { activeHandoffs--; }
}
function xVideoUrl(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || !["x.com", "www.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com", "m.twitter.com"].includes(url.hostname)) return null;
    const match = url.pathname.match(/^\/(?:[A-Za-z0-9_]+|i\/web)\/status\/([0-9]+)(?:\/video\/([0-9]+))?\/?$/);
    if (!match || (match[2] && !(Number(match[2]) > 0 && Number(match[2]) <= 4294967295))) return null;
    return `https://x.com${url.pathname.replace(/\/$/, "")}`;
  } catch { return null; }
}
function vimeoVideoUrl(value) {
  try {
    if (!validUrl(value)) return null;
    const url = new URL(value);
    if (url.hostname === "player.vimeo.com" && /^\/video\/\d+\/?$/.test(url.pathname)) return url.href;
    if (["vimeo.com", "www.vimeo.com"].includes(url.hostname) && /^\/\d+(?:\/[A-Za-z0-9_-]+)?\/?$/.test(url.pathname)) return url.href;
  } catch {}
  return null;
}

function socialVideoUrl(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    const path = url.pathname.replace(/^\/|\/$/g, "");
    if (["instagram.com", "www.instagram.com", "m.instagram.com"].includes(url.hostname)) {
      const post = path.match(/^(?:[A-Za-z0-9_.]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)$/);
      if (post) return `https://www.instagram.com/${post[1]}/${post[2]}/`;
    }
    if (["tiktok.com", "www.tiktok.com", "m.tiktok.com"].includes(url.hostname) && /^@[^/]+\/video\/[0-9]+$/.test(path)) return `https://www.tiktok.com/${path}`;
    if (["vm.tiktok.com", "vt.tiktok.com"].includes(url.hostname) && /^[A-Za-z0-9_-]+$/.test(path)) return `https://${url.hostname}/${path}/`;
    if (["tiktok.com", "www.tiktok.com", "m.tiktok.com"].includes(url.hostname) && /^t\/[A-Za-z0-9_-]+$/.test(path)) return `https://www.tiktok.com/${path}/`;
  } catch {}
  return null;
}
function spotifyPage(value) {
  try { return ["open.spotify.com", "play.spotify.com", "spotify.com", "www.spotify.com"].includes(new URL(value).hostname); } catch { return false; }
}
function musicPageUrl(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return null;
    const path = url.pathname.replace(/\/$/, "");
    const host = url.hostname;
    if (host === "open.spotify.com" && /^\/(?:intl-[A-Za-z]+\/)?collection\/tracks$/.test(path)) {
      const values = url.searchParams.getAll("uri");
      if (values.length === 0) return 'https://open.spotify.com/collection/tracks';
      const selected = values.length === 1 && values[0].match(/^spotify:track:([A-Za-z0-9]{22})$/);
      return selected ? `https://open.spotify.com/track/${selected[1]}` : null;
    }
    const supported =
      (host === "open.spotify.com" && /^\/(?:intl-[A-Za-z]+\/)?(?:track|album|playlist|episode|show)\/[A-Za-z0-9]{22}$/.test(path)) ||
      (/^[a-z0-9-]+\.bandcamp\.com$/.test(host) && /^\/(track|album)\/[A-Za-z0-9_.-]+$/.test(path)) ||
      (["deezer.com", "www.deezer.com"].includes(host) && /^\/(?:[a-z]{2}\/)?(?:track|album|playlist)\/[0-9]+$/.test(path)) ||
      (["tidal.com", "www.tidal.com", "listen.tidal.com"].includes(host) && /^\/(?:browse\/)?(?:track|album|playlist)\/[A-Za-z0-9_-]+$/.test(path)) ||
      (host === "music.apple.com" && /^\/[a-z]{2}\/(album|playlist)\/(?:[^/]+\/)?[A-Za-z0-9_.-]+$/.test(path)) ||
      (["qobuz.com", "www.qobuz.com", "play.qobuz.com", "open.qobuz.com"].includes(host) && /\/(track|album|playlist)\//.test(path));
    if (!supported) return null;
    const track = host === "music.apple.com" ? url.searchParams.get("i") : null;
    url.protocol = "https:"; url.hash = ""; url.search = "";
    if (host === "deezer.com") url.hostname = "www.deezer.com";
    if (track) { if (!/^[0-9]+$/.test(track)) return null; url.searchParams.set("i", track); }
    return url.href;
  } catch { return null; }
}
function magnetUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "magnet:" && url.searchParams.getAll("xt").some(xt => /^urn:bt(?:ih|mh):/.test(xt));
  } catch { return false; }
}

async function sendDownloadRequest(url, filename, referrer, userAgent, postData, knownTorrent = false, showDialog = true) {
  const magnet = magnetUrl(url);
  if (!magnet && !validUrl(url)) return { ok: false, error: "Use an HTTP, HTTPS, or BitTorrent magnet link." };
  const torrent = knownTorrent || magnet || /\.torrent$/i.test(filename || "") || /\.torrent$/i.test(new URL(url).pathname);
  if (isTokenDownload(url) && (typeof postData !== "string" || !new URLSearchParams(postData).get("token"))) return { ok: false, error: "This download requires a fresh website token. Open the source page and click its download button with the updated IDG extension enabled." };
  const music = musicPageUrl(url);
  if (spotifyPage(url) && !music) return { ok: false, error: "Use a Spotify track, album or playlist link." };
  const youtube = youtubeVideoUrl(url);
  const x = xVideoUrl(url);
  const social = socialVideoUrl(url);
  const vimeo = vimeoVideoUrl(url);
  if (youtube || x || social) url = youtube || x || social;
  if (music) { url = music; referrer = music; }
  let cookies = null, media_cookies = null;
  try {
    const cookieUrl = social && new URL(url).hostname.endsWith("tiktok.com") ? "https://www.tiktok.com/" : url;
    // Music accounts belong to the encrypted music profile, not browser cookies.
    const jar = music || magnet ? [] : await chrome.cookies.getAll({ url: cookieUrl });
    if (jar.length) {
      cookies = jar.map(cookie => `${cookie.name}=${cookie.value}`).join("; ");
      if (youtube || x || social || vimeo) {
        const field = value => String(value ?? "").replace(/[\t\r\n]/g, "");
        media_cookies = "# Netscape HTTP Cookie File\n" + jar.map(cookie => [
          (cookie.httpOnly ? "#HttpOnly_" : "") + field(cookie.domain),
          cookie.domain?.startsWith(".") ? "TRUE" : "FALSE", field(cookie.path || "/"),
          cookie.secure ? "TRUE" : "FALSE", Math.floor(cookie.expirationDate || 0), field(cookie.name), field(cookie.value),
        ].join("\t")).join("\n") + "\n";
      }
    }
  } catch {}
  const download = { url, filename, referrer, cookies, media_cookies, user_agent: userAgent, show_dialog: showDialog };
  if (torrent) download.torrent = true;
  if (typeof postData === "string") {
    if (postData.length > 65536) return { ok: false, error: "Download form is too large." };
    download.post_data = postData;
  }
  const captured = exportRequests.get(url);
  if (isMailExport(url) && captured && Date.now() - captured.time <= 120000) {
    download.headers = captured.headers;
    exportRequests.delete(url);
  }
  // Never retry a POST using another transport: a lost response could duplicate it.
  const online = await pingServer();
  try {
    if (torrent) {
      const capability = online ? lastHealth : await nativeRequest({ type: "ping" });
      if (!capability?.capabilities?.torrent) return { ok: false, error: "Install the complete IDG package to download torrents." };
    }
    if (music) {
      const capability = online ? lastHealth : await nativeRequest({ type: "ping" });
      if (!capability?.capabilities?.music) return { ok: false, error: "Open IDG Settings > Music to install the original-service backend and connect your account. Update IDG if Music settings are missing." };
    }
    if (download.post_data !== undefined) {
      const capability = online ? lastHealth : await nativeRequest({ type: "ping" });
      if (!capability?.capabilities?.post_downloads) return { ok: false, error: "POST downloads require IDG 1.4.4 or newer." };
    }
    if (youtube || x || social || vimeo) {
      const capability = online ? lastHealth : await nativeRequest({ type: "ping" });
      if (vimeo && !capability?.capabilities?.vimeo) return { ok: false, error: "Vimeo requires the complete IDG v1.6.9 package or newer." };
      if (social && !capability?.capabilities?.social_media) return { ok: false, error: "Instagram and TikTok require the complete IDG v1.4.8 package or newer. Update IDG and reopen it." };
      if (x && !capability?.capabilities?.x) {
        return { ok: false, error: "X videos require the complete IDG v1.4.7 package or newer. Quit IDG in the tray, install the update, then reopen IDG." };
      }
      if (!capability?.capabilities?.youtube) {
        return { ok: false, error: "YouTube requires the complete IDG v1.2.0 package or newer. Quit the old IDG in the tray, install the update, then reopen IDG." };
      }
    }
    if (online) {
      const response = await fetch(`${API_BASE}/downloads`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(download), signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || `IDG returned HTTP ${response.status}`);
      }
    } else {
      await nativeRequest({ type: "download", download });
    }
    serverOnline = true;
    return { ok: true };
  } catch (error) {
    connectionError = nativeError(error.message);
    return { ok: false, error: connectionError };
  }
}

// PHP/redirect downloads may acquire their MIME type and filename after onCreated.
// Mark the ID before pausing: onChanged also fires during our own handoff.
const attemptedDownloads = new Set();
async function interceptDownload(item) {
  await settingsReady;
  const url = item.finalUrl || item.url;
  if (isSitePaused(item.referrer) || isSitePaused(item.url) || isSitePaused(url)) return;
  if (item.state === "complete" || item.state === "interrupted" || attemptedDownloads.has(item.id) ||
      // A native fallback has already submitted this token. Never replay it as GET.
      isTokenDownload(item.url) || isTokenDownload(url) || browserPosted(item.url) || browserPosted(url) ||
      item.byExtensionId === chrome.runtime.id || !shouldIntercept(url, item.mime, item.fileSize, item.filename)) return;
  attemptedDownloads.add(item.id);
  if (attemptedDownloads.size > 1024) attemptedDownloads.delete(attemptedDownloads.values().next().value);
  activeHandoffs++;
  try {
  // Leave the original browser download intact if IDG cannot be reached.
  let paused = false;
  try { await chrome.downloads.pause(item.id); paused = true; } catch { return; }
  const result = await sendDownloadToIDG(url, item.filename || null, item.referrer || null, navigator.userAgent, undefined, torrentMime(item.mime));
  if (result.ok) {
    try {
      await chrome.downloads.cancel(item.id);
      await chrome.downloads.erase({ id: item.id });
    } catch (error) { console.warn("[IDG] Could not clear browser download", error); }
  } else if (paused) {
    try { await chrome.downloads.resume(item.id); } catch (error) { console.warn("[IDG] Resume the download in Chrome", error); }
  }
  } finally { activeHandoffs--; }
}
chrome.downloads.onCreated.addListener(interceptDownload);
chrome.downloads.onChanged.addListener(async delta => {
  if (attemptedDownloads.has(delta.id) ||
      !["filename", "mime", "fileSize", "totalBytes", "finalUrl", "url"].some(key => key in delta)) return;
  try {
    const [item] = await chrome.downloads.search({ id: delta.id });
    if (item) await interceptDownload(item);
  } catch (error) { console.warn("[IDG] Could not inspect updated download", error); }
});

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.contextMenus.removeAll();
  for (const [id, title, contexts] of [
    ["idg-download-link", "Download with IDG", ["link"]],
    ["idg-download-image", "Download image with IDG", ["image"]],
    ["idg-download-video", "Download media with IDG", ["video", "audio"]],
  ]) chrome.contextMenus.create({ id, title, contexts });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  await settingsReady;
  if (!interceptEnabled || isSitePaused(tab?.url) || isSitePaused(info.pageUrl) || isSitePaused(info.frameUrl)) return;
  const url = musicPageUrl(info.linkUrl) || vimeoVideoUrl(info.linkUrl) || youtubeVideoUrl(info.linkUrl) || xVideoUrl(info.linkUrl) || socialVideoUrl(info.linkUrl) ||
    (info.menuItemId === "idg-download-video" ? vimeoVideoUrl(info.frameUrl) || vimeoVideoUrl(tab?.url) || musicPageUrl(tab?.url) || youtubeVideoUrl(tab?.url) || xVideoUrl(tab?.url) || socialVideoUrl(tab?.url) : null) || info.linkUrl || info.srcUrl;
  if (!url || isSitePaused(url)) return;
  const result = await sendDownloadToIDG(url, null, info.pageUrl || tab?.url || null, navigator.userAgent);
  if (!result.ok) {
    await chrome.action.setBadgeText({ text: "!" });
    await chrome.action.setTitle({ title: `IDG: ${result.error}` });
  }
});

/* Keep selected links tied to the page that supplied them. */
const pageDownloads = new Map();
const maxSizeChecks = 40;

async function scanPageDownloads(tabId) {
  const tab = await chrome.tabs.get(tabId);
  if (!siteStatus(tab.url).enabled) throw new Error("Enable IDG on this page to detect files.");
  const scan = await chrome.tabs.sendMessage(tabId, { type: "collectPageDownloads" }, { frameId: 0 });
  if (!scan || scan.page !== tab.url) throw new Error("The page changed. Scan it again.");
  const entries = new Map();
  const source = idgPageLinks.candidate(scan.page);
  for (const raw of scan.entries.slice(0, idgPageLinks.maxLinks)) {
    const entry = idgPageLinks.candidate(raw.url, raw.name);
    if (!entry || entries.has(entry.url) || isSitePaused(entry.url) || isTokenDownload(entry.url) || browserPosted(entry.url)) continue;
    entry.size = Number.isSafeInteger(raw.size) && raw.size >= 0 ? raw.size : null;
    if (source?.landing && raw.referer === source.url && idgPageLinks.hostedFile(entry.url)) {
      entry.referer = source.url;
    }
    entries.set(entry.url, entry);
  }
  const previous = pageDownloads.get(tabId);
  const sent = previous?.page === scan.page ? previous.sent : new Set();
  if (previous?.busy) throw new Error("IDG is still sending the previous selection.");
  const state = { page: scan.page, entries, sent, busy: false, checked: 0 };
  pageDownloads.delete(tabId);
  pageDownloads.set(tabId, state);
  if (pageDownloads.size > 16) pageDownloads.delete(pageDownloads.keys().next().value);
  return { ok: true, entries: [...entries.values()].map(entry => ({ ...entry, sent: sent.has(entry.url) })) };
}

async function getPageDownloads(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const state = pageDownloads.get(tabId);
  if (!state || tab.url !== state.page || !siteStatus(tab.url).enabled) {
    throw new Error("The page changed or IDG is paused. Scan the page again.");
  }
  return state;
}

async function readBoundedHtml(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let html = "", bytes = 0;
  try {
    while (bytes < 512000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value.subarray(0, 512000 - bytes), { stream: true });
      bytes += value.length;
    }
    return html + decoder.decode();
  } finally {
    void reader.cancel().catch(() => {});
  }
}

function mayCheckSize(value) {
  const url = new URL(value);
  // Skip token-bearing links, local hosts, and numeric IP addresses.
  return !url.search && /\.[a-z]{2,}$/i.test(url.hostname)
    && !/\.(?:local|internal|test|localhost)$/i.test(url.hostname);
}

async function resolvePageDownload(entry, checkSize) {
  const metadata = { size: entry.size, target: entry.landing ? null : entry.url };
  try {
    if (entry.landing) {
      const response = await fetch(entry.url, {
        credentials: "omit", redirect: "error", signal: AbortSignal.timeout(4500),
      });
      if (!response.ok || !/^text\/html\b/i.test(response.headers.get("content-type") || "")) return metadata;
      metadata.target = idgPageLinks.exposedHostedFile(await readBoundedHtml(response), entry.url);
    }
    if (checkSize && metadata.size === null && metadata.target && mayCheckSize(metadata.target)) {
      const response = await fetch(metadata.target, {
        method: "HEAD", credentials: "omit", redirect: "error", signal: AbortSignal.timeout(3500),
      });
      if (response.ok && !/^text\/html\b/i.test(response.headers.get("content-type") || "")) {
        metadata.size = idgPageLinks.numericSize(response.headers.get("content-length"));
      }
    }
  } catch { /* Some servers only expose metadata during the file transfer. */ }
  return metadata;
}

async function inspectPageDownload(state, url) {
  const entry = state.entries.get(url);
  if (!entry) throw new Error("This file is no longer in the scan.");
  if (!entry.inspection && state.checked < maxSizeChecks && (entry.landing || entry.size === null)) {
    state.checked++;
    entry.inspection = resolvePageDownload(entry, true);
  }
  const info = await entry.inspection;
  return { ok: true, size: info?.size ?? entry.size, needsPage: Boolean(info && !info.target) };
}

async function resolveInBrowser(entry) {
  let tab;
  try {
    // Called only for a selected, recognized file page after its HTTP lookup failed.
    tab = await chrome.tabs.create({ url: "about:blank", active: false });
    await chrome.tabs.update(tab.id, { url: entry.url });
    for (let attempt = 0; attempt < 16; attempt++) {
      const page = await chrome.tabs.get(tab.id);
      if (page.url && page.url !== entry.url && page.url !== "about:blank") break;
      if (page.status === "complete" && page.url === entry.url) {
        const scan = await chrome.tabs.sendMessage(tab.id, { type: "collectPageDownloads" }, { frameId: 0 }).catch(() => null);
        if (scan?.page === entry.url) {
          const file = scan.entries.find(candidate => candidate.referer === entry.url && idgPageLinks.hostedFile(candidate.url));
          if (file) return file.url;
        }
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  } catch { /* The user may have closed the helper tab. */ }
  finally {
    if (tab?.id != null) await chrome.tabs.remove(tab.id).catch(() => {});
  }
  return null;
}

async function sendPageDownloads(state, urls) {
  if (state.busy) throw new Error("A selection is already being sent.");
  if (!Array.isArray(urls) || !urls.length || urls.length > idgPageLinks.maxLinks) throw new Error("Choose files first.");
  state.busy = true;
  activeHandoffs++;
  try {
    const results = [];
    let browserChecks = 0;
    for (const url of new Set(urls)) {
      const entry = state.entries.get(url);
      if (!entry || isSitePaused(state.page) || isSitePaused(url) || isTokenDownload(url) || browserPosted(url) || !interceptEnabled) {
        results.push({ url, ok: false, error: "This file is unavailable or paused." });
        continue;
      }
      if (state.sent.has(url)) {
        results.push({ url, ok: true });
        continue;
      }
      const info = entry.landing ? await entry.inspection || await resolvePageDownload(entry, false) : { target: entry.url };
      let target = info.target;
      if (!target && entry.landing && browserChecks < 8) {
        browserChecks++;
        target = await resolveInBrowser(entry);
      }
      if (!target || isSitePaused(target) || isTokenDownload(target) || browserPosted(target)) {
        entry.inspection = undefined;
        results.push({ url, ok: false, needsPage: true, error: "Open the file page to continue." });
        continue;
      }
      const referrer = entry.landing ? entry.url : entry.referer || new URL(state.page).origin + "/";
      const result = await sendDownloadToIDG(target, entry.name === "Hosted file" ? null : entry.name,
        referrer, navigator.userAgent, undefined, false, false);
      if (result.ok) state.sent.add(url);
      results.push({ url, ...result });
    }
    return { ok: true, results };
  } finally {
    activeHandoffs--;
    state.busy = false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    await settingsReady;
    // Content scripts may download or read their own site state; settings belong to the popup.
    const popup = sender.url === chrome.runtime.getURL("popup.html");
    if (sender.tab && !popup && !["download", "getSiteStatus"].includes(message.type)) return { ok: false };
    switch (message.type) {
      case "scanPageDownloads":
        if (!popup) return { ok: false };
        return scanPageDownloads(message.tabId);
      case "inspectPageDownload":
        if (!popup) return { ok: false };
        return inspectPageDownload(await getPageDownloads(message.tabId), message.url);
      case "sendPageDownloads":
        if (!popup) return { ok: false };
        return sendPageDownloads(await getPageDownloads(message.tabId), message.urls);
      case "getSiteStatus": {
        const tab = !popup && sender.tab ? sender.tab : await chrome.tabs.get(message.tabId);
        return { ok: true, ...siteStatus(tab.url) };
      }
      case "setSitePaused": {
        const tab = await chrome.tabs.get(message.tabId);
        const site = siteHost(tab.url);
        if (!site) return { ok: false, error: "Open a website to pause IDG." };
        const next = pausedSites.filter(value => value !== site);
        if (message.paused === true) next.push(site);
        await chrome.storage.local.set({ pausedSites: next });
        pausedSites = next;
        await refreshSiteTabs();
        return { ok: true, ...siteStatus(tab.url) };
      }
      case "getStatus":
      case "ping": return updateServerStatus();
      case "toggleIntercept":
        interceptEnabled = message.enabled === true;
        await chrome.storage.local.set({ interceptEnabled });
        return { interceptEnabled };
      case "download":
        if (isSitePaused(sender.tab?.url) || isSitePaused(sender.url) || isSitePaused(message.referrer) || isSitePaused(message.url)) return { ok: false, error: "IDG is paused on this site." };
        if (sender.tab && !interceptEnabled) return { ok: false, error: "IDG interception is disabled." };
        return sendDownloadToIDG(message.url, typeof message.filename === "string" ? message.filename : null, sender.tab ? (vimeoVideoUrl(sender.url) ? sender.tab.url || sender.url : sender.url) : message.referrer, navigator.userAgent, message.post_data);
      case "list": {
        // Polling must not start the desktop app.
        if (!await pingServer()) return { ok: false, error: "Open IDG to view your downloads." };
        const response = await fetch(`${API_BASE}/downloads`, { signal: AbortSignal.timeout(2000) });
        return { ok: response.ok, data: await response.json() };
      }
      default: return { ok: false, error: "Unknown request" };
    }
  })().then(sendResponse).catch(error => sendResponse({ ok: false, error: error.message }));
  return true;
});
