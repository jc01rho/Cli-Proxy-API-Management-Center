/**
 * 模型列表状态管理（带缓存）
 */

import { create } from 'zustand';
import { modelsApi } from '@/services/api/models';
import { CACHE_EXPIRY_MS } from '@/utils/constants';
import type { ModelInfo } from '@/utils/models';

// Backend config/auth saves reload the runtime registry asynchronously via
// reloadConfigAfterManagementSaveAsync without returning a completion token on /v1/models.
// Keep this heuristic window slightly longer than typical local reload latency.
export const POST_MUTATION_RELOAD_GRACE_MS = 3500;

interface ModelsCache {
  data: ModelInfo[];
  timestamp: number;
  apiBase: string;
  apiKey: string;
}

type PublicApiKey = string | (() => Promise<string | undefined>);

interface ModelsState {
  models: ModelInfo[];
  loading: boolean;
  error: string | null;
  cache: ModelsCache | null;
  /** Timestamp until which the backend may still be asynchronously reloading after a config/auth mutation. */
  reloadPendingUntil: number;

  fetchModels: (apiBase: string, apiKey?: PublicApiKey, forceRefresh?: boolean) => Promise<ModelInfo[]>;
  clearCache: () => void;
  invalidateCache: () => void;
  invalidateAfterMutation: (graceMs?: number) => void;
  isCacheValid: (apiBase: string, apiKey?: string) => boolean;
}

let modelsRequestToken = 0;

export const useModelsStore = create<ModelsState>((set, get) => ({
  models: [],
  loading: false,
  error: null,
  cache: null,
  reloadPendingUntil: 0,

  fetchModels: async (apiBase, apiKey, forceRefresh = false) => {
    const requestId = (modelsRequestToken += 1);
    set({ loading: true, error: null });

    try {
      const key = typeof apiKey === 'function' ? await apiKey() : apiKey;
      if (requestId !== modelsRequestToken) {
        throw new DOMException('The model request was superseded.', 'AbortError');
      }
      const apiKeyScope = key?.trim() || '';
      const { cache, isCacheValid } = get();
      if (!forceRefresh && cache && isCacheValid(apiBase, apiKeyScope)) {
        set({ models: cache.data, loading: false, error: null });
        return cache.data;
      }

      const requestStartedAt = Date.now();
      const list = await modelsApi.fetchModels(apiBase, apiKeyScope || undefined);
      // 清空缓存或后续加载已接管状态时，旧请求仅向调用方返回，不再写入 store。
      if (requestId !== modelsRequestToken) return list;
      const now = Date.now();
      const { reloadPendingUntil } = get();
      const withinReloadWindow = requestStartedAt < reloadPendingUntil;

      set({
        models: list,
        loading: false,
        // Avoid pinning a pre-reload /v1/models snapshot for 30s right after a mutation.
        cache: withinReloadWindow
          ? null
          : { data: list, timestamp: now, apiBase, apiKey: apiKeyScope },
        reloadPendingUntil: withinReloadWindow ? reloadPendingUntil : 0,
      });

      return list;
    } catch (error: unknown) {
      if (requestId !== modelsRequestToken) throw error;
      const message =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Failed to fetch models';
      set({
        error: message,
        loading: false,
        models: [],
      });
      throw error;
    }
  },

  clearCache: () => {
    modelsRequestToken += 1;
    set({ cache: null, models: [], loading: false, error: null, reloadPendingUntil: 0 });
  },

  invalidateCache: () => {
    modelsRequestToken += 1;
    set({ cache: null, loading: false, error: null });
  },

  invalidateAfterMutation: (graceMs = POST_MUTATION_RELOAD_GRACE_MS) => {
    modelsRequestToken += 1;
    const normalizedGrace = Number.isFinite(graceMs) && graceMs > 0 ? graceMs : 0;
    set({
      cache: null,
      loading: false,
      error: null,
      reloadPendingUntil: normalizedGrace > 0 ? Date.now() + normalizedGrace : 0,
    });
  },

  isCacheValid: (apiBase, apiKey) => {
    const { cache, reloadPendingUntil } = get();
    if (!cache) return false;
    const now = Date.now();
    if (now < reloadPendingUntil) return false;
    if (cache.apiBase !== apiBase) return false;
    const apiKeyScope = apiKey?.trim() || '';
    if ((cache.apiKey || '') !== apiKeyScope) return false;
    return now - cache.timestamp < CACHE_EXPIRY_MS;
  },
}));
