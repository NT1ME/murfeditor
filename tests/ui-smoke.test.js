// Walks every tab and presses a wide spread of keys; anything miswired throws a page error.
exports.run = async (t) => {
  const tabs = await t.eval(() => Array.from(document.querySelectorAll('.tab[data-tab]')).map((b) => b.dataset.tab));
  t.check('tabs found', tabs.length >= 6, tabs.join(','));
  await t.fakeOut();
  for (const tab of tabs) {
    await t.page.click('.tab[data-tab="' + tab + '"]');
    await t.sleep(60);
  }
  await t.page.click('.tab[data-tab="' + tabs[0] + '"]');
  const keys = ['g', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Space', 'Enter', '[', ']', 'Shift+ArrowRight', 'Meta+z', 'Meta+Shift+z',
    'q', 'w', 'e', 'r', 't', 'y', 'h', 'j', 'a', 's', 'd', 'f', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'Shift+?', 'Escape', '\\', 'p', 'Shift+f', 'o', 'Meta+c', 'Meta+v', 'Tab'];
  for (const k of keys) { try { await t.page.keyboard.press(k); } catch (e) { /* unknown key name in this browser */ } }
  // Click every button on every tab once (skip anything that opens a file picker).
  for (const tab of tabs) {
    await t.page.click('.tab[data-tab="' + tab + '"]');
    await t.eval(() => {
      document.querySelectorAll('button').forEach((b) => {
        if (b.closest('[hidden]') || /load|open|import|export|save|download|file/i.test(b.id + ' ' + b.textContent)) return;
        try { b.click(); } catch (e) { /* ignore */ }
      });
    });
    await t.sleep(80);
  }
  await t.eval(() => { clockStopDevice(); });
};
