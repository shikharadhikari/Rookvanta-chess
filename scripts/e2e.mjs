// End-to-end check of the built site: `npm run build && node scripts/e2e.mjs` (needs Playwright).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const url = 'file://' + resolve('dist/index.html');
const shots = process.env.SHOTS ?? 'test-shots';
const browser = await chromium.launch();

for (const [label, viewport] of [['desktop', { width: 1200, height: 900 }], ['mobile', { width: 375, height: 740 }]]) {
  const page = await browser.newPage({ viewport, hasTouch: label === 'mobile' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  const go = async (hash) => { await page.goto(`${url}#${hash}`); await page.waitForSelector('main > *'); };
  const click = (sel) => page.locator(sel).first().click();
  const button = (name) => page.getByRole('button', { name }).first().click();
  const move = async (...list) => { for (const m of list) { await click(`[data-square="${m.slice(0, 2)}"]`); await click(`[data-square="${m.slice(2, 4)}"]`); } };
  const aria = (sq) => page.getAttribute(`[data-square="${sq}"]`, 'aria-label');
  const status = () => page.textContent('.status');
  const noSideScroll = async (where) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `sideways scroll on ${where}`);
  const shot = (n, fullPage = true) => page.screenshot({ path: `${shots}/${label}-${n}.png`, fullPage });

  // Sound: one noise burst for a move, two for a capture, none when switched off
  await go('play-mutation');
  const bursts = () => page.evaluate(() => window.bursts);
  await page.evaluate(() => {
    window.bursts = 0;
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.bursts++; return start.apply(this, a); };
  });
  await move('e2e4'); assert.equal(await bursts(), 1, 'move sound');
  await move('d7d5', 'e4d5'); assert.equal(await bursts(), 4, 'capture sound');
  await button('Sound: on'); await move('d8d5'); assert.equal(await bursts(), 4, 'muted');
  await button('Sound: off'); assert.equal(await bursts(), 5, 'unmuted');
  await button('Restart'); await button('Yes');

  // Dragging, arrows and marks
  await go('play-mutation');
  await page.locator('.board').scrollIntoViewIfNeeded();
  const centre = async (s) => { const b = await page.locator(`[data-square="${s}"]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const drag = async (from, to, button = 'left') => {
    await page.mouse.move(...(await centre(from))); await page.mouse.down({ button });
    await page.mouse.move(...(await centre(to)), { steps: 5 }); await page.mouse.up({ button });
  };
  await page.mouse.move(...(await centre('e2'))); await page.mouse.down();
  assert.equal(await page.locator('.held').count(), 1, 'piece is lifted on press');
  assert.equal(await page.locator('.square.target').count(), 2);
  await page.mouse.move(...(await centre('e5')), { steps: 5 }); await page.mouse.up();
  assert.match(await aria('e2'), /White pawn/, 'illegal drop snaps back'); assert.equal(await page.locator('.held').count(), 0);
  await click('[data-square="e2"]'); assert.equal(await page.locator('.square.selected').count(), 0, 'second click deselects');
  await drag('e2', 'e4'); assert.match(await aria('e4'), /White pawn/);
  await drag('e2', 'e5'); assert.match(await aria('e4'), /White pawn/);
  await drag('g8', 'f6', 'right'); await drag('b1', 'b5', 'right'); await drag('d4', 'd4', 'right');
  assert.equal(await page.locator('[data-arrow]').count(), 2); assert.equal(await page.locator('.square.marked').count(), 1);
  if (label === 'desktop') await shot('arrows', false);
  await drag('b1', 'b5', 'right'); assert.equal(await page.locator('[data-arrow]').count(), 1, 'same arrow again removes it');
  await click('[data-square="a4"]'); assert.equal(await page.locator('[data-arrow], .square.marked').count(), 0, 'left click clears');
  await drag('e7', 'e5'); assert.match(await aria('e5'), /Black pawn/);
  if (label === 'mobile') {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1] }] : [] });
    const [a, b] = [await centre('g1'), await centre('f3')];
    await touch('touchStart', a); await touch('touchMove', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); await touch('touchMove', b); await touch('touchEnd');
    await page.waitForFunction(() => document.querySelector('[data-square="f3"]').getAttribute('aria-label').includes('White knight'));
  }
  await button('Restart'); await button('Yes');

  // Captured pieces must sit inside their player's panel
  await go('play-mutation'); await move('e2e4', 'd7d5', 'e4d5');
  const [panel, icon] = [await page.locator('[data-player="w"]').boundingBox(), await page.locator('[data-player="w"] .piece-svg').boundingBox()];
  assert.ok(icon.y >= panel.y && icon.y + icon.height <= panel.y + panel.height + 1, 'captured piece is inside the panel');
  await button('Restart'); await button('Yes');

  // Navigation
  await go('home'); await noSideScroll('home'); await shot('home');
  await page.getByRole('link', { name: 'EXPLORE GAME MODES' }).click();
  assert.equal(await page.locator('.card').count(), 5);
  for (const [link, heading] of [['About', 'About the club'], ['Rules', 'Rules'], ['Game Modes', 'Game Modes']]) {
    await page.locator('.masthead nav').getByRole('link', { name: link }).click();
    await page.getByRole('heading', { level: 1, name: heading }).waitFor(); await noSideScroll(link);
  }
  await page.locator('footer').getByRole('link', { name: 'Credits' }).click();
  await page.getByRole('heading', { level: 1, name: 'Credits' }).waitFor();
  await go('modes'); await page.locator('.card').first().getByRole('button', { name: 'Rules' }).click();
  await page.locator('.card-rules').waitFor();
  for (let i = 0; i < 5; i++) { await go('modes'); await page.getByRole('link', { name: 'Play now' }).nth(i).click(); await page.waitForSelector('.board, .veil'); }

  // Mutation: capture, mutate, undo, restart, resign
  await go('play-mutation');
  await move('b1c3', 'd7d5', 'c3d5');
  assert.match(await aria('d5'), /White knight with pawn movement/);
  await button('Undo'); assert.match(await aria('d5'), /Black pawn$/); assert.match(await aria('c3'), /White knight$/);
  await move('c3d5', 'g8f6', 'd5f6', 'e7f6');
  assert.match(await aria('f6'), /Black pawn with knight movement/);
  await click('[data-square="f6"]'); await noSideScroll('mutation'); await shot('mutation');
  await button('Restart'); await button('Yes'); assert.match(await aria('b1'), /White knight$/);
  await move('f2f3', 'e7e5', 'g2g4', 'd8h4');
  await page.getByRole('dialog', { name: 'Game over' }).waitFor(); assert.match(await status(), /Checkmate/);
  await button('Review board'); await button('Undo'); assert.match(await status(), /Black to move/);
  await button('Resign'); await button('Yes'); assert.match(await status(), /Black resigned/);
  await page.getByRole('dialog').getByRole('button', { name: 'New game' }).click(); assert.match(await status(), /White to move/);
  // Promotion chooser
  await move('h2h4', 'g7g5', 'h4g5', 'h7h6', 'g5h6', 'f8g7', 'h6g7', 'a7a6', 'g7h8');
  await button('Promote to knight'); assert.match(await aria('h8'), /White knight with/);
  // The match survives a visit to the rules
  await page.locator('.masthead nav').getByRole('link', { name: 'Rules' }).click();
  await go('play-mutation');

  // Contract: secret selection, activation, bonus move
  await go('play-contract');
  await button(/I am White/); await click('[data-contract="queen"]'); await click('[data-contract="stand"]');
  await shot('contract-setup'); await button(/Seal 2 of 2/);
  assert.equal(await page.locator('[data-contract]').count(), 0);
  await button(/I am Black/); await click('[data-contract="knight"]'); await click('[data-contract="pawn"]'); await button(/Seal 2 of 2/);
  assert.equal(await page.locator('.chip.sealed').count(), 4);
  await button(/peek at my contracts/); assert.equal(await page.locator('.side-column .contract').count(), 2);
  await move('b1c3'); assert.equal(await page.locator('.side-column .contract').count(), 0);
  await move('b8c6', 'c3d5', 'c6d4', 'd5c7', 'd8c7', 'e2e3', 'd4c2', 'd1c2');
  assert.match(await page.textContent('.events'), /Queen's Gambit/);
  assert.match(await page.textContent('.events'), /Knight's Sacrifice/);
  assert.match(await status(), /White: defensive move/);
  assert.match(await page.textContent('.side-column .hand'), /Last Stand \(used\)/);
  await move('a2a3'); assert.match(await status(), /Black to move, with 1 more/);
  await move('c7c2'); assert.match(await page.textContent('.events'), /shield holds/);
  assert.match(await status(), /bonus move/); await move('a7a6'); assert.match(await status(), /White to move/);
  await noSideScroll('contract'); await shot('contract');

  // Architect: wall, tower, bridge, demolish, undo
  await go('play-architect');
  await button('Wall (1)'); await click('[data-edge="e3|e4"]');
  assert.match(await page.textContent('[data-player="w"]'), /Points: 4/);
  await button('Tower (2)'); await click('[data-square="d5"]');
  await button('Bridge (2)'); await click('[data-edge="e3|e4"]');
  assert.equal(await page.locator('.bridge').count(), 1);
  await button('Wall (1)'); await click('[data-edge="a4|a5"]');
  await button('Undo'); assert.equal(await page.locator('.wall').count(), 1);
  await move('d7d6'); await button('Wall (1)'); await click('[data-edge="c3|c4"]');
  await button('Wall (1)'); await click('[data-edge="h5|h6"]');
  await move('e2e3', 'h7h6'); await click('[data-square="d5"]');
  await noSideScroll('architect'); await shot('architect');
  await click('button.wall'); assert.match(await page.textContent('.side-column'), /(Wall|Bridge) between/);
  await button('Demolish (1)'); assert.ok((await page.locator('.edge-target, .square.buildable').count()) > 0);

  // Time debt: borrow, repay
  await go('play-timeDebt');
  await button(/Borrow a move/); await move('e2e4'); assert.match(await status(), /borrowed move/);
  await move('g1f3'); assert.match(await page.textContent('[data-player="w"]'), /Debt: 1/);
  await shot('debt-owing');
  await move('e7e5'); assert.match(await status(), /Black to move/);
  assert.match(await page.textContent('[data-player="w"]'), /Debt: 0/);
  await button('Undo'); assert.match(await page.textContent('[data-player="w"]'), /Debt: 1/);
  await move('e7e5'); await button(/Borrow a move/); await button(/Borrow a move/);
  await move('d7d6', 'b8c6', 'g8f6'); await noSideScroll('timeDebt'); await shot('debt');

  // Prophecy: private reveal, rounds
  await go('play-prophecy');
  assert.equal(await page.locator('.scroll').count(), 1);
  await button(/reveal my secret prophecy/); assert.equal(await page.locator('.scroll').count(), 2);
  await move('e2e4'); assert.equal(await page.locator('.scroll').count(), 1);
  await move('e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'd2d3', 'd7d6', 'b1c3', 'g8f6');
  assert.match(await page.textContent('.side-column'), /round 2/);
  await noSideScroll('prophecy'); await shot('prophecy');

  assert.deepEqual(errors, [], label);
  console.log(`${label}: all checks passed`);
  await page.close();
}
await browser.close();
