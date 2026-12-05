import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function openRag(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Fine-tuning lab' }).click();
  await page.locator('.ft-rail').getByRole('button', { name: /^Part 12:/ }).click();
  await page.locator('#ft-rag .ft-part-tabs').getByRole('tab', { name: /^Try/ }).click();
}

test('RAG logic: two limits, the context-window meter, long context, and every illustration loads', async ({ page }) => {
  await openRag(page);
  const why = page.getByTestId('rl-why');
  await expect(why).toContainText('Limited context window');
  await expect(why).toContainText('Frozen knowledge');
  await expect(page.getByTestId('rl-how').locator('li')).toHaveCount(5);
  await expect(page.getByTestId('rl-verdict')).toContainText('It does not fit');
  await page.getByTestId('rl-send-rag').click();
  await expect(page.getByTestId('rl-verdict')).toContainText('It fits: 1,500 tokens');
  await page.getByTestId('rl-send-all').click();
  await page.getByTestId('rl-window-size').selectOption('1000000');
  await expect(page.getByTestId('rl-verdict')).toContainText('It does not fit');
  await expect(page.getByTestId('rl-summary')).toContainText('Don’t give the model the whole document');
  await expect(page.getByTestId('rl-long-no')).toHaveCount(4);
  await expect(page.getByTestId('rl-long-partly')).toHaveCount(1);

  // All nine illustrations are served and decode.
  const figures = page.locator('.rl-fig img');
  await expect(figures).toHaveCount(9);
  for (const img of await figures.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(400);
  }
});

test('meaning vectors, the two tables, a chunk becoming one vector, and a chat session', async ({ page }) => {
  await openRag(page);
  // Search by meaning: the reset chunk wins with no shared words; the font chunk shares five and loses.
  await expect(page.getByTestId('rl-ranks').locator('button').first()).toContainText('Steps to reset your account login credentials');
  await page.getByTestId('rl-chunk-font').click();
  await expect(page.getByTestId('rl-meaning-note')).toContainText('shares five words');
  await expect(page.getByTestId('rl-chunk-font')).not.toHaveClass(/kept/);

  // Vocabulary and embedding table: "dog" keeps its ID and starting vector, but not its contextual vector.
  await expect(page.getByTestId('rl-token-1')).toContainText('6446');
  const before = await page.getByTestId('rl-context').locator('code').allTextContents();
  await page.getByTestId('rl-ex-sleeping').click();
  await page.getByTestId('rl-token-1').click();
  const after = await page.getByTestId('rl-context').locator('code').allTextContents();
  expect(after[0]).toBe(before[0]);
  expect(after[1]).not.toBe(before[1]);
  await expect(page.getByTestId('rl-dog-note')).toContainText('6446');

  // A 150-word chunk, step by step, ends as one stored record.
  await expect(page.getByTestId('rl-chunk-stage')).toContainText('151 words');
  for (let i = 0; i < 5; i++) await page.getByTestId('rl-cnext').click();
  await expect(page.getByTestId('rl-chunk-stage')).toContainText('"vector"');
  await expect(page.getByTestId('rl-levels')).toContainText('Token by token');

  // A session: continuing keeps the context; a new chat forgets it.
  await expect(page.getByTestId('rl-ctxcount')).toContainText('about 32 of 64');
  await page.getByTestId('rl-continue').click();
  await expect(page.getByTestId('rl-ctxcount')).toContainText('about 53 of 64');
  await expect(page.getByTestId('rl-stagetable').locator('.row.on')).toContainText('Continuing session');
  await page.getByTestId('rl-close').click();
  await expect(page.getByTestId('rl-chat')).toContainText('What does “it” refer to?');
  await expect(page.getByTestId('rl-stagetable').locator('.row.on')).toContainText('New session after closing');
});
