import { expect, test } from 'bun:test';

// Opt-in with a local Vite/preview server and Playwright installation. No live credentials are used.
const origin = process.env.SYSTEM_TEST_ORIGIN;
const playwright = process.env.SYSTEM_TEST_PLAYWRIGHT;

test.skipIf(!origin || !playwright)(
  'provider save invalidates model cache and revalidates past backend async reload race',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      page.setDefaultTimeout(10_000);

      let saved = false;
      let modelFetchesAfterSave = 0;
      let providersDoc: Array<Record<string, unknown>> = [
        {
          name: 'firebat-morse',
          'base-url': 'https://morse.invalid/v1',
          keys: [{ 'api-key': 'sk-fixture' }],
          models: [{ name: 'existing-model' }],
        },
      ];

      await page.route(
        '**/v8/management/**',
        async (route: {
          request(): { url(): string; method(): string; postDataJSON(): unknown };
          fulfill(response: { json?: unknown; headers?: Record<string, string>; body?: string }): Promise<void>;
        }) => {
          const req = route.request();
          const url = new URL(req.url());
          const path = url.pathname.replace('/v8/management', '');

          if (path === '/config' && req.method() === 'GET') {
            return route.fulfill({
              headers: { etag: '"v1"' },
              json: {
                access: { 'api-keys': ['sk-client-fixture'] },
                'api-keys': {
                  'openai-compatibility': providersDoc,
                },
              },
            });
          }
          if (path === '/config/api-keys/openai-compatibility' && req.method() === 'GET') {
            return route.fulfill({
              headers: { etag: '"p1"' },
              json: { 'api-keys': { 'openai-compatibility': providersDoc } },
            });
          }
          if (path === '/config/api-keys/openai-compatibility' && req.method() === 'PUT') {
            providersDoc = req.postDataJSON() as Array<Record<string, unknown>>;
            saved = true;
            return route.fulfill({ json: {} });
          }
          return route.fulfill({ json: {} });
        }
      );

      await page.route(
        '**/v1/models',
        (route: { fulfill(response: { json: unknown }): Promise<void> }) => {
          if (!saved) {
            return route.fulfill({ json: { data: [{ id: 'existing-model' }] } });
          }
          modelFetchesAfterSave += 1;
          if (modelFetchesAfterSave === 1) {
            return route.fulfill({ json: { data: [{ id: 'existing-model' }] } });
          }
          return route.fulfill({
            json: {
              data: [{ id: 'existing-model' }, { id: 'glm-5.3-flash', owned_by: 'firebat-morse' }],
            },
          });
        }
      );

      const initialModelsReady = page.waitForResponse(
        (response) => response.url().endsWith('/v1/models') && response.ok()
      );
      await page.goto(`${origin}/#/dashboard`);
      await page.locator('input[type=password]').fill('fixture');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.waitForURL('**/#/dashboard');
      await initialModelsReady;

      await page.locator('a[href="#/ai-providers"]').click();
      await page.getByRole('button', { name: 'firebat-morse' }).waitFor();
      await page.getByRole('button', { name: /Edit/i }).first().click();

      const sheet = page.getByRole('dialog');
      const addModelButton = sheet.getByRole('button', { name: /Add model/i });
      if ((await addModelButton.count()) === 0) {
        await sheet.getByText(/Custom models/i).click();
      }
      await addModelButton.click();
      const modelInputs = sheet.getByPlaceholder('Model name');
      await modelInputs.last().fill('glm-5.3-flash');
      await sheet.getByRole('button', { name: 'Save', exact: true }).click();
      await sheet.waitFor({ state: 'hidden' });

      await page.locator('a[href="#/system"]').click();
      await page.getByRole('button', { name: 'Copy existing-model' }).waitFor();
      await page.getByRole('button', { name: 'Copy glm-5.3-flash' }).waitFor({ timeout: 8_000 });
      expect(modelFetchesAfterSave).toBeGreaterThanOrEqual(2);
    } finally {
      await browser.close();
    }
  },
  30_000
);

test.skipIf(!origin || !playwright)(
  'header Refresh All on System page clears model cache and loads newly exposed models',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      page.setDefaultTimeout(10_000);

      let includeNewModel = false;
      await page.route(
        '**/v8/management/**',
        (route: { fulfill(response: { json: unknown }): Promise<void> }) =>
          route.fulfill({ json: {} })
      );
      await page.route(
        '**/v1/models',
        (route: { fulfill(response: { json: unknown }): Promise<void> }) =>
          route.fulfill({
            json: {
              data: includeNewModel
                ? [{ id: 'initial-model' }, { id: 'header-refreshed-model' }]
                : [{ id: 'initial-model' }],
            },
          })
      );

      await page.goto(`${origin}/#/system`);
      await page.locator('input[type=password]').fill('fixture');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.getByRole('button', { name: 'Copy initial-model' }).waitFor();

      includeNewModel = true;
      await page.getByTitle('Refresh All', { exact: true }).click();
      await page.getByRole('button', { name: 'Copy header-refreshed-model' }).waitFor();
    } finally {
      await browser.close();
    }
  },
  30_000
);

test.skipIf(!origin || !playwright)(
  'Config page save invalidates cached models when navigating back to System page',
  async () => {
    const { chromium } = await import(playwright!);
    const browser = await chromium.launch({ channel: 'chrome' });
    try {
      const page = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      page.setDefaultTimeout(10_000);

      let configSaved = false;
      const configYaml = 'server:\n  port: 8317\naccess:\n  api-keys:\n    - sk-client-fixture\n';
      await page.route(
        '**/v8/management/**',
        (route: {
          request(): { url(): string; method(): string };
          fulfill(response: {
            json?: unknown;
            body?: string;
            headers?: Record<string, string>;
          }): Promise<void>;
        }) => {
          const req = route.request();
          const path = new URL(req.url()).pathname.replace('/v8/management', '');
          if (path === '/config.yaml' && req.method() === 'GET') {
            return route.fulfill({
              headers: { 'content-type': 'application/yaml', etag: '"yaml-1"' },
              body: configYaml,
            });
          }
          if (path === '/config' && req.method() === 'PATCH') {
            configSaved = true;
            return route.fulfill({ json: {} });
          }
          if (path === '/config' && req.method() === 'GET') {
            return route.fulfill({
              headers: { etag: '"v1"' },
              json: { server: { port: 8317 }, access: { 'api-keys': ['sk-client-fixture'] } },
            });
          }
          return route.fulfill({ json: {} });
        }
      );
      await page.route(
        '**/v1/models',
        (route: { fulfill(response: { json: unknown }): Promise<void> }) =>
          route.fulfill({
            json: {
              data: configSaved
                ? [{ id: 'before-config-model' }, { id: 'after-config-model' }]
                : [{ id: 'before-config-model' }],
            },
          })
      );

      await page.goto(`${origin}/#/system`);
      await page.locator('input[type=password]').fill('fixture');
      await page.getByRole('button', { name: 'Login', exact: true }).click();
      await page.getByRole('button', { name: 'Copy before-config-model' }).waitFor();

      const yamlReady = page.waitForResponse('**/v8/management/config.yaml');
      await page.locator('a[href="#/config"]').click();
      await yamlReady;
      await page.getByRole('spinbutton').first().waitFor();
      await page.getByRole('spinbutton').first().fill('8318');
      await page.getByRole('button', { name: 'Save changes', exact: true }).click();
      const diffDialog = page.getByRole('dialog');
      await diffDialog.waitFor();
      await diffDialog.getByRole('button', { name: 'Confirm Save', exact: true }).click();
      await diffDialog.waitFor({ state: 'hidden' });

      await page.locator('a[href="#/system"]').click();
      await page.getByRole('button', { name: 'Copy after-config-model' }).waitFor();
    } finally {
      await browser.close();
    }
  },
  30_000
);