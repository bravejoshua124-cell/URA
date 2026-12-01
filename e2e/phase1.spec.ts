import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = '/tmp/ura_e2e_screenshots';

test.describe('Phase 1 Single-User Local Audit Workstation E2E', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test('executes full taxpayer -> case -> periods -> SHA-256 vault upload/duplicate/override -> snapshot workflow and persists across reload', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const failedApiRequests: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });
    page.on('response', (resp) => {
      if (resp.url().includes('/api/') && resp.status() >= 500) {
        failedApiRequests.push(`${resp.status()} ${resp.url()}`);
      }
    });

    const suffix = Date.now().toString().slice(-6);
    const tin = `1099${suffix}`;
    const caseRef = `URA-E2E-${suffix}`;
    const legalName = `Kampala Audit E2E Ltd ${suffix}`;

    // 1. Load Overview at 1440x900 Desktop Viewport
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Audit Workstation Overview' })).toBeVisible();
    // Single-user check: strictly zero login/signup buttons
    await expect(page.getByRole('button', { name: /login|sign in|register account/i })).toHaveCount(0);
    await expect(page.getByText('SINGLE_USER_LOCAL_ONLY')).toBeVisible();
    await expect(page.getByText('READY', { exact: true })).toBeVisible();

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-overview-1440.png'), fullPage: true });

    // 2. Register Taxpayer
    await page.getByRole('button', { name: 'Taxpayers' }).click();
    await expect(page.getByRole('heading', { name: 'Taxpayer Registry' })).toBeVisible();
    await page.getByRole('button', { name: 'Register Taxpayer' }).click();

    await page.locator('#tp-tin').fill(tin);
    await page.locator('#tp-legal-name').fill(legalName);
    await page.locator('#tp-station').fill('Kampala LTO');
    await page.getByRole('button', { name: 'Save Taxpayer' }).click();

    await expect(page.getByText(tin)).toBeVisible();
    await expect(page.getByText(legalName)).toBeVisible();

    // 3. Create Audit Case for the Taxpayer
    await page.locator('tr', { hasText: tin }).getByRole('button', { name: 'New Audit Case' }).click();
    await expect(page.getByRole('heading', { name: 'Open Audit Case' })).toBeVisible();

    await page.locator('#case-ref').fill(caseRef);
    await page.locator('#case-title').fill(`VAT & Financial Provenance Review ${suffix}`);
    await page.locator('#case-start').fill('2023-07-01');
    await page.locator('#case-end').fill('2024-06-30');
    await page.getByRole('button', { name: 'Create Audit Case' }).click();

    // Automatically opens Case Detail
    await expect(page.getByText(caseRef)).toBeVisible();
    await expect(page.getByText('Upload Source Document to Private SHA-256 Vault')).toBeVisible();

    // 4. Upload synthetic document + detect duplicate on re-upload
    const csvContent = `InvoiceNo,TaxableSalesUGX\nINV-${suffix},1180000.00\n`;
    const tmpUploadPath = path.join(SCREENSHOT_DIR, `vat_return_${suffix}.csv`);
    fs.writeFileSync(tmpUploadPath, csvContent, 'utf-8');

    await page.locator('#doc-upload-file').setInputFiles(tmpUploadPath);
    await page.locator('#doc-upload-cat').selectOption('WEBFORM_VAT');
    await page.locator('#doc-upload-note').fill('E2E synthetic VAT return');
    await page.getByRole('button', { name: 'Upload', exact: true }).click();

    await expect(page.getByText('Source document stored in private SHA-256 vault')).toBeVisible();
    await expect(page.getByText('SHA-256 VERIFIED')).toBeVisible();
    await expect(page.getByText('source.original_filename')).toBeVisible();

    // Re-upload identical file -> verify non-destructive duplicate detection
    await page.locator('#doc-upload-file').setInputFiles(tmpUploadPath);
    await page.getByRole('button', { name: 'Upload', exact: true }).click();
    await expect(page.getByText(/Duplicate file content detected/i)).toBeVisible();

    // 5. Record provenance field + append manual override (raw preserved)
    await page.getByPlaceholder('Field key (e.g. box_1_sales)').fill('box_1_taxable_sales');
    await page.getByPlaceholder('Exact raw value').fill('1180000.00');
    await page.getByPlaceholder('Sheet / Section').fill('VAT_Return');
    await page.getByPlaceholder('Cell / Row ref').fill('B2');
    await page.getByRole('button', { name: 'Record Field' }).click();

    await expect(page.getByText('box_1_taxable_sales')).toBeVisible();

    const fieldCard = page.getByTestId('extracted-field-box_1_taxable_sales');
    await fieldCard.getByRole('button', { name: 'Append Manual Override' }).click();
    await page.getByPlaceholder('New effective value (preserves raw)').fill('1000000.00');
    await page.getByPlaceholder('Audit justification reason').fill('Credit note CN-01 verified');
    await page.getByRole('button', { name: 'Save Override' }).click();

    await expect(page.getByText('USER OVERRIDE')).toBeVisible();
    await expect(page.getByText('1000000.00')).toBeVisible();

    // Verify controlled download preserves exact original bytes
    const downloadHref = await page.locator('a', { hasText: 'Download' }).first().getAttribute('href');
    expect(downloadHref).toBeTruthy();
    const dlResp = await request.get(`http://127.0.0.1:3000${downloadHref}`);
    expect(dlResp.status()).toBe(200);
    expect(await dlResp.text()).toBe(csvContent);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-case-detail-1440.png'), fullPage: true });

    // 6. Accounting Periods (UNKNOWN + MONTH)
    await page.getByRole('tab', { name: /Accounting Periods/i }).click();
    await page.locator('#period-granularity').selectOption('UNKNOWN');
    await expect(page.locator('#period-start')).toBeDisabled();
    await page.locator('#period-code').fill('UNKNOWN');
    await page.getByRole('button', { name: 'Add Accounting Period' }).click();
    await expect(page.getByText('NULL').first()).toBeVisible();

    await page.locator('#period-granularity').selectOption('MONTH');
    await page.locator('#period-code').fill('2024-03');
    await page.locator('#period-start').fill('2024-03-01');
    await page.locator('#period-end').fill('2024-03-31');
    await page.getByRole('button', { name: 'Add Accounting Period' }).click();
    await expect(page.getByText('2024-03-01')).toBeVisible();

    // 7. Statutory Rule Set & Snapshot Run
    await page.getByRole('tab', { name: /Rules & Snapshot Runs/i }).click();
    await page.getByPlaceholder('Version tag (e.g. UG-TEST-V1)').fill(`UG-E2E-${suffix}`);
    await page.getByPlaceholder('Description').fill('Unverified E2E fixture rule set');
    await page.getByPlaceholder('Initial rule code (optional)').fill('VAT_FIXTURE');
    await page.getByRole('button', { name: 'Create Rule Set' }).click();

    await expect(page.locator('select').filter({ hasText: `UG-E2E-${suffix}` })).toBeVisible();
    await page.getByRole('button', { name: /Freeze Rule Set & Record Snapshot/i }).click();
    await expect(page.getByText('MANIFEST VERIFIED')).toBeVisible();
    await expect(page.getByText('180,000.00')).toBeVisible();

    // 8. Reload page and verify PostgreSQL persistence
    await page.reload();
    await expect(page.getByText(caseRef)).toBeVisible();
    await page.locator('tr', { hasText: caseRef }).getByRole('button', { name: 'Open' }).click();
    await expect(page.getByText(`vat_return_${suffix}.csv`).first()).toBeVisible();

    // 9. Multi-viewport layout & overflow verification (1920, 768, 375)
    for (const vp of [
      { name: '1920', width: 1920, height: 1080 },
      { name: '768', width: 768, height: 1024 },
      { name: '375', width: 375, height: 812 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const overflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > window.innerWidth;
      });
      expect(overflow, `Horizontal overflow detected at viewport ${vp.width}px`).toBe(false);
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `03-responsive-${vp.name}.png`),
        fullPage: false,
      });
    }

    // Check mobile nav drawer works cleanly at 375px
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: /Workstation Diagnostics/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(failedApiRequests).toEqual([]);
  });
});
