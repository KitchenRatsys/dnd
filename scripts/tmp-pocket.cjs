const { _android } = require('playwright-core');
const { execSync } = require('child_process');
const fs = require('fs');
const sh = (c) => execSync(c, { encoding: 'utf8' });
const ID = 'com.example.pocketsheet';
fs.mkdirSync('/tmp/shots', { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => fs.writeFileSync(`/tmp/shots/${n}.png`, execSync('adb exec-out screencap -p', { maxBuffer: 5e7 }));
const PHASE = process.argv[2];
(async () => {
  const [d] = await _android.devices();
  if (PHASE === '1') console.log(sh('adb install /tmp/pocket.apk'));
  const open = async () => { sh(`adb shell monkey -p ${ID} -c android.intent.category.LAUNCHER 1`); const w = await d.webView({ pkg: ID }, { timeout: 60000 }); const p = await w.page(); p.on('pageerror', (e) => console.log('PAGEERROR', e.message)); await p.waitForTimeout(3000); return p; };
  let p = await open();
  if (PHASE === '1') {
  await p.getByRole('button', { name: 'New character' }).click();
  await p.getByRole('button', { name: 'Export' }).click();
  await wait(5000); shot('p1-share');
  const top = sh('adb shell dumpsys activity activities').split('\n').filter((l) => /ResumedActivity/i.test(l)).join('\n');
  console.log(top);
  if (!/Chooser|Resolver|intentresolver/i.test(top)) throw new Error('share sheet did not open');
  sh('adb shell input keyevent BACK'); await wait(1500);
  await p.getByRole('button', { name: 'Back' }).click();
  sh('adb shell svc wifi disable'); sh('adb shell svc data disable'); sh(`adb shell am force-stop ${ID}`);
  console.log('PHASE1 OK'); process.exit(0);
  }
  shot('p2-reopened');
  const t = await p.locator('main').innerText(); console.log(t);
  if (!/Fighter 1/.test(t)) throw new Error('character lost');
  await p.getByRole('button', { name: 'Lookup' }).click(); await p.waitForTimeout(1500);
  const l = await p.locator('main').innerText(); console.log(l);
  if (!/3 spells/.test(l)) throw new Error('no spells offline');
  console.log('POCKET OK'); process.exit(0);
})().catch((e) => { console.log(e); try { shot('p-error'); } catch {} process.exit(1); });
