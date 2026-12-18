import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import { modelsApi } from '../src/services/api/models';
import { POST_MUTATION_RELOAD_GRACE_MS, useModelsStore } from '../src/stores/useModelsStore';
import type { ModelInfo } from '../src/utils/models';

function deferred() {
  let resolve!: (models: ModelInfo[]) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<ModelInfo[]>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const originalFetch = modelsApi.fetchModels;
const originalNow = Date.now;
afterEach(() => {
  Date.now = originalNow;
  modelsApi.fetchModels = originalFetch;
  useModelsStore.getState().clearCache();
});

describe('models cache request isolation', () => {
  it('does not restore models or connection cache after clearing an in-flight request', async () => {
    const request = deferred();
    spyOn(modelsApi, 'fetchModels').mockReturnValue(request.promise);
    const pending = useModelsStore.getState().fetchModels('https://old.invalid');
    useModelsStore.getState().clearCache();
    expect(useModelsStore.getState().loading).toBe(false);
    request.resolve([{ name: 'old' }]);
    expect(await pending).toEqual([{ name: 'old' }]);
    expect(useModelsStore.getState()).toMatchObject({
      models: [],
      cache: null,
      loading: false,
      error: null,
    });
  });

  it('ignores stale failures without clearing a newer request loading state', async () => {
    const old = deferred();
    const current = deferred();
    spyOn(modelsApi, 'fetchModels')
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(current.promise);
    const pending = useModelsStore.getState().fetchModels('https://old.invalid');
    useModelsStore.getState().clearCache();
    const next = useModelsStore.getState().fetchModels('https://new.invalid');
    old.reject(new Error('old failure'));
    await expect(pending).rejects.toThrow('old failure');
    expect(useModelsStore.getState()).toMatchObject({ loading: true, error: null });
    current.resolve([{ name: 'new' }]);
    await next;
    expect(useModelsStore.getState().cache?.apiBase).toBe('https://new.invalid');
  });

  it('allows only the latest request to publish, even without an explicit clear', async () => {
    const old = deferred();
    const current = deferred();
    spyOn(modelsApi, 'fetchModels')
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(current.promise);
    const pending = useModelsStore.getState().fetchModels('https://old.invalid');
    const next = useModelsStore.getState().fetchModels('https://new.invalid');
    current.resolve([{ name: 'new' }]);
    await next;
    old.resolve([{ name: 'old' }]);
    await pending;
    expect(useModelsStore.getState().models).toEqual([{ name: 'new' }]);
  });

  it('a cache hit supersedes an in-flight refresh and resets loading', async () => {
    const request = deferred();
    spyOn(modelsApi, 'fetchModels')
      .mockResolvedValueOnce([{ name: 'cached' }])
      .mockReturnValueOnce(request.promise);
    await useModelsStore.getState().fetchModels('https://cache.invalid', ' test-key ');
    const pending = useModelsStore
      .getState()
      .fetchModels('https://cache.invalid', 'test-key', true);
    await useModelsStore.getState().fetchModels('https://cache.invalid', 'test-key');
    expect(useModelsStore.getState().loading).toBe(false);
    request.resolve([{ name: 'stale refresh' }]);
    await pending;
    expect(useModelsStore.getState().models).toEqual([{ name: 'cached' }]);
  });

  it('does not start a public request when key lookup outlives its session', async () => {
    let release!: (key: string) => void;
    const lookup = new Promise<string>((resolve) => {
      release = resolve;
    });
    const fetch = spyOn(modelsApi, 'fetchModels').mockResolvedValue([{ name: 'current' }]);
    const old = useModelsStore.getState().fetchModels('https://old.invalid', () => lookup);
    useModelsStore.getState().clearCache();
    await useModelsStore.getState().fetchModels('https://new.invalid', 'fixture');
    release('old-fixture');
    await expect(old).rejects.toHaveProperty('name', 'AbortError');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(useModelsStore.getState().cache?.apiBase).toBe('https://new.invalid');
  });

  it('does not probe anonymously or cache success when key lookup fails', async () => {
    const fetch = spyOn(modelsApi, 'fetchModels');
    const lookup = () => Promise.reject(new Error('access keys unavailable'));
    await expect(
      useModelsStore.getState().fetchModels('https://proxy.invalid', lookup)
    ).rejects.toThrow();
    expect(fetch).not.toHaveBeenCalled();
    expect(useModelsStore.getState()).toMatchObject({
      error: 'access keys unavailable',
      loading: false,
    });
  });

  it('reports active failures, then clears error and loading on invalidation', async () => {
    spyOn(modelsApi, 'fetchModels').mockRejectedValue(new Error('active failure'));
    await expect(useModelsStore.getState().fetchModels('https://test.invalid')).rejects.toThrow();
    expect(useModelsStore.getState().error).toBe('active failure');
    useModelsStore.getState().clearCache();
    expect(useModelsStore.getState()).toMatchObject({
      error: null,
      loading: false,
      reloadPendingUntil: 0,
    });
  });

  it('invalidates cached models on mutation and avoids caching pre-reload snapshots during the grace window', async () => {
    let now = 10_000;
    Date.now = () => now;
    const fetch = spyOn(modelsApi, 'fetchModels')
      .mockResolvedValueOnce([{ name: 'old-model' }])
      .mockResolvedValueOnce([{ name: 'pre-reload' }])
      .mockResolvedValueOnce([{ name: 'glm-5.3-flash' }]);

    await useModelsStore.getState().fetchModels('https://proxy.invalid', 'fixture-key');
    expect(useModelsStore.getState().isCacheValid('https://proxy.invalid', 'fixture-key')).toBe(
      true
    );

    useModelsStore.getState().invalidateAfterMutation();
    expect(useModelsStore.getState()).toMatchObject({
      models: [{ name: 'old-model' }],
      cache: null,
      loading: false,
      error: null,
      reloadPendingUntil: now + POST_MUTATION_RELOAD_GRACE_MS,
    });
    expect(useModelsStore.getState().isCacheValid('https://proxy.invalid', 'fixture-key')).toBe(
      false
    );

    now += 500;
    await useModelsStore.getState().fetchModels('https://proxy.invalid', 'fixture-key');
    expect(useModelsStore.getState().models).toEqual([{ name: 'pre-reload' }]);
    expect(useModelsStore.getState().cache).toBeNull();
    expect(useModelsStore.getState().reloadPendingUntil).toBe(
      10_000 + POST_MUTATION_RELOAD_GRACE_MS
    );

    now = 10_000 + POST_MUTATION_RELOAD_GRACE_MS;
    await useModelsStore.getState().fetchModels('https://proxy.invalid', 'fixture-key');
    expect(useModelsStore.getState().models).toEqual([{ name: 'glm-5.3-flash' }]);
    expect(useModelsStore.getState().reloadPendingUntil).toBe(0);
    expect(useModelsStore.getState().isCacheValid('https://proxy.invalid', 'fixture-key')).toBe(
      true
    );

    now += 1_000;
    await useModelsStore.getState().fetchModels('https://proxy.invalid', 'fixture-key');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('does not cache a response whose request started before the reload grace window ended', async () => {
    let now = 20_000;
    Date.now = () => now;
    const inFlight = deferred();
    spyOn(modelsApi, 'fetchModels')
      .mockReturnValueOnce(inFlight.promise)
      .mockResolvedValueOnce([{ name: 'fresh-after-reload' }]);

    useModelsStore.getState().invalidateAfterMutation(2_000);
    now = 21_000;
    const pending = useModelsStore.getState().fetchModels('https://proxy.invalid');
    now = 23_000;
    inFlight.resolve([{ name: 'stale-before-reload' }]);
    await pending;

    expect(useModelsStore.getState().models).toEqual([{ name: 'stale-before-reload' }]);
    expect(useModelsStore.getState().cache).toBeNull();

    await useModelsStore.getState().fetchModels('https://proxy.invalid');
    expect(useModelsStore.getState().models).toEqual([{ name: 'fresh-after-reload' }]);
    expect(useModelsStore.getState().cache).not.toBeNull();
  });

  it('clearCache resets any active post-mutation reload grace window', () => {
    const now = 30_000;
    Date.now = () => now;
    useModelsStore.getState().invalidateAfterMutation(3_000);
    expect(useModelsStore.getState().reloadPendingUntil).toBe(33_000);
    useModelsStore.getState().clearCache();
    expect(useModelsStore.getState().reloadPendingUntil).toBe(0);
  });

  it('invalidateCache clears cache and isolates in-flight requests while keeping models and reload grace window', async () => {
    const now = 40_000;
    Date.now = () => now;
    const inFlight = deferred();
    spyOn(modelsApi, 'fetchModels')
      .mockResolvedValueOnce([{ name: 'initial-model' }])
      .mockReturnValueOnce(inFlight.promise);

    await useModelsStore.getState().fetchModels('https://proxy.invalid');
    useModelsStore.getState().invalidateAfterMutation(3_000);
    const pending = useModelsStore.getState().fetchModels('https://proxy.invalid');
    useModelsStore.getState().invalidateCache();

    expect(useModelsStore.getState()).toMatchObject({
      models: [{ name: 'initial-model' }],
      cache: null,
      loading: false,
      error: null,
      reloadPendingUntil: 43_000,
    });

    inFlight.resolve([{ name: 'stale-response' }]);
    await pending;
    expect(useModelsStore.getState().models).toEqual([{ name: 'initial-model' }]);
    expect(useModelsStore.getState().cache).toBeNull();
    expect(useModelsStore.getState().reloadPendingUntil).toBe(43_000);
  });
});
