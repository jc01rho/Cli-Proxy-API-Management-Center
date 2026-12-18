import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { APIKEY_FUN_CODEX_BASE_URL } from '@/features/providers/sponsor';
import { isSponsorPartialMutationError } from '@/features/providers/sponsorMutationRecovery';
import {
  buildProviderGroups,
  useProviderWorkbench,
} from '@/features/providers/useProviderWorkbench';
import type { ProviderEntryFormInput } from '@/features/providers/types';
import { useVertexImport } from '@/features/oauth/hooks/useVertexImport';
import { apiClient, configApi, providersApi } from '@/services/api';
import { vertexApi } from '@/services/api/vertex';
import { normalizeConfigResponse } from '@/services/api/transformers';
import { useAuthStore, useConfigStore, useModelsStore, useNotificationStore } from '@/stores';
import type { ProviderSource } from '@/types';

const initialAuth = useAuthStore.getState();
const initialConfig = useConfigStore.getState();
const initialNotifications = useNotificationStore.getState();

afterEach(() => {
  mockRestoreAll();
  useAuthStore.setState(initialAuth);
  useConfigStore.setState(initialConfig);
  useNotificationStore.setState(initialNotifications);
  useModelsStore.getState().clearCache();
});

const activeSpies: Array<{ mockRestore: () => void }> = [];
const track = <T extends { mockRestore: () => void }>(spy: T): T => {
  activeSpies.push(spy);
  return spy;
};
const mockRestoreAll = () => {
  activeSpies.splice(0).forEach((spy) => spy.mockRestore());
};

function seedModelsCache() {
  useModelsStore.setState({
    models: [{ name: 'cached-model' }],
    cache: {
      data: [{ name: 'cached-model' }],
      timestamp: Date.now(),
      apiBase: 'https://test.invalid',
      apiKey: '',
    },
    loading: false,
    error: null,
    reloadPendingUntil: 0,
  });
}

function expectModelsInvalidated() {
  expect(useModelsStore.getState().cache).toBeNull();
  expect(useModelsStore.getState().reloadPendingUntil).toBeGreaterThan(0);
}

function expectModelsCacheUntouched() {
  expect(useModelsStore.getState().cache).not.toBeNull();
  expect(useModelsStore.getState().reloadPendingUntil).toBe(0);
}

const sampleForm: ProviderEntryFormInput = {
  apiKey: 'sk-fixture',
  name: 'firebat-morse',
  baseUrl: 'https://morse.invalid/v1',
  proxyUrl: '',
  prefix: '',
  disabled: false,
  comment: '',
  models: [{ name: 'glm-5.3-flash' }],
  headers: [],
  excludedModelsText: '',
  apiKeyEntries: [{ apiKey: 'sk-fixture', proxyUrl: '' }],
};

function setupWorkbench() {
  const config = normalizeConfigResponse({
    'api-keys': {
      codex: [
        {
          name: 'codex-group',
          keys: [{ 'api-key': 'sk-codex-fixture' }],
        },
      ],
      'openai-compatibility': [
        {
          name: 'firebat-morse',
          'base-url': 'https://morse.invalid/v1',
          keys: [{ 'api-key': 'sk-fixture' }],
          models: [{ name: 'existing-model' }],
        },
      ],
    },
  });
  useAuthStore.setState({ connectionStatus: 'connected' });
  useConfigStore.setState({ config });
  track(spyOn(configApi, 'getConfig').mockResolvedValue(config));
  track(spyOn(providersApi, 'getCommandCodeConfigs').mockResolvedValue([]));
  track(spyOn(providersApi, 'getMistralConfigs').mockResolvedValue([]));
  track(spyOn(providersApi, 'getOpenCodeConfigs').mockResolvedValue([]));

  let workbench!: ReturnType<typeof useProviderWorkbench>;
  function Harness() {
    workbench = useProviderWorkbench();
    return null;
  }
  renderToStaticMarkup(createElement(Harness));
  return { workbench, groups: buildProviderGroups(config) };
}

describe('provider workbench model cache invalidation', () => {
  const emptyWriteResult = { groups: [], groupIndex: 0, group: {} };

  test('invalidates models cache after OpenAI provider create, update, toggle, and delete', async () => {
    const { workbench, groups } = setupWorkbench();
    const openaiResource = groups.find((g) => g.id === 'openaiCompatibility')!.resources[0];

    track(spyOn(providersApi, 'createOpenAIProvider').mockResolvedValue(emptyWriteResult));
    track(spyOn(providersApi, 'updateOpenAIProvider').mockResolvedValue(emptyWriteResult));
    track(spyOn(providersApi, 'updateOpenAIProviderDisabled').mockResolvedValue(emptyWriteResult));
    track(spyOn(providersApi, 'deleteOpenAIProvider').mockResolvedValue(emptyWriteResult));

    seedModelsCache();
    await workbench.createProvider('openaiCompatibility', sampleForm);
    expectModelsInvalidated();

    seedModelsCache();
    await workbench.updateProvider(openaiResource, sampleForm);
    expectModelsInvalidated();

    seedModelsCache();
    await workbench.toggleDisabled(openaiResource, true);
    expectModelsInvalidated();

    seedModelsCache();
    await workbench.deleteProvider(openaiResource);
    expectModelsInvalidated();
  });

  test('invalidates models cache after native connection save, toggle, and delete', async () => {
    const { workbench, groups } = setupWorkbench();
    const codexGroup = groups.find((g) => g.id === 'codex')!;
    const section = codexGroup.nativeSections![0];
    const source: ProviderSource = section.source;

    track(spyOn(providersApi, 'saveNativeConnection').mockResolvedValue(emptyWriteResult));
    track(spyOn(providersApi, 'setNativeGroupDisabled').mockResolvedValue(emptyWriteResult));
    track(spyOn(providersApi, 'deleteNativeGroup').mockResolvedValue(emptyWriteResult));

    seedModelsCache();
    await workbench.saveNativeConnection('codex', section, {
      group: { name: 'codex-group' },
      keys: [],
    });
    expectModelsInvalidated();

    seedModelsCache();
    await workbench.setConnectionDisabled('codex', section, true);
    expectModelsInvalidated();

    seedModelsCache();
    await workbench.deleteNativeConnection('codex', source);
    expectModelsInvalidated();
  });

  test('invalidates models cache during partial sponsor recovery', async () => {
    const { workbench } = setupWorkbench();
    track(spyOn(providersApi, 'createCodexConfig').mockResolvedValue(emptyWriteResult));
    track(
      spyOn(providersApi, 'createClaudeConfig').mockRejectedValue(new Error('Claude write failed'))
    );

    seedModelsCache();
    let caught: unknown;
    try {
      await workbench.createProvider('apikeyFun', {
        ...sampleForm,
        sponsorKeyEntries: [
          { ...sampleForm, protocol: 'codex', baseUrl: APIKEY_FUN_CODEX_BASE_URL },
          { ...sampleForm, protocol: 'claude', baseUrl: 'https://api.apikey.fun/v1' },
        ],
      });
    } catch (error) {
      caught = error;
    }

    expect(isSponsorPartialMutationError(caught)).toBe(true);
    expectModelsInvalidated();
  });

  test('does not invalidate models cache when the connection changes before write settles', async () => {
    let revision = 1;
    track(spyOn(apiClient, 'getConnectionRevision').mockImplementation(() => revision));
    const { workbench } = setupWorkbench();
    const pending = Promise.withResolvers<typeof emptyWriteResult>();
    track(spyOn(providersApi, 'createOpenAIProvider').mockReturnValue(pending.promise));

    const write = workbench.createProvider('openaiCompatibility', sampleForm);
    revision = 2;
    seedModelsCache();
    pending.resolve(emptyWriteResult);

    await expect(write).rejects.toMatchObject({ name: 'AbortError' });
    expectModelsCacheUntouched();
  });
});

describe('vertex credential import model cache invalidation', () => {
  test.each([false, true])(
    'invalidates models cache on import only when connection stays current (stale=%s)',
    async (stale) => {
      let revision = 1;
      track(spyOn(apiClient, 'getConnectionRevision').mockImplementation(() => revision));
      const pending = Promise.withResolvers<Awaited<ReturnType<typeof vertexApi.importCredential>>>();
      track(spyOn(vertexApi, 'importCredential').mockReturnValue(pending.promise));

      let hook!: ReturnType<typeof useVertexImport>;
      let step = 0;
      function Harness() {
        hook = useVertexImport({ isFocused: () => true, onCredentialAdded: () => {} });
        if (step++ === 0) {
          hook.pickFile(new File(['{}'], 'vertex.json'));
        }
        return null;
      }
      renderToStaticMarkup(createElement(Harness));

      const importRun = hook.importCredential();
      if (stale) revision = 2;
      seedModelsCache();
      pending.resolve({ status: 'ok', project_id: 'proj', email: 'v@example.test' });
      await importRun;

      if (stale) {
        expectModelsCacheUntouched();
      } else {
        expectModelsInvalidated();
      }
    }
  );
});