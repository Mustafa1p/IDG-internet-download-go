/* Selection and progress for the current browser page. */
const batchPanel = document.getElementById("page-downloads");
const batchCount = document.getElementById("batch-count");
const batchList = document.getElementById("batch-list");
const batchAll = document.getElementById("batch-all");
const batchAllLabel = document.getElementById("batch-all-label");
const batchSend = document.getElementById("batch-send");
const batchRefresh = document.getElementById("batch-refresh");
const batchMessage = document.getElementById("batch-message");
let batchTab, batchRows = [], batchGeneration = 0, batchSending = false;

function readableSize(bytes) {
  if (bytes == null) return "Size unavailable";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const order = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log10(bytes || 1) / 3)));
  return Intl.NumberFormat(undefined, { maximumFractionDigits: order ? 1 : 0 }).format(bytes / 1000 ** order) + " " + units[order];
}
function selectedFiles() {
  return batchRows.filter(row => row.check.checked && !row.sent);
}
function updateSelection() {
  const available = batchRows.filter(row => !row.sent);
  const count = selectedFiles().length;
  batchAll.checked = count > 0 && count === available.length;
  batchAll.indeterminate = count > 0 && count < available.length;
  batchAll.disabled = batchSending || !available.length;
  batchRefresh.disabled = batchSending;
  batchSend.disabled = batchSending || !count;
  batchSend.textContent = batchSending ? "Sending to IDG…" : count ? "Download " + count + (count === 1 ? " file" : " files") : "Download selected";
  for (const row of batchRows) row.check.disabled = batchSending || row.sent;
}
function makeFileRow(entry) {
  const row = document.createElement("li");
  row.className = "batch-file";
  const check = document.createElement("input");
  check.type = "checkbox";
  check.checked = !entry.sent;
  check.setAttribute("aria-label", entry.name);
  check.addEventListener("change", updateSelection);
  const summary = document.createElement("div");
  const name = document.createElement("span");
  name.className = "batch-name";
  name.textContent = entry.name;
  name.dir = "auto";
  const hint = document.createElement("span");
  hint.className = "batch-hint";
  hint.textContent = entry.sent ? "Sent to IDG" : new URL(entry.url).hostname;
  const open = document.createElement("a");
  open.href = entry.url;
  open.target = "_blank";
  open.rel = "noopener noreferrer";
  open.textContent = "Open file page";
  open.hidden = true;
  summary.append(name, hint, open);
  const size = document.createElement("span");
  size.className = "batch-size";
  size.textContent = readableSize(entry.size);
  row.append(check, summary, size);
  return { row, check, hint, open, sizeLabel: size, ...entry };
}
function hidePageFiles() {
  batchGeneration++;
  batchPanel.hidden = true;
}
async function scanCurrentPageFiles(tabId, manual = false) {
  const generation = ++batchGeneration;
  const isCurrent = () => generation === batchGeneration;
  batchTab = tabId;
  batchMessage.textContent = manual ? "Scanning this page…" : "";
  batchRefresh.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({ type: "scanPageDownloads", tabId });
    if (!isCurrent()) return;
    if (!result?.ok) throw new Error(result?.error || "Reload the page to scan again.");
    const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    batchRows = result.entries.sort((a, b) => compare.compare(a.name, b.name)).map(makeFileRow);
    batchList.replaceChildren(...batchRows.map(entry => entry.row));
    batchPanel.hidden = !manual && !batchRows.length;
    batchAllLabel.hidden = !batchRows.length;
    batchCount.textContent = batchRows.length + (batchRows.length === 1 ? " file detected" : " files detected");
    batchMessage.textContent = "";
    updateSelection();
    // Limit outstanding metadata checks and leave the selection usable while they run.
    const pending = batchRows.filter(entry => !entry.sent && (entry.landing || entry.size === null)).slice(0, 40);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(4, pending.length) }, async () => {
      while (isCurrent() && next < pending.length) {
        const entry = pending[next++];
        if (entry.size === null) entry.sizeLabel.textContent = "Checking size…";
        let info;
        try { info = await chrome.runtime.sendMessage({ type: "inspectPageDownload", tabId, url: entry.url }); } catch {}
        if (!isCurrent() || entry.sent) continue;
        entry.sizeLabel.textContent = readableSize(info?.size ?? entry.size);
        if (info?.needsPage) entry.open.hidden = false;
      }
    }));
  } catch (error) {
    if (manual && isCurrent()) batchMessage.textContent = error.message;
  } finally {
    if (isCurrent() && !batchSending) batchRefresh.disabled = false;
  }
}
document.getElementById("batch-discover").addEventListener("click", () => {
  if (!batchSending && batchTab != null) void scanCurrentPageFiles(batchTab, true);
});
batchRefresh.addEventListener("click", () => void scanCurrentPageFiles(batchTab, true));
batchAll.addEventListener("change", () => {
  for (const entry of batchRows) if (!entry.sent) entry.check.checked = batchAll.checked;
  updateSelection();
});
batchSend.addEventListener("click", async () => {
  const rows = selectedFiles();
  if (batchSending || !rows.length) return;
  batchSending = true;
  updateSelection();
  batchMessage.textContent = "Sending selected files to IDG.";
  try {
    const response = await chrome.runtime.sendMessage({ type: "sendPageDownloads", tabId: batchTab, urls: rows.map(row => row.url) });
    if (!response?.ok) throw new Error(response?.error || "Could not send the files to IDG.");
    const outcomes = new Map(response.results.map(result => [result.url, result]));
    for (const row of rows) {
      const result = outcomes.get(row.url);
      row.sent = result?.ok === true;
      if (row.sent) row.check.checked = false;
      row.hint.textContent = row.sent ? "Sent to IDG" : result?.error || "Could not send this file.";
      row.hint.classList.toggle("error", !row.sent);
      row.open.hidden = row.sent || !result?.needsPage;
    }
    const accepted = rows.filter(row => row.sent).length;
    batchMessage.textContent = accepted === rows.length ? (accepted === 1 ? "1 file sent to IDG." : accepted + " files sent to IDG.")
      : (accepted ? accepted + " sent. " : "") + (rows.length - accepted) + " still need attention.";
  } catch (error) {
    batchMessage.textContent = error.message;
  } finally {
    batchSending = false;
    updateSelection();
  }
});
