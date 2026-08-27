import { expect, test, type Page } from '@playwright/test';

test.setTimeout(180_000);

const routes = [
  '/dashboard',
  '/dashboard/journal',
  '/dashboard/customers',
  '/dashboard/suppliers',
  '/dashboard/contracts',
  '/dashboard/parties',
  '/dashboard/wagons',
  '/dashboard/inventory',
  '/dashboard/finance/ledger',
  '/dashboard/settings',
] as const;

async function setUi(page: Page, locale: 'fa' | 'en', colorMode: 'light' | 'emerald-dark') {
  await page.addInitScript(
    ({ locale, colorMode }) => {
      localStorage.setItem(
        'erp-ui-prefs',
        JSON.stringify({
          state: {
            locale,
            calendarType: locale === 'fa' ? 'jalali' : 'gregorian',
            colorMode,
          },
          version: 0,
        })
      );
    },
    { locale, colorMode }
  );
}

async function login(page: Page) {
  const response = await page.context().request.post('/api/auth/login', {
    data: {
      email: 'turkman',
      username: 'turkman',
      password: 'aria1234',
    },
  });
  expect(response.ok()).toBeTruthy();
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/dashboard/);
}

for (const locale of ['fa', 'en'] as const) {
  for (const colorMode of ['light', 'emerald-dark'] as const) {
    test.describe(`${locale}-${colorMode}`, () => {
      test.beforeEach(async ({ page }) => {
        await setUi(page, locale, colorMode);
        await login(page);
      });

      test(`core routes render`, async ({ page }, testInfo) => {
        for (const route of routes) {
          await page.goto(route);
          await expect(page.locator('main')).toBeVisible();
          await expect(page.locator('html')).toHaveAttribute('dir', locale === 'fa' ? 'rtl' : 'ltr');
          const sidebar = page.locator('aside.sidebar-shell').first();
          if (await sidebar.count()) {
            await expect(sidebar).toHaveCSS('background-image', 'none');
            await expect(sidebar).toHaveCSS('box-shadow', 'none');
          }
          await page.screenshot({
            path: testInfo.outputPath(
              `${locale}-${colorMode}-${route.replaceAll('/', '_') || 'root'}.png`
            ),
            fullPage: true,
          });
        }
      });
    });
  }
}
