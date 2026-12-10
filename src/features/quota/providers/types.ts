/**
 * 额度提供商数据层契约。
 *
 * data.ts 模块只做「取数 + 状态构造」：不 import React、不 import SCSS，
 * 因此可以被 bun:test 纯逻辑测试直接消费。渲染由同目录的 *QuotaBody 组件承担。
 */

import type { TFunction } from 'i18next';
import type {
  AntigravityQuotaState,
  AuthFileItem,
  ClaudeQuotaState,
  CodexQuotaState,
  CommandCodeQuotaState,
  DevinQuotaState,
  KiroQuotaState,
  KimiQuotaState,
  CopilotQuotaState,
  GoogleUltraQuotaState,
  MetaQuotaState,
  PluginQuotaState,
  XaiQuotaState,
  ZcodeQuotaState,
} from '@/types';

export type QuotaUpdater<T> = T | ((prev: T) => T);

export type QuotaProviderType =
  | 'antigravity'
  | 'claude'
  | 'codex'
  | 'copilot'
  | 'devin'
  | 'kiro'
  | 'kimi'
  | 'xai'
  | 'zcode'
  | 'commandcode'
  | 'meta'
  | 'google-ultra'
  | 'plugin';

/** useQuotaStore 的结构契约（storeSelector/storeSetter 依赖）。 */
export interface QuotaStore {
  antigravityQuota: Record<string, AntigravityQuotaState>;
  claudeQuota: Record<string, ClaudeQuotaState>;
  codexQuota: Record<string, CodexQuotaState>;
  devinQuota: Record<string, DevinQuotaState>;
  kiroQuota: Record<string, KiroQuotaState>;
  kimiQuota: Record<string, KimiQuotaState>;
  copilotQuota: Record<string, CopilotQuotaState>;
  googleUltraQuota: Record<string, GoogleUltraQuotaState>;
  metaQuota: Record<string, MetaQuotaState>;
  pluginQuota: Record<string, PluginQuotaState>;
  xaiQuota: Record<string, XaiQuotaState>;
  zcodeQuota: Record<string, ZcodeQuotaState>;
  commandcodeQuota: Record<string, CommandCodeQuotaState>;
  setAntigravityQuota: (updater: QuotaUpdater<Record<string, AntigravityQuotaState>>) => void;
  setClaudeQuota: (updater: QuotaUpdater<Record<string, ClaudeQuotaState>>) => void;
  setCodexQuota: (updater: QuotaUpdater<Record<string, CodexQuotaState>>) => void;
  setDevinQuota: (updater: QuotaUpdater<Record<string, DevinQuotaState>>) => void;
  setKiroQuota: (updater: QuotaUpdater<Record<string, KiroQuotaState>>) => void;
  setKimiQuota: (updater: QuotaUpdater<Record<string, KimiQuotaState>>) => void;
  setCopilotQuota: (updater: QuotaUpdater<Record<string, CopilotQuotaState>>) => void;
  setGoogleUltraQuota: (updater: QuotaUpdater<Record<string, GoogleUltraQuotaState>>) => void;
  setMetaQuota: (updater: QuotaUpdater<Record<string, MetaQuotaState>>) => void;
  setPluginQuota: (updater: QuotaUpdater<Record<string, PluginQuotaState>>) => void;
  setXaiQuota: (updater: QuotaUpdater<Record<string, XaiQuotaState>>) => void;
  setZcodeQuota: (updater: QuotaUpdater<Record<string, ZcodeQuotaState>>) => void;
  setCommandCodeQuota: (updater: QuotaUpdater<Record<string, CommandCodeQuotaState>>) => void;
  // Kept in sync with the real store: upstream's rework lets a refresh scope
  // invalidation to specific file names instead of always bumping the whole
  // session generation.
  clearQuotaCache: (names?: string[]) => void;
}

export interface QuotaProviderData<TState, TData> {
  type: QuotaProviderType;
  i18nPrefix: string;
  filterFn: (file: AuthFileItem) => boolean;
  fetchQuota: (file: AuthFileItem, t: TFunction) => Promise<TData>;
  /** Optional details loaded only after the primary quota has been committed. */
  enrichQuota?: (file: AuthFileItem, data: TData, t: TFunction) => Promise<TData>;
  resetQuota?: (file: AuthFileItem, t: TFunction, creditId: string) => Promise<TState>;
  canResetQuota?: (quota: TState) => boolean;
  storeSelector: (state: QuotaStore) => Record<string, TState>;
  storeSetter: keyof QuotaStore;
  buildLoadingState: () => TState;
  buildSuccessState: (data: TData) => TState;
  buildErrorState: (message: string, status?: number, cause?: unknown) => TState;
}
