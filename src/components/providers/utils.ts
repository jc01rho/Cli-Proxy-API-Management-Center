import type { OpenAIProviderConfig } from '@/types';
import {
  buildRecentRequestCompositeKey,
  mergeRecentRequestBucketGroups,
  statusBarDataFromRecentRequests,
  sumRecentRequests,
  type RecentRequestBucket,
  type RecentRequestUsageEntry,
  type StatusBarData,
} from '@/utils/recentRequests';

const DISABLE_ALL_MODELS_RULE = '*';
const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com';
export const DEFAULT_COMMANDCODE_BASE_URL = 'https://api.commandcode.ai';
export const DEFAULT_MINIMAX_BASE_URL = 'https://api.minimax.io/anthropic';
export const DEFAULT_COMMANDCODE_PROBE_MODEL = 'claude-sonnet-5';

export const hasDisableAllModelsRule = (models?: string[]) =>
  Array.isArray(models) &&
  models.some((model) => String(model ?? '').trim() === DISABLE_ALL_MODELS_RULE);

export const stripDisableAllModelsRule = (models?: string[]) =>
  Array.isArray(models)
    ? models.filter((model) => String(model ?? '').trim() !== DISABLE_ALL_MODELS_RULE)
    : [];

export const withDisableAllModelsRule = (models?: string[]) => {
  const base = stripDisableAllModelsRule(models);
  return [...base, DISABLE_ALL_MODELS_RULE];
};

export const withoutDisableAllModelsRule = (models?: string[]) => stripDisableAllModelsRule(models);

const normalizeUpstreamBaseUrl = (baseUrl: string, fallback = ''): string => {
  let trimmed = String(baseUrl || '').trim();
  if (!trimmed) return fallback;
  trimmed = trimmed.replace(/\/?v0\/management\/?$/i, '');
  trimmed = trimmed.replace(/\/+$/g, '');
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `http://${trimmed}`;
  }
  return trimmed;
};

const buildGeminiModelResource = (model: string): string => {
  const trimmed = String(model || '')
    .trim()
    .replace(/^\/+/g, '')
    .replace(/:generateContent$/i, '');
  if (!trimmed) return '';

  if (/^(models|tunedModels)\//i.test(trimmed)) {
    return trimmed.split('/').map(encodeURIComponent).join('/');
  }

  return `models/${encodeURIComponent(trimmed)}`;
};

export const buildOpenAIChatCompletionsEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl);
  if (!trimmed) return '';
  if (trimmed.endsWith('/chat/completions')) {
    return trimmed;
  }
  return `${trimmed}/chat/completions`;
};

export const buildMistralChatCompletionsEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl);
  if (!trimmed) return '';
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  if (/\/v1\/models$/i.test(trimmed)) return trimmed.replace(/\/models$/i, '/chat/completions');
  if (/\/v1$/i.test(trimmed)) return `${trimmed}/chat/completions`;
  return `${trimmed}/v1/chat/completions`;
};

export const buildMinimaxMessagesEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl, DEFAULT_MINIMAX_BASE_URL);
  if (!trimmed) return '';
  return `${trimmed}/v1/messages`;
};

export const buildMinimaxModelsEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl, DEFAULT_MINIMAX_BASE_URL);
  if (!trimmed) return '';
  return `${trimmed}/v1/models`;
};

// MiniMax Code sends the Anthropic client headers together with its own session
// headers; the runtime executor mirrors them, so discovery and probes must too.
export const buildMinimaxClientHeaders = (now: Date = new Date()): Record<string, string> => ({
  'Content-Type': 'application/json',
  Accept: 'application/json',
  'Anthropic-Version': '2023-06-01',
  'Anthropic-Dangerous-Direct-Browser-Access': 'true',
  'User-Agent': 'MiniMaxCode',
  'X-Mavis-Agent-Id': 'main',
  'X-Mavis-Timezone-Offset': String(-now.getTimezoneOffset() * 60),
});

export const buildCodexResponsesEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl);
  if (!trimmed) return '';
  if (/\/v1\/responses$/i.test(trimmed)) {
    return trimmed;
  }
  if (/\/v1\/models$/i.test(trimmed)) {
    return trimmed.replace(/\/models$/i, '/responses');
  }
  if (/\/v1$/i.test(trimmed)) {
    return `${trimmed}/responses`;
  }
  return `${trimmed}/v1/responses`;
};

export const buildClaudeMessagesEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl, 'https://api.anthropic.com');
  if (!trimmed) return '';
  if (trimmed.endsWith('/v1/messages')) {
    return trimmed;
  }
  if (trimmed.endsWith('/v1')) {
    return `${trimmed}/messages`;
  }
  return `${trimmed}/v1/messages`;
};

const normalizeCommandCodeHost = (baseUrl: string): string => {
  let trimmed = normalizeUpstreamBaseUrl(baseUrl, DEFAULT_COMMANDCODE_BASE_URL);
  if (!trimmed) return DEFAULT_COMMANDCODE_BASE_URL;
  trimmed = trimmed.replace(/\/provider\/v1\/models$/i, '');
  trimmed = trimmed.replace(/\/provider\/v1$/i, '');
  trimmed = trimmed.replace(/\/provider$/i, '');
  trimmed = trimmed.replace(/\/v1\/models$/i, '');
  trimmed = trimmed.replace(/\/v1$/i, '');
  return trimmed.replace(/\/+$/g, '') || DEFAULT_COMMANDCODE_BASE_URL;
};

export const buildCommandCodeGenerateEndpoint = (baseUrl: string): string =>
  `${normalizeCommandCodeHost(baseUrl)}/v1/generate`;

export const buildCommandCodeModelsEndpoint = (baseUrl: string): string =>
  `${normalizeCommandCodeHost(baseUrl)}/provider/v1/models`;

export const DEFAULT_OPENCODE_BASE_URL = 'https://opencode.ai/zen/v1';

// OpenCode exposes its catalog at <base-url>/models for both the Zen
// (/zen/v1) and Go (/zen/go/v1) tiers. Accept base URLs that already carry
// the catalog path or a trailing slash.
const normalizeOpenCodeBase = (baseUrl: string): string => {
  let trimmed = normalizeUpstreamBaseUrl(baseUrl, DEFAULT_OPENCODE_BASE_URL);
  if (!trimmed) return DEFAULT_OPENCODE_BASE_URL;
  trimmed = trimmed.replace(/\/chat\/completions$/i, '');
  trimmed = trimmed.replace(/\/models$/i, '');
  trimmed = trimmed.replace(/\/+$/, '');
  return trimmed || DEFAULT_OPENCODE_BASE_URL;
};

export const buildOpenCodeModelsEndpoint = (baseUrl: string): string =>
  `${normalizeOpenCodeBase(baseUrl)}/models`;

export const buildOpenCodeChatCompletionsEndpoint = (baseUrl: string): string =>
  `${normalizeOpenCodeBase(baseUrl)}/chat/completions`;

// OpenCode's gateways reject requests that do not carry the official CLI's
// wire identity: Cloudflare answers 403 "error code: 1010" for unknown user
// agents, and the gateway itself answers 400 MissingSessionID unless an
// x-opencode-session of the CLI's own ses_ shape is present. A connectivity
// probe therefore has to impersonate that client instead of sending a bare
// Authorization header.
export const OPENCODE_PROBE_USER_AGENT = 'opencode/latest/2.0.27/cli';

const OPENCODE_ID_TAIL_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

// Mirrors the CLI's identifier: ses_<12 lowercase hex><14 base62>, where the
// hex segment is a bitwise-inverted 48-bit timestamp so ids sort descending.
export const buildOpenCodeSessionId = (now: number = Date.now()): string => {
  const inverted = ~((BigInt(Math.floor(now)) << 12n) | 1n) & 0xffffffffffffn;
  const stamp = inverted.toString(16).padStart(12, '0');
  const bytes = new Uint8Array(14);
  const fill = (): boolean => {
    const c = globalThis.crypto;
    if (!c || typeof c.getRandomValues !== 'function') return false;
    c.getRandomValues(bytes);
    return true;
  };
  if (!fill()) {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let tail = '';
  for (const b of bytes) {
    tail += OPENCODE_ID_TAIL_ALPHABET[b % OPENCODE_ID_TAIL_ALPHABET.length];
  }
  return `ses_${stamp}${tail}`;
};

// True when a provider base URL points at an OpenCode gateway (Zen tier,
// Go tier, or the legacy /inference paths). Those hosts reject any client
// that does not impersonate the official CLI.
export const isOpenCodeHost = (baseUrl: string): boolean =>
  /^https?:\/\/(?:[^/]+\.)?opencode\.ai(?:[/:]|$)/i.test(String(baseUrl || '').trim());

export const buildOpenCodeProbeHeaders = (sessionId: string): Record<string, string> => ({
  'User-Agent': OPENCODE_PROBE_USER_AGENT,
  'x-opencode-client': 'cli',
  'x-opencode-session': sessionId,
  'x-opencode-request': sessionId.replace(/^ses_/, 'req_'),
});

export const INTERACTIONS_API_REVISION = '2026-05-20';

export const buildInteractionsProbePayload = (model: string) => ({
  model,
  input: 'Hi',
});

export const buildInteractionsEndpoint = (baseUrl: string): string => {
  const trimmed = normalizeUpstreamBaseUrl(baseUrl, DEFAULT_GEMINI_BASE_URL);
  if (!trimmed) return '';
  if (/\/v1beta\/interactions$/i.test(trimmed)) {
    return trimmed;
  }

  let root = trimmed.replace(/\/+$/g, '');
  root = root.replace(/\/v1beta\/models$/i, '');
  if (/\/v1beta$/i.test(root)) {
    return `${root}/interactions`;
  }
  root = root.replace(/\/v1beta(?:\/.*)?$/i, '');
  return `${root}/v1beta/interactions`;
};
export const buildGeminiGenerateContentEndpoint = (baseUrl: string, model: string): string => {
  const resource = buildGeminiModelResource(model);
  if (!resource) return '';

  const trimmed = normalizeUpstreamBaseUrl(baseUrl, DEFAULT_GEMINI_BASE_URL);
  if (!trimmed) return '';
  if (/:generateContent$/i.test(trimmed)) {
    return trimmed;
  }

  let root = trimmed.replace(/\/+$/g, '');
  if (/\/v1beta\/models$/i.test(root)) {
    root = root.replace(/\/models$/i, '');
  } else if (!/\/v1beta$/i.test(root)) {
    root = root.replace(/\/v1beta(?:\/.*)?$/i, '');
    root = `${root}/v1beta`;
  }

  return `${root}/${resource}:generateContent`;
};

export const getProviderUsageKey = (provider: string): string => {
  if (provider === 'interactions') return 'gemini-interactions';
  return provider;
};

export type ProviderRecentUsageMap = Map<string, Map<string, RecentRequestUsageEntry>>;

const EMPTY_RECENT_USAGE_ENTRY: RecentRequestUsageEntry = {
  success: 0,
  failed: 0,
  recentRequests: [],
};

const normalizeProviderRecentKey = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .toLowerCase();

const getProviderRecentUsageEntry = (
  usageByProvider: ProviderRecentUsageMap,
  provider: string,
  apiKey?: string,
  baseUrl?: string
): RecentRequestUsageEntry => {
  if (!String(apiKey ?? '').trim()) {
    return EMPTY_RECENT_USAGE_ENTRY;
  }

  const providerKey = normalizeProviderRecentKey(provider);
  const compositeKey = buildRecentRequestCompositeKey(baseUrl, apiKey);
  return usageByProvider.get(providerKey)?.get(compositeKey) ?? EMPTY_RECENT_USAGE_ENTRY;
};

const getProviderRecentBuckets = (
  usageByProvider: ProviderRecentUsageMap,
  provider: string,
  apiKey?: string,
  baseUrl?: string
): RecentRequestBucket[] =>
  getProviderRecentUsageEntry(usageByProvider, provider, apiKey, baseUrl).recentRequests;

export function getProviderRecentStatusData(
  usageByProvider: ProviderRecentUsageMap,
  provider: string,
  apiKey?: string,
  baseUrl?: string
): StatusBarData {
  return statusBarDataFromRecentRequests(
    getProviderRecentBuckets(usageByProvider, provider, apiKey, baseUrl)
  );
}

export function getProviderTotalStats(
  usageByProvider: ProviderRecentUsageMap,
  provider: string,
  apiKey?: string,
  baseUrl?: string
): { success: number; failure: number } {
  const entry = getProviderRecentUsageEntry(usageByProvider, provider, apiKey, baseUrl);
  return { success: entry.success, failure: entry.failed };
}

export function getProviderRecentWindowStats(
  usageByProvider: ProviderRecentUsageMap,
  provider: string,
  apiKey?: string,
  baseUrl?: string
): { success: number; failure: number } {
  return sumRecentRequests(getProviderRecentBuckets(usageByProvider, provider, apiKey, baseUrl));
}

const collectOpenAIProviderRecentBuckets = (
  provider: OpenAIProviderConfig,
  usageByProvider: ProviderRecentUsageMap
): RecentRequestBucket[] => {
  if (!provider.apiKeyEntries?.length) {
    return [];
  }

  const groups = provider.apiKeyEntries.map((entry) =>
    getProviderRecentBuckets(usageByProvider, provider.name, entry.apiKey, provider.baseUrl)
  );

  return mergeRecentRequestBucketGroups(groups);
};

export function getOpenAIProviderRecentWindowStats(
  provider: OpenAIProviderConfig,
  usageByProvider: ProviderRecentUsageMap
): { success: number; failure: number } {
  return sumRecentRequests(collectOpenAIProviderRecentBuckets(provider, usageByProvider));
}

export function getOpenAIProviderTotalStats(
  provider: OpenAIProviderConfig,
  usageByProvider: ProviderRecentUsageMap
): { success: number; failure: number } {
  return (provider.apiKeyEntries || []).reduce(
    (total, entry) => {
      const usageEntry = getProviderRecentUsageEntry(
        usageByProvider,
        provider.name,
        entry.apiKey,
        provider.baseUrl
      );
      return {
        success: total.success + usageEntry.success,
        failure: total.failure + usageEntry.failed,
      };
    },
    { success: 0, failure: 0 }
  );
}

export function getOpenAIProviderRecentStatusData(
  provider: OpenAIProviderConfig,
  usageByProvider: ProviderRecentUsageMap
): StatusBarData {
  return statusBarDataFromRecentRequests(
    collectOpenAIProviderRecentBuckets(provider, usageByProvider)
  );
}
