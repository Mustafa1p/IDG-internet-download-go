/* Recognize ordinary file links and the public download URLs exposed by file pages. */
globalThis.idgPageLinks = (() => {
  const maxLinks = 200;
  const fileExtension = /\.(?:7z|rar|zip)(?:\.\d{2,5})?$|\.(?:r\d{2,4}|z\d{2,4}|tar|gz|bz2|xz|cab|iso|img|bin|exe|msi|msix|apk|dmg|pkg|deb|rpm|pdf|epub|docx?|xlsx?|pptx?|txt|csv|json|mp[234]|mkv|avi|mov|wmv|webm|m4[av]|wav|ogg|opus|flac|aac|torrent|eml|png|jpe?g|gif|webp|svg)$/i;
  const urlText = /https?:\/\/[^\s<>"'\x60]+/gi;
  function webUrl(value, base) {
    try {
      const url = new URL(value, base);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch { return null; }
  }
  function filename(value) {
    if (!value) return null;
    try { value = decodeURIComponent(value); } catch { /* The name can contain a literal percent sign. */ }
    value = value.trim();
    return value && value.length <= 240 && !/[/\\\u0000-\u001f\u007f]/.test(value) ? value : null;
  }
  function isFileHost(host) {
    return host === "fuckingfast.co" || host.endsWith(".fuckingfast.co");
  }
  function hostedFile(value, base) {
    const url = webUrl(value, base);
    return url?.protocol === "https:" && !url.port && isFileHost(url.hostname)
      && /^\/dl\/[^\s/]+/i.test(url.pathname) ? url : null;
  }
  function candidate(value, hint = "", base) {
    if (typeof value !== "string" || value.length > 8192) return null;
    const url = webUrl(value, base);
    if (!url) return null;
    const landing = url.protocol === "https:" && !url.port && ["fuckingfast.co", "www.fuckingfast.co"].includes(url.hostname)
      && /^\/[a-z0-9]+\/?$/i.test(url.pathname);
    const leaf = filename(url.pathname.split("/").pop());
    const fragment = filename(url.hash.slice(1));
    const queryName = filename(url.searchParams.get("filename") || url.searchParams.get("file_name") || url.searchParams.get("download"));
    const namedFile = [fragment, queryName, leaf].find(name => name && fileExtension.test(name));
    const suggested = filename(hint);
    const direct = hostedFile(url.href) || namedFile && (namedFile !== fragment || fileExtension.test(leaf || "") || queryName);
    if (!landing && !direct && !suggested) return null;
    url.hash = "";
    // HTML links with an explicit download name may use extensionless endpoints.
    return { url: url.href, name: suggested || namedFile || (landing ? "Hosted file" : leaf || "Download"), landing };
  }
  function parsedSize(value) {
    const matches = Array.from((value || "").matchAll(/\b(\d+(?:[.,]\d+)?)\s*(TiB|GiB|MiB|KiB|TB|GB|MB|KB|bytes|B)\b/gi));
    if (matches.length !== 1) return null;
    const [, count, unit] = matches[0];
    const power = "BKMGT".indexOf(unit[0].toUpperCase());
    const bytes = Math.round(Number(count.replace(",", ".")) * (unit.toLowerCase().includes("i") ? 1024 : 1000) ** power);
    return Number.isSafeInteger(bytes) && bytes >= 0 ? bytes : null;
  }
  function numericSize(value) {
    if (!/^\d+$/.test(value || "")) return parsedSize(value);
    const bytes = Number(value);
    return Number.isSafeInteger(bytes) ? bytes : null;
  }
  function exposedHostedFile(markup, pageUrl) {
    // Read literal targets only. Never run scripts extracted from a file page.
    const expressions = [
      /(?:\bhref|\bdata-download-url)\s*=\s*(["'])([^"'<>]+)\1/gi,
      /\bwindow\.open\s*\(\s*(["'])([^"'<>]+)\1/g,
    ];
    for (const pattern of expressions) {
      for (const [, , value] of markup.matchAll(pattern)) {
        const file = hostedFile(value.replace(/&amp;/g, "&"), pageUrl);
        if (file) return file.href;
      }
    }
    return null;
  }
  return { maxLinks, webUrl, candidate, numericSize, parsedSize, exposedHostedFile, hostedFile, urlText };
})();

if (typeof document !== "undefined" && /^https?:$/.test(location.protocol)) {
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (message.type !== "collectPageDownloads" || sender.id !== chrome.runtime.id) return;
    const { candidate, maxLinks, webUrl, numericSize, parsedSize, exposedHostedFile, urlText } = idgPageLinks;
    const found = new Map();
    function add(entry, size) {
      if (!entry) return;
      const prior = found.get(entry.url);
      if (prior) {
        if (entry.referer) prior.referer = entry.referer;
        if ((prior.name === "Hosted file" || entry.referer) && entry.name !== "Hosted file") prior.name = entry.name;
        prior.size ??= size;
      } else if (found.size < maxLinks) {
        found.set(entry.url, { ...entry, size });
      }
    }
    for (const link of document.querySelectorAll("a[href]")) {
      if (!link.getClientRects().length || link.closest("[hidden],[aria-hidden=true]")) continue;
      const download = link.getAttribute("download");
      const leaf = download === "" ? webUrl(link.href)?.pathname.split("/").pop() : null;
      const entry = candidate(link.href, download === "" ? leaf || "Download" : download, document.baseURI);
      if (!entry) continue;
      const parent = link.parentElement;
      const rowText = parent?.childElementCount <= 5 && parent.querySelectorAll("a[href]").length === 1 ? parent.innerText : "";
      const size = numericSize(link.getAttribute("data-size") || link.getAttribute("data-file-size"))
        ?? parsedSize(link.innerText) ?? parsedSize(link.title) ?? parsedSize(rowText?.slice(0, 240));
      add(entry, size);
    }
    for (const line of (document.body?.innerText || "").slice(0, 512000).split(/\r?\n/)) {
      const links = Array.from(line.matchAll(urlText), match => match[0]);
      for (const value of links) {
        add(candidate(value.replace(/[),;>\]]+$/, "")), links.length === 1 ? parsedSize(line.replace(value, "")) : null);
      }
    }
    // A user can also scan a file host page already open in their browser.
    const current = candidate(location.href);
    if (current?.landing) {
      const target = exposedHostedFile(document.documentElement.innerHTML.slice(0, 512000), location.href);
      if (target) add({ ...current, url: target, landing: false, referer: current.url }, null);
    }
    respond({ page: location.href, entries: [...found.values()] });
  });
}
