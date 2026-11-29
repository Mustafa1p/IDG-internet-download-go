const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright-core', { paths: [process.cwd(), path.resolve('target/browser-check')] }));

(async () => {
  const extension = path.resolve('extension');
  const context = await chromium.launchPersistentContext(path.resolve('target/browser-check/batch-' + Date.now()), {
    executablePath: process.env.IDG_TEST_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    headless: true,
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension, '--no-first-run', '--host-resolver-rules=MAP fuckingfast.co 127.0.0.1'],
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const pageUrl = 'https://paste.example.org/?fixture#client-side-key';
    await context.route('https://paste.example.org/**', route => route.fulfill({
      contentType: 'text/html',
      body: '<h1>Download links</h1><a href="https://fuckingfast.co/first#Fixture.part1.rar">Part 1</a><pre>'
        + 'https://fuckingfast.co/first#Fixture.part1.rar\n'
        + 'https://fuckingfast.co/second#Fixture.part2.rar\n'
        + 'https://fuckingfast.co/third#Fixture.part3.rar\n'
        + 'https://fuckingfast.co/fourth#Fixture.part4.rar\n'
        + 'https://fuckingfast.co.example.org/advert#Fake.rar\n'
        + '</pre><a href="https://files.example.org/fixture.7z.001" data-size="12000000">Split archive</a>'
        + '<a href="https://server.safefilehosting.com/files/download.php" download="Needs token.zip">Needs token</a>'
        + '<a href="javascript:alert(1)" download="Unsafe.zip">Unsafe</a>',
    }));
    const browserLookups = [];
    await context.route('https://fuckingfast.co/**', route => {
      const pathname = new URL(route.request().url()).pathname;
      browserLookups.push(pathname);
      return route.fulfill({
        contentType: 'text/html',
        body: pathname === '/fourth'
          ? '<button onclick="window.open(\'https://dl.fuckingfast.co/dl/fourth\')">Download</button>'
          : '<h1>Access challenge fixture</h1>',
      });
    });
    const page = await context.newPage();
    await page.goto(pageUrl);
    const tab = await worker.evaluate(async url => (await chrome.tabs.query({})).find(tab => tab.url === url), pageUrl);
    assert.ok(tab?.id);

    await worker.evaluate(() => {
      globalThis.requests = [];
      globalThis.downloads = [];
      globalThis.rejectFourth = true;
      const navigate = chrome.tabs.update.bind(chrome.tabs);
      chrome.tabs.update = async (id, update) => {
        // Let Playwright attach to the newly created blank tab before navigation.
        if (update.url?.startsWith('https://fuckingfast.co/')) {
          while (!globalThis.fixtureRouteReady) await new Promise(resolve => setTimeout(resolve, 30));
          globalThis.fixtureRouteReady = false;
        }
        return navigate(id, update);
      };
      const original = fetch;
      globalThis.fetch = async (value, options = {}) => {
        const url = new URL(value);
        if (url.origin === 'http://127.0.0.1:17843') {
          if (url.pathname === '/health') return Response.json({ status: 'ok', version: 'test' });
          if (url.pathname === '/downloads') {
            const payload = JSON.parse(options.body);
            if (payload.filename === 'Fixture.part4.rar' && rejectFourth) {
              return Response.json({ error: 'Fixture refused the first handoff' }, { status: 503 });
            }
            downloads.push(payload);
            return Response.json({ id: downloads.length }, { status: 201 });
          }
          if (url.pathname === '/extension/heartbeat') return Response.json({});
        }
        if (url.hostname === 'fuckingfast.co' || url.hostname === 'dl.fuckingfast.co') {
          requests.push({ url: url.href, method: options.method || 'GET', credentials: options.credentials });
          if (['/third', '/fourth'].includes(url.pathname)) return new Response('Protected', { status: 403 });
          if (url.hostname === 'fuckingfast.co') {
            const target = 'https://dl.fuckingfast.co/dl' + url.pathname;
            const markup = url.pathname === '/first'
              ? '<script>window.open("' + target + '")</script>'
              : '<a href="' + target + '">Download</a>';
            return new Response(markup, { headers: { 'content-type': 'text/html' } });
          }
          return new Response(null, { headers: { 'content-type': 'application/octet-stream', 'content-length': '25000000' } });
        }
        return original(value, options);
      };
    });
    const popup = await context.newPage();
    await popup.setViewportSize({ width: 420, height: 720 });
    await popup.addInitScript(tab => {
      if (location.protocol === 'chrome-extension:') chrome.tabs.query = async () => [tab];
    }, { id: tab.id, url: pageUrl });
    context.on('page', async helper => {
      if (helper === popup || helper === page) return;
      await helper.waitForURL('about:blank').catch(() => {});
      await worker.evaluate(() => { globalThis.fixtureRouteReady = true; }).catch(() => {});
    });
    await popup.goto('chrome-extension://' + new URL(worker.url()).hostname + '/popup.html');
    await popup.getByRole('heading', { name: 'Files on this page' }).waitFor();
    const panel = popup.getByRole('region', { name: 'Files on this page' });
    await panel.getByText('5 files detected').waitFor();
    const row = name => panel.getByRole('listitem').filter({ has: popup.getByRole('checkbox', { name, exact: true }) });
    await row('Fixture.part1.rar').getByText('25 MB', { exact: true }).waitFor();
    await row('fixture.7z.001').getByText('12 MB', { exact: true }).waitFor();
    await row('Fixture.part3.rar').getByRole('link', { name: 'Open file page' }).waitFor();
    await row('Fixture.part4.rar').getByRole('link', { name: 'Open file page' }).waitFor();
    assert.equal(await panel.getByRole('link', { name: 'Open file page' }).count(), 2);

    await panel.getByRole('checkbox', { name: 'Select all' }).uncheck();
    assert.equal(await panel.getByRole('button', { name: 'Download selected' }).isDisabled(), true);
    for (const name of ['Fixture.part1.rar', 'Fixture.part3.rar', 'Fixture.part4.rar']) {
      await panel.getByRole('checkbox', { name, exact: true }).check();
    }
    await popup.screenshot({ path: 'target/browser-check/page-batch-preview.png' });
    await panel.getByRole('button', { name: 'Download 3 files' }).click();
    try { await panel.getByText('1 sent. 2 still need attention.').waitFor({ timeout: 12000 }); }
    catch (error) {
      console.error(await panel.innerText(), browserLookups, await worker.evaluate(() => ({ downloads, requests })));
      throw error;
    }
    await row('Fixture.part1.rar').getByText('Sent to IDG').waitFor();
    try { await row('Fixture.part4.rar').getByText('Fixture refused the first handoff').waitFor({ timeout: 6000 }); }
    catch (error) {
      console.error(await panel.innerText(), browserLookups);
      throw error;
    }
    let accepted = await worker.evaluate(() => downloads);
    assert.deepEqual(accepted.map(({ filename, show_dialog, url, referrer }) => ({ filename, show_dialog, url, referrer })), [{
      filename: 'Fixture.part1.rar', show_dialog: false, url: 'https://dl.fuckingfast.co/dl/first',
      referrer: 'https://fuckingfast.co/first',
    }]);
    assert.ok((await worker.evaluate(() => requests)).every(item =>
      item.credentials === 'omit' && (item.method === 'HEAD' || !item.url.includes('/dl/'))));

    await worker.evaluate(() => { rejectFourth = false; });
    await panel.getByRole('checkbox', { name: 'Fixture.part3.rar', exact: true }).uncheck();
    await panel.getByRole('button', { name: 'Download 1 file' }).click();
    await panel.getByText('1 file sent to IDG.').waitFor();
    accepted = await worker.evaluate(() => downloads);
    assert.deepEqual(accepted.map(item => item.filename), ['Fixture.part1.rar', 'Fixture.part4.rar']);
    assert.ok(accepted.every(item => item.show_dialog === false));
    assert.deepEqual([...new Set(browserLookups)], ['/third', '/fourth']);

    await panel.getByRole('checkbox', { name: 'fixture.7z.001', exact: true }).check();
    await panel.getByRole('button', { name: 'Download 1 file' }).click();
    await row('fixture.7z.001').getByText('Sent to IDG').waitFor();
    accepted = await worker.evaluate(() => downloads);
    assert.equal(accepted.at(-1).referrer, 'https://paste.example.org/');
    assert.equal(accepted.at(-1).url, 'https://files.example.org/fixture.7z.001');

    const denied = await page.evaluate(() => window.chrome?.runtime?.id || null);
    assert.equal(denied, null, 'the page does not gain extension privileges');
    await page.goto('https://paste.example.org/another-page');
    await panel.getByRole('checkbox', { name: 'Fixture.part2.rar', exact: true }).check();
    await panel.getByRole('button', { name: 'Download 1 file' }).click();
    await panel.getByText('The page changed or IDG is paused. Scan the page again.').waitFor();

    console.log('PASS Edge page scan, sizes, deduplication, file selection, partial failure, retry and stale-page guard');
  } finally {
    await context.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
