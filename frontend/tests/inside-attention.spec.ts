import { expect, test } from '@playwright/test';

test('inside attention: Q/K/V from three matrices, scores, a score table per word, and the weighted sum', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tokenizer' }).click();
  const panel = page.getByTestId('ia-panel');
  await expect(panel).toContainText('Inside attention: from score tables to new meanings');
  await expect(page.getByTestId('ia-formula')).toContainText('find the relationships');
  await expect(page.getByTestId('ia-pipeline').locator('li')).toHaveCount(5);

  // B: the embedding of "mountain" × Wq; the first number is worked out.
  await expect(page.getByTestId('ia-work')).toContainText('= 0.41');
  await page.getByTestId('ia-mat-v').click();
  await expect(page.getByTestId('ia-out')).toContainText('Value');
  await page.getByTestId('ia-word-today').click();
  await expect(page.getByTestId('ia-work')).toContainText('−0.40×0.6');

  // C: softmax percentages, "today" wins for the Query of "mountain".
  await expect(page.getByTestId('ia-compare-result')).toContainText('“today” gets 44%');
  const shares = await page.getByTestId('ia-compare-bars').locator('b').allTextContents();
  const total = shares.reduce((sum, share) => sum + Number(share.replace('%', '')), 0);
  expect(total).toBeGreaterThanOrEqual(99);
  expect(total).toBeLessThanOrEqual(101);
  await page.getByTestId('ia-show-raw').click();
  await expect(page.getByTestId('ia-compare-result')).toContainText('square root');

  // D: each word has its own table; four rows computed at once.
  await expect(page.getByTestId('ia-table')).toContainText('mountain');
  await expect(page.getByTestId('ia-table').locator('.row.high').first()).toContainText('40%');
  await expect(page.getByTestId('ia-heat').locator('tbody tr')).toHaveCount(4);
  await page.getByTestId('ia-focus-trip').click();
  await expect(page.getByTestId('ia-table').locator('.row.high').first()).toContainText('62%');

  // E: the weighted sum follows the same focus word.
  await expect(page.getByTestId('ia-mix-result')).toContainText('Result for “trip”: a new meaning made mostly of “mountain” (62%)');
  await page.getByTestId('ia-mixfocus-weather').click();
  await expect(page.getByTestId('ia-newvec')).toContainText('[0.42, 0.31, 0.33, 0.06]');
  await expect(page.getByTestId('ia-mix-result')).toContainText('“mountain” (40%) and “today” (30%), a little “trip” (15%)');
  await expect(page.getByTestId('ia-final')).toContainText('the tables are not combined into one big table');

  // G: the whole flow for "mountain", computed end to end with the step B matrices.
  await expect(page.getByTestId('ia-stages').locator('li')).toHaveCount(5);
  await expect(page.getByTestId('ia-flowlab')).toContainText('Σ = 100%');
  await expect(page.getByTestId('ia-flow-out')).toContainText('[0.16, 0.34, 0.29, 0.28]');
  await expect(page.getByTestId('ia-flow-result')).toContainText('“mountain” gives 39% of its attention to “today”');
  await expect(page.getByTestId('ia-gallery').locator('img')).toHaveCount(6);

  // Every illustration loads.
  const figures = panel.locator('.ia-fig img');
  await expect(figures).toHaveCount(17);
  for (const img of await figures.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(700);
  }
});
