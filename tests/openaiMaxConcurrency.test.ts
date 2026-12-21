import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { openaiToResource } from '../src/features/providers/adapters';
import { BaseProviderForm, validate } from '../src/features/providers/sheets/forms/BaseProviderForm';
import { buildOpenAIConfig } from '../src/features/providers/useProviderWorkbench';
import type { ProviderEntryFormInput } from '../src/features/providers/types';
import { apiClient } from '../src/services/api/client';
import { providersApi } from '../src/services/api/providers';
import { normalizeOpenAIProvider } from '../src/services/api/transformers';
import { useConfigStore } from '../src/stores/useConfigStore';
import type { OpenAIProviderConfig } from '../src/types';
import '../src/i18n';
import { mockConditionalProviderWrites } from './helpers/conditionalProviderWrites';

mockConditionalProviderWrites();

const provider = {
  name: 'capped-fixture',
  'base-url': 'https://example.invalid/v1',
  keys: [{ 'api-key': 'fixture-key' }],
  models: [{ name: 'fixture-model' }],
};

const formInput: ProviderEntryFormInput = {
  apiKey: '',
  name: provider.name,
  baseUrl: provider['base-url'],
  proxyUrl: '',
  prefix: '',
  disabled: false,
  comment: '',
  models: [{ name: 'fixture-model', alias: '' }],
  headers: [],
  excludedModelsText: '',
  apiKeyEntries: [{ apiKey: '', existingApiKey: 'fixture-key', proxyUrl: '' }],
};

function renderForm(brand: 'openaiCompatibility' | 'codex', config: OpenAIProviderConfig | null) {
  return renderToStaticMarkup(
    createElement(BaseProviderForm, {
      brand,
      resource: config && brand === 'openaiCompatibility' ? openaiToResource(config, 0) : null,
      mode: config && brand === 'openaiCompatibility' ? 'edit' : 'create',
      mutating: false,
      formId: 'provider-form',
      onSubmit: async () => {},
    })
  );
}

function capInput(markup: string) {
  const input = markup.match(/<input\b[^>]*name="maxConcurrency"[^>]*>/)?.[0];
  if (!input) throw new Error('Provider max-concurrency input missing');
  return input;
}

describe('OpenAI provider max concurrency', () => {
  test.each([1, 4, 250])('reads max-concurrency %d from the backend', (value) => {
    expect(normalizeOpenAIProvider({ ...provider, 'max-concurrency': value })?.maxConcurrency).toBe(
      value
    );
  });

  test.each([0, -1, 1.5, '4', null, Number.NaN])('ignores max-concurrency %p', (value) => {
    expect(normalizeOpenAIProvider({ ...provider, 'max-concurrency': value })?.maxConcurrency)
      .toBeUndefined();
  });

  test('renders the saved cap in a labelled, bounded number input', () => {
    const config = normalizeOpenAIProvider({ ...provider, 'max-concurrency': 4 });
    const input = capInput(renderForm('openaiCompatibility', config));
    expect(input).toContain('type="number"');
    expect(input).toContain('min="0"');
    expect(input).toContain('step="1"');
    expect(input).toContain('value="4"');
    expect(input).toContain('aria-describedby=');
    expect(capInput(renderForm('openaiCompatibility', null))).toContain('value=""');
  });

  test('only OpenAI-compatible providers offer the field', () => {
    expect(renderForm('codex', null)).not.toContain('name="maxConcurrency"');
  });

  test('saves, changes and clears the cap without touching sibling settings', async () => {
    let stored: unknown = [{ ...provider, 'max-concurrency': 3, 'stream-only': true }];
    const writes: Record<string, unknown>[][] = [];
    const server = Bun.serve({
      port: 0,
      hostname: '127.0.0.1',
      async fetch(request) {
        const path = new URL(request.url).pathname;
        if (request.method === 'PUT' && path === '/v8/management/config/api-keys/openai-compatibility') {
          stored = await request.json();
          writes.push(stored as Record<string, unknown>[]);
          return Response.json({ status: 'ok' });
        }
        if (request.method === 'GET' && path === '/v8/management/config') {
          return Response.json({ 'api-keys': { 'openai-compatibility': stored } });
        }
        return new Response('Unexpected management request', { status: 404 });
      },
    });
    apiClient.setConfig({ apiBase: server.url.origin, managementKey: 'fixture-management-key' });
    useConfigStore.getState().clearCache();
    try {
      let existing = (await useConfigStore.getState().fetchConfig()).openaiCompatibility?.[0];
      expect(existing?.maxConcurrency).toBe(3);

      for (const [typed, written] of [
        [8, 8],
        [undefined, undefined],
        [0, undefined],
        [2, 2],
      ] as const) {
        const next = buildOpenAIConfig({ ...formInput, maxConcurrency: typed }, existing);
        await providersApi.updateOpenAIProvider(next.name, 0, next);
        const saved = writes.at(-1)?.[0];
        expect(saved?.['max-concurrency']).toBe(written);
        expect(saved).toMatchObject({ name: provider.name, 'stream-only': true });
        useConfigStore.getState().clearCache();
        existing = (await useConfigStore.getState().fetchConfig()).openaiCompatibility?.[0];
        expect(existing?.maxConcurrency).toBe(written);
      }
      expect(writes).toHaveLength(4);
    } finally {
      useConfigStore.getState().clearCache();
      apiClient.setConfig({ apiBase: '', managementKey: '' });
      await server.stop(true);
    }
  });

  describe('validation', () => {
    const t = ((key: string) => key) as never;
    const check = (maxConcurrency: number | undefined) =>
      validate(
        { ...formInput, maxConcurrency },
        formInput,
        'openaiCompatibility',
        'edit',
        'standard',
        t
      );

    test.each([undefined, 0, 1, 4])('accepts %p', (value) => {
      expect(check(value)).toBeNull();
    });

    test.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])('rejects %p', (value) => {
      expect(check(value)).toBe('providersPage.form.validation.maxConcurrencyInvalid');
    });
  });
});
