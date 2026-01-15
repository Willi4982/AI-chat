import path from 'node:path';
import { readFileSync } from 'node:fs';
import * as XLSX from 'xlsx';
import { expect, test } from '@playwright/test';

const workbookPath = path.join(process.cwd(), 'data', 'example.xlsx');
const workbook = XLSX.read(readFileSync(workbookPath), { type: 'buffer' });
const defaultSheet = workbook.SheetNames[0] ?? 'Sheet1';
const createdSheetName = 'E2E_Created';
const deletedSheetName = 'E2E_Deleted';

test('create thread after first message', async ({ page }) => {
  await page.goto('/chat');
  const items = page.locator('[data-testid="thread-item"]');
  const count = await items.count();
  await page.click('[data-testid="new-chat"]');
  await expect(page.locator('[data-testid="thread-item"]')).toHaveCount(count);
  await page.fill('[data-testid="chat-input"]', 'hello');
  await page.click('[data-testid="chat-send"]');
  await expect(page.locator('[data-testid="thread-item"]')).toHaveCount(count + 1);
});

test('send message and persist after reload', async ({ page }) => {
  await page.goto('/chat');
  await page.fill('[data-testid="chat-input"]', 'hello world');
  await page.click('[data-testid="chat-send"]');
  await expect(page.locator('[data-testid="message"]')).toContainText('hello world');
  await expect(page).toHaveURL(/\/chat\//);
  await page.reload();
  await expect(page.locator('[data-testid="message"]')).toContainText('hello world');
});

test('delete thread removes it from list', async ({ page }) => {
  await page.goto('/chat');
  const items = page.locator('[data-testid="thread-item"]');
  const count = await items.count();
  await page.fill('[data-testid="chat-input"]', 'temp thread');
  await page.click('[data-testid="chat-send"]');
  await expect(items).toHaveCount(count + 1);

  page.once('dialog', (dialog) => dialog.accept());
  await items.first().locator('[data-testid="delete-thread"]').click();
  await expect(items).toHaveCount(count);
});

test('table preview, modal selection, insert mention', async ({ page }) => {
  await page.goto('/chat');
  await page.fill('[data-testid="chat-input"]', `Call getRange for @${defaultSheet}!A1:D4`);
  await page.click('[data-testid="chat-send"]');

  const preview = page.locator('[data-testid="table-preview"]');
  await expect(preview).toBeVisible();
  const title = await preview.locator('th').first().innerText();
  const sheetName = title.split('!')[0]?.trim();
  await preview.click();

  await expect(page.locator('[data-testid="table-modal"]')).toBeVisible();
  const cells = page.locator('[data-testid="table-cell"]');
  await cells.nth(0).dispatchEvent('mousedown');
  await cells.nth(5).dispatchEvent('mouseenter');
  await page.mouse.up();

  await page.click('[data-testid="insert-mention"]');
  await expect(page.locator('[data-testid="chat-input"]')).toHaveValue(
    new RegExp(`@${sheetName}!A1:B2`)
  );
});

test('create sheet with approval and write data', async ({ page }) => {
  await page.goto('/chat');
  await page.fill('[data-testid="chat-input"]', `Use createSheet with sheet "${createdSheetName}".`);
  await page.click('[data-testid="chat-send"]');

  await expect(page.locator('[data-testid="approval-card"]')).toBeVisible();
  await page.click('[data-testid="approve"]');

  await page.fill(
    '[data-testid="chat-input"]',
    `Use updateCell with sheet "${createdSheetName}", cell "A1", value "hello".`
  );
  await page.click('[data-testid="chat-send"]');

  await expect(page.locator('[data-testid="approval-card"]')).toBeVisible();
  await page.click('[data-testid="approve"]');

  await page.fill('[data-testid="chat-input"]', `Call getRange for @${createdSheetName}!A1:A1`);
  await page.click('[data-testid="chat-send"]');

  const preview = page.locator('[data-testid="table-preview"]');
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('hello');
});

test('delete sheet with approval', async ({ page }) => {
  await page.goto('/chat');
  await page.fill('[data-testid="chat-input"]', `Use createSheet with sheet "${deletedSheetName}".`);
  await page.click('[data-testid="chat-send"]');

  await expect(page.locator('[data-testid="approval-card"]')).toBeVisible();
  await page.click('[data-testid="approve"]');

  await page.fill('[data-testid="chat-input"]', `Use deleteSheet with sheet "${deletedSheetName}".`);
  await page.click('[data-testid="chat-send"]');

  await expect(page.locator('[data-testid="approval-card"]')).toBeVisible();
  await page.click('[data-testid="approve"]');

  await page.fill('[data-testid="chat-input"]', `Call getRange for @${deletedSheetName}!A1:A1`);
  await page.click('[data-testid="chat-send"]');

  const errorCard = page.locator('.tool-card', { hasText: 'Tool error: getRange' });
  await expect(errorCard).toBeVisible();
  await expect(errorCard).toContainText(`Sheet not found: ${deletedSheetName}`);
});

test('deny approval does not update cell', async ({ page }) => {
  await page.goto('/chat');
  const previews = page.locator('[data-testid="table-preview"]');
  const previewCount = await previews.count();

  await page.fill('[data-testid="chat-input"]', `Call getRange for @${defaultSheet}!B2:B2`);
  await page.click('[data-testid="chat-send"]');
  await expect(previews).toHaveCount(previewCount + 1);
  const beforePreview = previews.nth(previewCount);
  const beforeValue = (await beforePreview.locator('tbody td').first().innerText()).trim();

  await page.fill(
    '[data-testid="chat-input"]',
    `Use updateCell with sheet "${defaultSheet}", cell "B2", value "DENY_TEST".`
  );
  await page.click('[data-testid="chat-send"]');

  await expect(page.locator('[data-testid="approval-card"]')).toBeVisible();
  await page.click('[data-testid="deny"]');
  await expect(page.locator('.tool-card', { hasText: 'Approval denied for updateCell' })).toBeVisible();

  await page.fill('[data-testid="chat-input"]', `Call getRange for @${defaultSheet}!B2:B2`);
  await page.click('[data-testid="chat-send"]');
  await expect(previews).toHaveCount(previewCount + 2);
  const afterPreview = previews.nth(previewCount + 1);
  const afterValue = (await afterPreview.locator('tbody td').first().innerText()).trim();

  expect(afterValue).toBe(beforeValue);
});

test('approval flow updates xlsx', async ({ page }) => {
  await page.goto('/chat');
  await page.fill(
    '[data-testid="chat-input"]',
    `Use updateCell with sheet "${defaultSheet}", cell "B2", value "999".`
  );
  await page.click('[data-testid="chat-send"]');

  await expect(page.locator('[data-testid="approval-card"]')).toBeVisible();
  await page.click('[data-testid="approve"]');

  await page.fill('[data-testid="chat-input"]', `Call getRange for @${defaultSheet}!A1:D4`);
  await page.click('[data-testid="chat-send"]');

  const preview = page.locator('[data-testid="table-preview"]');
  await expect(preview).toBeVisible();
  await expect(preview).toContainText('999');
});
