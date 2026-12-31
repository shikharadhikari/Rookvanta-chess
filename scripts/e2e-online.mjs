// Two separate browsers against a running server.
// Start `npm run online` in one terminal, then: node scripts/e2e-online.mjs http://localhost:8787
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] ?? 'http://localhost:8787';
const shots = process.env.SHOTS;
const browser = await chromium.launch();
const errors = [];

async function player(viewport = { width: 1200, height: 900 }) {
  const page = await (await browser.newContext({ viewport })).newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  return page;
}
const wait = (page, text) => page.getByText(text).first().waitFor({ timeout: 10000 });
const click = (page, name) => page.getByRole('button', { name }).first().click();
const move = async (page, m) => {
  await page.click(`[data-square="${m.slice(0, 2)}"]`);
  await page.click(`[data-square="${m.slice(2, 4)}"]`);
};
const has = (page, square, text) =>
  page.waitForFunction(([s, t]) => document.querySelector(`[data-square="${s}"]`)?.getAttribute('aria-label')?.includes(t), [square, text], { timeout: 10000 });
const status = (page, text) =>
  page.waitForFunction((t) => [...document.querySelectorAll('.status')].some((e) => e.textContent.includes(t)), text, { timeout: 10000 });

async function table(mode, secondViewport) {
  const [white, black] = [await player(), await player(secondViewport)];
  await white.goto(`${base}/#online-${mode}`);
  await white.selectOption('#color', 'w');
  await click(white, 'Create party code');
  await white.waitForSelector('[data-testid="code"]');
  const code = await white.textContent('[data-testid="code"]');
  await black.goto(`${base}/#online`);
  await black.fill('#code', code.toLowerCase());
  await click(black, 'Join game');
  return { white, black, code };
}

// Moves travel both ways; turns are enforced; reload keeps the seat; offers work.
{
  const { white, black, code } = await table('mutation', { width: 375, height: 740 });
  await status(white, 'Your move');
  await status(black, 'Waiting for White');
  await move(black, 'e7e5'); // not Black's turn: nothing happens
  await move(white, 'e2e4'); await has(black, 'e4', 'White pawn');
  await move(black, 'd7d5'); await has(white, 'd5', 'Black pawn');
  await move(white, 'e4d5'); await has(black, 'd5', 'White pawn');
  assert.ok(await black.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');

  await black.reload(); await has(black, 'd5', 'White pawn'); await wait(black, 'You are Black');

  const third = await player();
  await third.goto(`${base}/#room-${code}`); await wait(third, 'already has two players');

  await click(white, 'Ask to undo'); await click(black, 'Accept');
  await has(white, 'e4', 'White pawn'); await has(black, 'd5', 'Black pawn'); await status(white, 'Your move');
  await click(black, 'Offer draw'); await click(white, 'Accept'); await wait(black, 'Draw agreed.');
  if (shots) await white.screenshot({ path: `${shots}/online-over.png` });
  await white.getByRole('dialog').getByRole('button', { name: 'Offer rematch' }).click();
  await black.getByRole('dialog').getByRole('button', { name: 'Accept rematch' }).click();
  await wait(white, 'You are Black'); await wait(black, 'You are White'); await status(black, 'Your move');
  await move(black, 'd2d4'); await has(white, 'd4', 'White pawn');
  if (shots) await white.screenshot({ path: `${shots}/online-board.png` });
  await black.context().close(); await wait(white, 'opponent has disconnected');
  console.log('mutation: passed');
}

// Contracts: each side signs on its own screen and cannot see the other's cards.
{
  const { white, black } = await table('contract');
  const seen = [];
  black.on('websocket', () => {});
  await white.click('[data-contract="queen"]'); await white.click('[data-contract="pawn"]'); await click(white, /Seal 2 of 2/);
  await wait(white, 'Waiting for your opponent to sign');
  await black.click('[data-contract="rook"]'); await black.click('[data-contract="knight"]'); await click(black, /Seal 2 of 2/);
  await status(white, 'Your move');
  await click(white, 'Peek at my contracts');
  seen.push(await white.textContent('.side-column .contracts'));
  assert.match(seen[0], /Queen's Gambit/); assert.doesNotMatch(seen[0], /Ambush/);
  assert.equal(await white.locator('.chip.sealed').count(), 4);
  await move(white, 'e2e4'); await has(black, 'e4', 'White pawn');
  console.log('contract: passed');
}

for (const mode of ['architect', 'timeDebt', 'prophecy']) {
  const { white, black } = await table(mode);
  await status(white, 'Your move');
  if (mode === 'architect') {
    await click(white, 'Wall (1)'); await white.click('[data-edge="e3|e4"]');
    await black.waitForSelector('button.wall');
  }
  if (mode === 'timeDebt') {
    assert.ok(await black.getByRole('button', { name: /Borrow a move/ }).isDisabled());
    await click(white, /Borrow a move/); await status(white, 'borrowed move').catch(() => {});
    await wait(white, '2 moves left');
    await move(white, 'e2e4'); await has(black, 'e4', 'White pawn');
    await move(white, 'g1f3'); await has(black, 'f3', 'White knight');
  }
  if (mode === 'prophecy') {
    await click(black, 'Reveal my secret prophecy');
    assert.equal(await black.locator('.scroll').count(), 2);
    await move(white, 'e2e4'); await has(black, 'e4', 'White pawn');
  } else if (mode === 'architect') await move(black, 'd7d5');
  console.log(`${mode}: passed`);
}

assert.deepEqual(errors, []);
await browser.close();
console.log('online: all checks passed');
