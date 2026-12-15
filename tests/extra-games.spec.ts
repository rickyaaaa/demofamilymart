import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import path from 'node:path';
import type { BoardMove, PublicBoard } from '../src/lib/game-boards';
import type { PortalData } from '../src/lib/journey';
import type { Campaign } from '../src/lib/model';
import { tileNeighbors } from '../src/lib/game-boards';

const staffLogin = {
  email: 'admin@familymart.demo',
  password: 'FamilyMart-QA-Only-2026!',
  remember: false,
};
const demo = {
  scratch: { store: 'FM-DEMO-009', id: 'store-009', title: 'Gosok kartu hadiah' },
  memory: { store: 'FM-DEMO-010', id: 'store-010', title: 'Temukan kartu pasangan' },
  puzzle: { store: 'FM-DEMO-011', id: 'store-011', title: 'Susun gambar sponsor' },
};

async function state(request: APIRequestContext, store: string): Promise<PortalData> {
  const response = await request.get('/api/portal?store=' + store);
  expect(response.ok()).toBeTruthy();
  return response.json();
}

async function send(
  request: APIRequestContext,
  store: string,
  action: { step: string } & Record<string, unknown>,
) {
  return request.post('/api/journey', { data: { ...action, store } });
}

async function beginInBrowser(page: Page, game: keyof typeof demo, phone: string) {
  const { store, title } = demo[game];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/connect?store=' + store);
  await page.getByRole('button', { name: 'Hubungkan sekarang' }).click();
  await page.getByLabel('Nomor ponsel').fill(phone);
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  const continueButton = page.getByRole('button', { name: 'Lanjutkan', exact: true });
  await continueButton.click();
  await expect(page.getByRole('heading', { name: 'Konten sponsor' })).toBeVisible();
  await expect(continueButton).toBeEnabled({ timeout: 15000 });
  await continueButton.click();
  await page.getByRole('button', { name: /Gosok kartu|Cari pasangan|Susun puzzle/ }).click();
  await page.getByRole('button', { name: 'Mulai permainan' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

async function beginInApi(request: APIRequestContext, store: string, phone: string) {
  await state(request, store);
  for (const action of [
    { step: 'open' },
    { step: 'consent', phone, terms: true, privacy: true, marketing: false },
    { step: 'impression' },
  ])
    expect((await send(request, store, action)).ok()).toBeTruthy();
  await expect
    .poll(async () => (await send(request, store, { step: 'connect' })).status(), {
      timeout: 15000,
      intervals: [1000],
    })
    .toBe(200);
  expect((await send(request, store, { step: 'game' })).ok()).toBeTruthy();
}

async function screenshot(page: Page, name: string) {
  if (name.endsWith('-mobile')) {
    const original = page.viewportSize()!;
    await page.setViewportSize({ width: 320, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.setViewportSize(original);
  }
  if (process.env.PITCH_SCREENSHOT_DIR) {
    await page.screenshot({
      path: path.join(process.env.PITCH_SCREENSHOT_DIR, name + '.png'),
      animations: 'disabled',
    });
  }
}

async function redeem(page: Page, cashier: APIRequestContext, game: keyof typeof demo) {
  const { store, id } = demo[game];
  await expect(page.getByRole('heading', { name: 'Voucher kamu siap!' })).toBeVisible();
  const result = (await state(page.request, store)).voucher!;
  expect(result.status).toBe('Claimed');
  const duplicates = await Promise.all(
    Array.from({ length: 2 }, () => send(page.request, store, { step: 'claim' })),
  );
  for (const duplicate of duplicates) expect((await duplicate.json()).voucher.code).toBe(result.code);
  expect((await cashier.post('/api/login', { data: staffLogin })).ok()).toBeTruthy();
  const confirmations = await Promise.all(
    Array.from({ length: 2 }, () =>
      cashier.post('/api/cashier', {
        data: { code: result.code, store: id, confirm: true },
      }),
    ),
  );
  expect(confirmations.map((response) => response.status()).sort()).toEqual([200, 409]);
  await expect(page.getByText('Sudah ditukar', { exact: true })).toBeVisible({ timeout: 9000 });
  const analytics = await (await cashier.get('/api/analytics?live=true&store=' + id)).json();
  expect(analytics.overview.claimed).toBe(1);
  expect(analytics.overview.redeemed).toBe(1);
  for (const event of ['game_started', 'game_completed', 'voucher_claimed', 'voucher_redeemed'])
    expect(
      analytics.overview.feed.filter((entry: { type: string }) => entry.type === event),
    ).toHaveLength(1);
}

test('scratch gestures reveal one reward and refresh resumes the same voucher', async ({
  page,
  request,
}) => {
  await beginInBrowser(page, 'scratch', '82100900001');
  await screenshot(page, 'scratch-card-mobile');
  const panel = page.getByRole('img', { name: 'Panel gosok kartu hadiah' });
  await panel.scrollIntoViewIfNeeded();
  const area = (await panel.boundingBox())!;
  for (let row = 0; row < 7 && (await panel.isVisible()); row++) {
    const y = area.y + area.height * (0.12 + row * 0.12);
    await page.mouse.move(area.x + area.width * 0.06, y);
    await page.mouse.down();
    await page.mouse.move(area.x + area.width * 0.94, y, { steps: 20 });
    await page.mouse.up();
  }
  await expect(page.getByRole('heading', { name: 'Voucher kamu siap!' })).toBeVisible();
  const issued = (await state(page.request, demo.scratch.store)).voucher?.code;
  await page.reload();
  await expect(page.getByText(issued!, { exact: true })).toBeVisible();
  await redeem(page, request, 'scratch');
});

type MemoryView = Extract<PublicBoard, { kind: 'memory' }>;
type PuzzleView = Extract<PublicBoard, { kind: 'puzzle' }>;
const memory = async (request: APIRequestContext) =>
  (await state(request, demo.memory.store)).session!.board as MemoryView;
const puzzle = async (request: APIRequestContext) =>
  (await state(request, demo.puzzle.store)).session!.board as PuzzleView;

test('memory cards hide their faces, resume mid-turn and reward eight matched pairs', async ({
  browser,
  baseURL,
  request,
}) => {
  const phone = await browser.newContext({
    baseURL,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  try {
    const page = await phone.newPage();
    await beginInBrowser(page, 'memory', '82101000001');
    const hidden = await memory(page.request);
    expect(hidden.cards.map((card) => card.face)).toEqual(Array(16).fill(null));
    const known = new Map<number, number>();
    async function open(index: number) {
      const initial = await memory(page.request);
      const accepted = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/journey') &&
          response.request().postDataJSON()?.step === 'memory_flip',
      );
      await page.getByRole('button', { name: new RegExp('^Kartu ' + (index + 1) + ',') }).tap();
      const response = await accepted;
      expect(response.ok()).toBeTruthy();
      const after = (await response.json()).session.board as MemoryView;
      const face = after.cards[index].face;
      expect(face).not.toBeNull();
      expect(after.revision).toBe(initial.revision + 1);
      known.set(index, face!);
      if (after.awaitingClear) {
        await expect
          .poll(async () => (await memory(page.request)).awaitingClear, { timeout: 6000 })
          .toBe(false);
      }
    }
    await open(0);
    const before = await memory(page.request);
    await page.reload();
    await expect(page.getByRole('heading', { name: demo.memory.title })).toBeVisible();
    expect(await memory(page.request)).toEqual(before);
    await screenshot(page, 'memory-game-mobile');
    for (let index = 1; index < 16; index++) await open(index);
    const pairs = new Map<number, number[]>();
    for (const [index, face] of known) pairs.set(face, [...(pairs.get(face) ?? []), index]);
    for (const indices of pairs.values()) {
      if ((await memory(page.request)).cards[indices[0]].matched) continue;
      await open(indices[0]);
      await open(indices[1]);
    }
    const end = await memory(page.request);
    expect(end.cards.every((card) => card.matched)).toBeTruthy();
    await redeem(page, request, 'memory');
  } finally {
    await phone.close();
  }
});

function solvePuzzle(tiles: number[]) {
  const queue = [{ tiles, moves: [] as number[] }];
  const seen = new Set([tiles.join('')]);
  for (const entry of queue) {
    if (entry.tiles.join('') === '123456780') return entry.moves;
    const empty = entry.tiles.indexOf(0);
    for (const index of tileNeighbors(empty)) {
      const next = [...entry.tiles];
      [next[empty], next[index]] = [next[index], next[empty]];
      const key = next.join('');
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ tiles: next, moves: [...entry.moves, index] });
    }
  }
  throw new Error('Puzzle has no legal solution.');
}

test('puzzle rejects illegal moves and keeps its solvable board across refresh', async ({
  page,
  request,
}) => {
  await beginInBrowser(page, 'puzzle', '82101100001');
  await screenshot(page, 'slide-puzzle-mobile');
  const start = await puzzle(page.request);
  const empty = start.tiles.indexOf(0);
  const illegal = start.tiles.findIndex(
    (tile, index) => tile !== 0 && !tileNeighbors(empty).includes(index),
  );
  const action: BoardMove = { step: 'puzzle_move', index: illegal, revision: start.revision };
  expect((await send(page.request, demo.puzzle.store, action)).status()).toBe(409);
  expect(await puzzle(page.request)).toEqual(start);
  const solution = solvePuzzle(start.tiles);
  expect(solution.length).toBeGreaterThan(0);
  const arrow = { [-3]: 'ArrowUp', [-1]: 'ArrowLeft', [1]: 'ArrowRight', [3]: 'ArrowDown' }[
    solution[0] - empty
  ]!;
  const board = page.getByRole('group', { name: 'Papan puzzle 3 kali 3' });
  await board.focus();
  const concurrentReads = Promise.all(Array.from({ length: 8 }, () => puzzle(page.request)));
  await page.keyboard.press(arrow);
  await concurrentReads;
  await expect.poll(async () => (await puzzle(page.request)).moves).toBe(1);
  const moved = await puzzle(page.request);
  expect(
    (await send(page.request, demo.puzzle.store, { ...action, index: solution[0] })).ok(),
  ).toBeTruthy();
  expect(await puzzle(page.request)).toEqual(moved);
  await page.reload();
  await expect(board).toBeVisible();
  expect(await puzzle(page.request)).toEqual(moved);
  for (const index of solution.slice(1)) {
    const before = await puzzle(page.request);
    await page.getByRole('button', { name: 'Keping ' + before.tiles[index] + ', bisa digeser' }).click();
    await expect.poll(async () => (await puzzle(page.request)).moves).toBe(before.moves + 1);
  }
  await redeem(page, request, 'puzzle');
});

test('campaign limits reject an unfinished game and preserve stock exhaustion', async ({
  browser,
  baseURL,
  request,
}) => {
  expect((await request.post('/api/login', { data: staffLogin })).ok()).toBeTruthy();
  const { campaigns } = (await (await request.get('/api/workspace')).json()) as {
    campaigns: Campaign[];
  };
  const [scratch, slide] = ['scratch', 'puzzle'].map((game) =>
    campaigns.find((campaign) => campaign.game === game)!,
  );
  for (const campaign of [
    {
      ...scratch,
      id: '',
      name: 'QA Scratch – zero stock',
      stores: ['store-003'],
      quantity: 0,
      seconds: 5,
    },
    {
      ...slide,
      id: '',
      name: 'QA Puzzle – four moves',
      stores: ['store-004'],
      seconds: 5,
      boardSettings: { ...slide.boardSettings!, puzzleShuffleMoves: 4, puzzleMaxMoves: 4 },
    },
  ])
    expect((await request.post('/api/campaign', { data: campaign })).ok()).toBeTruthy();

  const first = await browser.newContext({ baseURL });
  const second = await browser.newContext({ baseURL });
  try {
    const scratchStore = 'FM-DEMO-003';
    const puzzleStore = 'FM-DEMO-004';
    await Promise.all([
      beginInApi(first.request, scratchStore, '82100300001'),
      beginInApi(second.request, puzzleStore, '82100400001'),
    ]);
    const page = await first.newPage();
    await page.goto('/connect?store=' + scratchStore);
    await page.getByRole('button', { name: 'Ungkap hadiah' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Stok voucher kampanye sudah habis.', { exact: true })).toBeVisible();
    const stock = await state(first.request, scratchStore);
    expect(stock.session?.result?.reason).toBe('stock');
    expect(stock.voucher).toBeNull();

    expect((await send(second.request, puzzleStore, { step: 'claim' })).status()).toBe(409);
    let board = (await state(second.request, puzzleStore)).session!.board as PuzzleView;
    const empty = board.tiles.indexOf(0);
    const adjacent = tileNeighbors(empty)[0];
    for (const index of [adjacent, empty, adjacent, empty]) {
      const response = await send(second.request, puzzleStore, {
        step: 'puzzle_move',
        index,
        revision: board.revision,
      });
      expect(response.ok()).toBeTruthy();
      board = (await response.json()).session.board;
    }
    expect(board.moves).toBe(4);
    const loss = await state(second.request, puzzleStore);
    expect(loss.session?.result?.reason).toBe('moves');
    expect(loss.voucher).toBeNull();
  } finally {
    await first.close();
    await second.close();
  }
});

test('game management previews are playable without creating customer activity', async ({ page }) => {
  expect((await page.request.post('/api/login', { data: staffLogin })).ok()).toBeTruthy();
  await page.goto('/dashboard/games');
  const analytics = async () =>
    (await (await page.request.get('/api/analytics?live=true')).json()).overview.version;
  const before = await analytics();
  for (const title of ['Scratch Card', 'Memory Game', 'Puzzle Game']) {
    const card = page
      .locator('article')
      .filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await expect(card.getByText('Playable', { exact: true })).toBeVisible();
    await card.getByRole('button', { name: 'Try preview' }).click();
    const preview = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: title + ' preview', exact: true }) });
    if (title === 'Scratch Card') await preview.getByRole('button', { name: 'Ungkap hadiah' }).click();
    if (title === 'Memory Game')
      await preview.getByRole('button', { name: 'Kartu 1, tertutup' }).click();
    if (title === 'Puzzle Game')
      await preview
        .getByRole('button', { name: /bisa digeser/ })
        .first()
        .click();
    await preview.getByRole('button', { name: 'Reset preview' }).click();
    await preview.getByRole('button', { name: 'Close', exact: true }).click();
  }
  expect(await analytics()).toBe(before);
  await screenshot(page, 'game-management-desktop');
});
