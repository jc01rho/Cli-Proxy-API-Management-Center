import { afterEach, expect, mock, spyOn, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { useInstalledPlugins } from '@/features/plugins/hooks/useInstalledPlugins';
import { useQuotaActions } from '@/features/quota/hooks/useQuotaActions';
import { QUOTA_ADAPTERS } from '@/features/quota/providers';
import { apiClient, pluginsApi } from '@/services/api';
import { useModelsStore, useNotificationStore, useQuotaStore } from '@/stores';
import { POST_MUTATION_RELOAD_GRACE_MS } from '@/stores/useModelsStore';
import type { PluginListEntry } from '@/types';

const initial = useNotificationStore.getState();
const initialQuota = useQuotaStore.getState();
const originalNow = Date.now;
const originalWindow = globalThis.window;
afterEach(() => {
  Date.now = originalNow;
  if (originalWindow === undefined) {
    Reflect.deleteProperty(globalThis, 'window');
  } else {
    Reflect.set(globalThis, 'window', originalWindow);
  }
  mock.restore();
  useNotificationStore.setState(initial);
  useQuotaStore.setState(initialQuota);
  useModelsStore.getState().clearCache();
});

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

function renderHook<T>(useHook: () => T): T {
  let result!: T;
  function Harness() {
    result = useHook();
    return null;
  }
  renderToStaticMarkup(createElement(Harness));
  return result;
}

const confirm = () => useNotificationStore.getState().confirmation.options!.onConfirm();

const samplePlugin = (overrides: Partial<PluginListEntry> = {}): PluginListEntry => ({
  id: 'test-plugin',
  path: '',
  configured: true,
  registered: true,
  enabled: true,
  effectiveEnabled: true,
  supportsOAuth: false,
  supportsQuota: false,
  logo: '',
  configFields: [],
  menus: [],
  metadata: null,
  ...overrides,
});

test.each([true, false])('plugin deletion with changed revision: %s', async (changed) => {
  const revision = spyOn(apiClient, 'getConnectionRevision').mockReturnValue(1);
  const pending = Promise.withResolvers<{ id: string; deleted: boolean; restartRequired: boolean }>();
  const remove = spyOn(pluginsApi, 'deletePlugin').mockReturnValue(pending.promise);
  spyOn(pluginsApi, 'list').mockResolvedValue({
    plugins: [],
    pluginsEnabled: true,
    pluginsDir: '',
  });
  const actions = renderHook(() => useInstalledPlugins({ connected: true, onMutated: mock() }));
  actions.deletePlugin(samplePlugin());
  const run = confirm();
  if (changed) revision.mockReturnValue(2);
  seedModelsCache();
  pending.resolve({ id: 'test-plugin', deleted: true, restartRequired: false });
  await run;
  expect(remove.mock.calls).toEqual([['test-plugin']]);
  if (changed) {
    expect(useModelsStore.getState().cache).not.toBeNull();
    expect(useModelsStore.getState().reloadPendingUntil).toBe(0);
  } else {
    expect(useModelsStore.getState().cache).toBeNull();
    expect(useModelsStore.getState().reloadPendingUntil).toBeGreaterThan(0);
  }
});

test('plugin deletion confirmation skips request when revision changed before confirm', async () => {
  const revision = spyOn(apiClient, 'getConnectionRevision').mockReturnValue(1);
  const remove = spyOn(pluginsApi, 'deletePlugin').mockRejectedValue(new Error('offline'));
  const actions = renderHook(() => useInstalledPlugins({ connected: true, onMutated: mock() }));
  actions.deletePlugin(samplePlugin());
  revision.mockReturnValue(2);
  await confirm();
  expect(remove).not.toHaveBeenCalled();
});

test.each([true, false])('plugin toggle invalidates cached models only when connection stays current (stale=%s)', async (stale) => {
  const revision = spyOn(apiClient, 'getConnectionRevision').mockReturnValue(1);
  const pending = Promise.withResolvers<unknown>();
  spyOn(pluginsApi, 'updateEnabled').mockReturnValue(pending.promise as Promise<never>);
  spyOn(pluginsApi, 'list').mockResolvedValue({
    plugins: [samplePlugin({ enabled: false, effectiveEnabled: false })],
    pluginsEnabled: true,
    pluginsDir: '',
  });
  const actions = renderHook(() => useInstalledPlugins({ connected: true, onMutated: mock() }));
  const run = actions.togglePlugin(samplePlugin(), false);
  if (stale) revision.mockReturnValue(2);
  seedModelsCache();
  pending.resolve({ ok: true });
  await run;
  if (stale) {
    expect(useModelsStore.getState().cache).not.toBeNull();
    expect(useModelsStore.getState().reloadPendingUntil).toBe(0);
  } else {
    expect(useModelsStore.getState().cache).toBeNull();
    expect(useModelsStore.getState().reloadPendingUntil).toBeGreaterThan(0);
  }
});


test('plugin toggle re-opens reload grace window after waitForPluginRuntimeState reaches ready beyond initial grace window', async () => {
  let now = 10_000;
  Date.now = () => now;
  const scheduled: Array<() => void> = [];
  Reflect.set(globalThis, 'window', {
    setTimeout: (fn: () => void) => {
      scheduled.push(fn);
      return scheduled.length;
    },
    clearTimeout: () => {},
    dispatchEvent: () => true,
  });

  spyOn(apiClient, 'getConnectionRevision').mockReturnValue(1);
  spyOn(pluginsApi, 'updateEnabled').mockResolvedValue({ status: 'ok' });
  spyOn(pluginsApi, 'list')
    .mockResolvedValueOnce({
      plugins: [samplePlugin({ enabled: true, registered: false, effectiveEnabled: false })],
      pluginsEnabled: true,
      pluginsDir: '',
    })
    .mockResolvedValueOnce({
      plugins: [samplePlugin({ enabled: true, registered: true, effectiveEnabled: true })],
      pluginsEnabled: true,
      pluginsDir: '',
    });

  const actions = renderHook(() => useInstalledPlugins({ connected: true, onMutated: mock() }));
  seedModelsCache();
  const toggleRun = actions.togglePlugin(samplePlugin({ enabled: false, registered: false, effectiveEnabled: false }), true);

  await Promise.resolve();
  await Promise.resolve();
  expect(useModelsStore.getState().reloadPendingUntil).toBe(10_000 + POST_MUTATION_RELOAD_GRACE_MS);
  expect(scheduled).toHaveLength(1);

  now = 15_000;
  scheduled.shift()!();
  await toggleRun;

  expect(useModelsStore.getState().cache).toBeNull();
  expect(useModelsStore.getState().reloadPendingUntil).toBe(15_000 + POST_MUTATION_RELOAD_GRACE_MS);
  expect(useNotificationStore.getState().notifications.at(-1)?.type).toBe('success');
});

test.each([true, false])('quota redemption with changed revision: %s', async (changed) => {
  const revision = spyOn(apiClient, 'getConnectionRevision').mockReturnValue(1);
  const resetQuota = mock(async () => {
    throw new Error('offline');
  });
  useQuotaStore.setState({
    codexQuota: {
      'test.json': {
        status: 'success',
        windows: [],
        rateLimitResetCreditsAvailableCount: 1,
        rateLimitResetCredits: [
          {
            id: 'test-credit',
            status: 'available',
            grantedAt: '',
            expiresAt: '2099-01-01T00:00:00Z',
          },
        ],
      },
    },
  });
  const actions = renderHook(() => useQuotaActions(false));
  actions.resetQuota({ name: 'test.json' }, { ...QUOTA_ADAPTERS.codex, resetQuota });
  if (changed) revision.mockReturnValue(2);
  await confirm();
  expect(resetQuota).toHaveBeenCalledTimes(changed ? 0 : 1);
  if (!changed)
    expect(resetQuota).toHaveBeenCalledWith(
      { name: 'test.json' },
      expect.any(Function),
      'test-credit'
    );
});
