// Runs every tests/*.test.js against a throwaway local server.
//   node tests/run.js            all tests
//   node tests/run.js division   only files whose name contains "division"
const fs = require('fs');
const path = require('path');
const { serve, launch, makeContext } = require('./lib');

(async () => {
  const filter = process.argv[2] || '';
  const files = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js') && f.includes(filter)).sort();
  const server = await serve();
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await launch();
  let total = 0, failed = 0;
  for (const file of files) {
    const test = require(path.join(__dirname, file));
    const results = [];
    const t = await makeContext(browser, base, (name, ok, detail) => results.push({ name, ok, detail }));
    try { await test.run(t); }
    catch (e) { results.push({ name: 'test threw', ok: false, detail: String(e && e.stack || e) }); }
    results.push({ name: 'no page errors', ok: t.errors.length === 0, detail: t.errors.join(' | ') });
    const bad = results.filter((r) => !r.ok);
    total += results.length; failed += bad.length;
    console.log((bad.length ? 'FAIL ' : 'ok   ') + file + '  (' + (results.length - bad.length) + '/' + results.length + ')');
    for (const r of bad) console.log('       x ' + r.name + (r.detail ? '  -> ' + r.detail : ''));
    await t.page.close();
  }
  await browser.close();
  server.close();
  console.log('\n' + (total - failed) + '/' + total + ' checks passed');
  process.exit(failed ? 1 : 0);
})();
