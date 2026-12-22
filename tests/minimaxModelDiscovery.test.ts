import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createInstance } from 'i18next';
import { I18nextProvider } from 'react-i18next';
import en from '@/i18n/locales/en.json';
import { BaseProviderForm } from '@/features/providers/sheets/forms/BaseProviderForm';
import { buildMinimaxClientHeaders, buildMinimaxModelsEndpoint } from '../src/components/providers/utils';
import { PROVIDER_DESCRIPTORS } from '../src/features/providers/descriptors';
import {
  MODEL_DISCOVERY_BRANDS,
  useModelDiscovery,
} from '../src/features/providers/sheets/forms/useModelDiscovery';
import { apiCallApi } from '../src/services/api/apiCall';
import { modelsApi } from '../src/services/api/models';

function captureHook<T>(hook: () => T): T {
  let result: T;
  function Harness() {
    result = hook();
    return null;
  }
  renderToStaticMarkup(createElement(Harness));
  return result!;
}

let requestSpy: ReturnType<typeof spyOn<typeof apiCallApi, 'request'>> | undefined;
afterEach(() => requestSpy?.mockRestore());

const catalog = {
  data: [
    { id: 'MiniMax-M4', display_name: 'MiniMax-M4', type: 'model' },
    { id: 'MiniMax-M3.1-Flash', display_name: 'MiniMax M3.1 Flash', type: 'model' },
  ],
};

describe('MiniMax model discovery', () => {
  test('exposes the model list fetch and test controls', () => {
    expect(PROVIDER_DESCRIPTORS.minimax.supportsModels).toBe(true);
    expect(PROVIDER_DESCRIPTORS.minimax.supportsTestModel).toBe(true);
    expect(MODEL_DISCOVERY_BRANDS).toContain('minimax');
  });

  test('builds the Anthropic-compatible list URL under the messages base', () => {
    expect(buildMinimaxModelsEndpoint('')).toBe('https://api.minimax.io/anthropic/v1/models');
    expect(buildMinimaxModelsEndpoint('https://api.minimax.io/anthropic')).toBe(
      'https://api.minimax.io/anthropic/v1/models'
    );
    expect(buildMinimaxModelsEndpoint('https://api.minimaxi.com/anthropic/')).toBe(
      'https://api.minimaxi.com/anthropic/v1/models'
    );
  });

  test('renders the endpoint model fetch control in the MiniMax provider form', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'en', resources: { en: { translation: en } } });
    const html = renderToStaticMarkup(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(BaseProviderForm, {
          brand: 'minimax',
          resource: null,
          mode: 'create',
          mutating: false,
          formId: 'f',
          onNativeSubmit: async () => {},
        })
      )
    );
    expect(html).toContain(en.providersPage.discovery.openButton);
  });

  test('lists models through the discovery hook with MiniMax Code headers', async () => {
    requestSpy = spyOn(apiCallApi, 'request').mockResolvedValue({
      statusCode: 200,
      header: {},
      bodyText: '',
      body: catalog,
    });
    const hook = captureHook(() =>
      useModelDiscovery({
        brand: 'minimax',
        baseUrl: 'https://api.minimax.io/anthropic',
        apiKey: 'fixture-key',
        formHeaders: [],
      })
    );
    await hook.fetch();
    const request = requestSpy.mock.calls[0][0];
    expect(request.method).toBe('GET');
    expect(request.url).toBe('https://api.minimax.io/anthropic/v1/models');
    expect(request.header?.['x-api-key']).toBe('fixture-key');
    expect(request.header?.['User-Agent']).toBe('MiniMaxCode');
    expect(request.header?.['Anthropic-Version']).toBe('2023-06-01');
    expect(request.header?.['X-Mavis-Agent-Id']).toBe('main');
  });

  test('normalizes the Anthropic list response into model entries', async () => {
    requestSpy = spyOn(apiCallApi, 'request').mockResolvedValue({
      statusCode: 200,
      header: {},
      bodyText: '',
      body: catalog,
    });
    const models = await modelsApi.fetchMinimaxModelsViaApiCall(
      'https://api.minimax.io/anthropic',
      'fixture-key'
    );
    expect(models.map((model) => model.name)).toEqual(['MiniMax-M4', 'MiniMax-M3.1-Flash']);
    expect(models[1].displayName).toBe('MiniMax M3.1 Flash');
  });

  test('follows has_more with after_id until the catalog is complete', async () => {
    requestSpy = spyOn(apiCallApi, 'request')
      .mockResolvedValueOnce({
        statusCode: 200,
        header: {},
        bodyText: '',
        body: {
          data: [{ id: 'MiniMax-M4', display_name: 'MiniMax-M4', type: 'model' }],
          first_id: 'MiniMax-M4',
          has_more: true,
          last_id: 'MiniMax-M4',
        },
      })
      .mockResolvedValueOnce({
        statusCode: 200,
        header: {},
        bodyText: '',
        body: {
          data: [{ id: 'MiniMax-M3', display_name: 'MiniMax-M3', type: 'model' }],
          first_id: 'MiniMax-M3',
          has_more: false,
          last_id: 'MiniMax-M3',
        },
      });
    const models = await modelsApi.fetchMinimaxModelsViaApiCall(
      'https://api.minimax.io/anthropic',
      'fixture-key'
    );
    expect(models.map((model) => model.name)).toEqual(['MiniMax-M4', 'MiniMax-M3']);
    expect(requestSpy.mock.calls).toHaveLength(2);
    expect(requestSpy.mock.calls[0][0].url).toBe('https://api.minimax.io/anthropic/v1/models');
    expect(requestSpy.mock.calls[1][0].url).toBe(
      'https://api.minimax.io/anthropic/v1/models?after_id=MiniMax-M4'
    );
  });

  test('sends the runtime timezone offset in seconds east of UTC', () => {
    class KoreaDate extends Date {
      getTimezoneOffset() {
        return -540;
      }
    }
    expect(buildMinimaxClientHeaders(new KoreaDate())['X-Mavis-Timezone-Offset']).toBe('32400');
  });

  test('rejects an incomplete catalog when the next cursor is missing', async () => {
    requestSpy = spyOn(apiCallApi, 'request').mockResolvedValue({
      statusCode: 200,
      header: {},
      bodyText: '',
      body: { data: [{ id: 'first' }], has_more: true },
    });
    await expect(modelsApi.fetchMinimaxModelsViaApiCall('', 'fixture-key')).rejects.toThrow();
  });

  test('keeps custom headers and sends $TOKEN$ for an auth-index credential', async () => {
    requestSpy = spyOn(apiCallApi, 'request').mockResolvedValue({
      statusCode: 200,
      header: {},
      bodyText: '',
      body: { data: [] },
    });
    await modelsApi.fetchMinimaxModelsViaApiCall(
      'https://api.minimax.io/anthropic',
      undefined,
      { 'User-Agent': 'custom-agent' },
      ' minimax-auth '
    );
    const request = requestSpy.mock.calls[0][0];
    expect(request.authIndex).toBe('minimax-auth');
    expect(request.header?.['User-Agent']).toBe('custom-agent');
    expect(request.header?.['x-api-key']).toBe('$TOKEN$');
  });
});
