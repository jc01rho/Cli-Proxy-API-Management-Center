import type { ProviderFamily } from './providers';
import type {
  ApiKeyEntry,
  CloakConfig,
  GeminiKeyConfig,
  ModelAlias,
  OpenAIProviderConfig,
  ProviderKeyConfig,
} from '@/types';
import type { Config } from '@/types/config';
import type { ProviderRuntimePolicy } from '@/types/provider';
import { buildHeaderObject } from '@/utils/headers';
import { isRecord } from '@/utils/helpers';
import { readCredentialWeight } from '@/utils/credentialWeight';
import { normalizeConnectionPool } from './connectionPool';
import { normalizeErrorRule } from './errorRules';
import { normalizeModelOptions, normalizeModelThinking } from './providerModels';

const normalizeBoolean = (value: unknown): boolean | undefined => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const trimmed = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on'].includes(trimmed)) return true;
    if (['false', '0', 'no', 'n', 'off'].includes(trimmed)) return false;
  }
  return Boolean(value);
};

const normalizeModelAliases = (models: unknown): ModelAlias[] => {
  if (!Array.isArray(models)) return [];
  return models
    .map((item, sourceIndex) => {
      if (item === undefined || item === null) return null;
      if (typeof item === 'string') {
        const trimmed = item.trim();
        return trimmed ? ({ name: trimmed, sourceIndex } satisfies ModelAlias) : null;
      }
      if (!isRecord(item)) return null;

      const name = item.name || item.id || item.model;
      if (!name) return null;
      const alias = item.alias || item.display_name || item.displayName;
      const priority = item.priority ?? item['priority'];
      const image = normalizeBoolean(item.image);
      const supportedEndpoints = item['supported-endpoints'] ?? item.supportedEndpoints;
      const thinking = normalizeModelThinking(item.thinking);
      const entry: ModelAlias = { name: String(name), sourceIndex, ...normalizeModelOptions(item) };
      if (alias) {
        entry.alias = String(alias);
      }
      if (priority !== undefined) {
        const parsed = Number(priority);
        if (Number.isFinite(parsed)) {
          entry.priority = parsed;
        }
      }
      if (image !== undefined) {
        entry.image = image;
      }
      if (thinking) {
        entry.thinking = thinking;
      }
      if (Array.isArray(supportedEndpoints)) {
        entry.supportedEndpoints = supportedEndpoints.filter(
          (endpoint): endpoint is string => typeof endpoint === 'string'
        );
      }
      return entry;
    })
    .filter(Boolean) as ModelAlias[];
};

const normalizeHeaders = (headers: unknown) => {
  if (!headers || typeof headers !== 'object') return undefined;
  const normalized = buildHeaderObject(
    Array.isArray(headers)
      ? (headers as Array<{ key: string; value: string }>)
      : (headers as Record<string, string | undefined | null>)
  );
  return Object.keys(normalized).length ? normalized : undefined;
};

const normalizeExcludedModels = (input: unknown): string[] => {
  const rawList = Array.isArray(input)
    ? input
    : typeof input === 'string'
      ? input.split(/[\n,]/)
      : [];
  const seen = new Set<string>();
  const normalized: string[] = [];

  rawList.forEach((item) => {
    const trimmed = String(item ?? '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    normalized.push(trimmed);
  });

  return normalized;
};

const normalizePrefix = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

const normalizeAuthIndex = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : undefined;
};

const normalizeApiKeyEntry = (entry: unknown): ApiKeyEntry | null => {
  if (entry === undefined || entry === null) return null;
  const record = isRecord(entry) ? entry : null;
  const apiKey =
    record?.['api-key'] ?? record?.apiKey ?? record?.key ?? (typeof entry === 'string' ? entry : '');
  const trimmed = String(apiKey || '').trim();
  if (!trimmed) return null;

  const proxyUrl = record ? record['proxy-url'] ?? record.proxyUrl : undefined;
  const weight = readCredentialWeight(record?.weight);
  const authIndex = normalizeAuthIndex(
    record?.['auth-index'] ?? record?.authIndex ?? record?.['auth_index']
  );
  const comment = record ? record.comment ?? record['comment'] : undefined;

  const result: ApiKeyEntry = {
    apiKey: trimmed,
    proxyUrl: proxyUrl ? String(proxyUrl) : undefined,
  };
  if (weight !== undefined) result.weight = weight;
  if (authIndex) result.authIndex = authIndex;
  if (comment) result.comment = String(comment);
  return result;
};

const normalizeRuntimePolicy = (record: Record<string, unknown> | null): ProviderRuntimePolicy => {
  const policy: ProviderRuntimePolicy = {};
  const retry = record?.['request-retry'];
  if (typeof retry === 'number' && Number.isSafeInteger(retry)) policy.requestRetry = retry;
  const quotaCooldown = record?.['quota-cooldown-seconds'];
  if (typeof quotaCooldown === 'number' && Number.isSafeInteger(quotaCooldown) && quotaCooldown >= 0)
    policy.quotaCooldownSeconds = quotaCooldown;
  const rules = record?.['request-scoped-errors'];
  if (Array.isArray(rules)) {
    policy.requestScopedErrors = rules.filter(isRecord).map(normalizeErrorRule);
  }
  return policy;
};

const normalizeProviderKeyConfig = (
  item: unknown,
  allowKeyless = false
): ProviderKeyConfig | null => {
  if (item === undefined || item === null) return null;
  const record = isRecord(item) ? item : null;
  const apiKey = record?.['api-key'] ?? record?.apiKey ?? (typeof item === 'string' ? item : '');
  const trimmed = String(apiKey || '').trim();
  const apiKeyEntriesRaw = record?.['api-key-entries'] ?? record?.apiKeyEntries;
  const apiKeyEntries = Array.isArray(apiKeyEntriesRaw)
    ? apiKeyEntriesRaw
        .map((entry) => normalizeApiKeyEntry(entry))
        .filter((entry): entry is ApiKeyEntry => entry !== null)
    : [];
  if (!trimmed && apiKeyEntries.length === 0 && !allowKeyless) return null;

  const config: ProviderKeyConfig = { apiKey: trimmed, ...normalizeRuntimePolicy(record) };
  const pool = normalizeConnectionPool(record?.['connection-pool']);
  if (pool) config.connectionPool = pool;
  const location = record?.['openapi-location'];
  if (typeof location === 'string') config.openapiLocation = location.trim();
  for (const [key, wire] of [
    ['interactions', 'interactions'],
    ['openapi', 'openapi'],
    ['nativeToolSearch', 'native-tool-search'],
    ['alphaSearch', 'alpha-search'],
    ['disableCodexCloaking', 'disable-codex-cloaking'],
    ['rebuildMidSystemMessage', 'rebuild-mid-system-message'],
  ] as const) {
    const value = normalizeBoolean(record?.[wire]);
    if (value !== undefined) config[key] = value;
  }
  if (apiKeyEntries.length) config.apiKeyEntries = apiKeyEntries;
  const weight = readCredentialWeight(record?.weight);
  if (weight !== undefined) config.weight = weight;
  const priority = record?.priority ?? record?.['priority'];
  if (priority !== undefined && priority !== null && String(priority).trim() !== '') {
    const parsed = Number(priority);
    if (Number.isFinite(parsed)) {
      config.priority = parsed;
    }
  }
  const billingClass = record?.['billing-class'] ?? record?.billingClass;
  if (billingClass === 'metered' || billingClass === 'per-request' || billingClass === 'per_request') {
    config.billingClass = billingClass === 'per_request' ? 'per-request' : billingClass;
  }
  const prefix = normalizePrefix(record?.prefix ?? record?.['prefix']);
  if (prefix) config.prefix = prefix;
  const baseUrl = record ? record['base-url'] ?? record.baseUrl : undefined;
  const proxyUrl = record ? record['proxy-url'] ?? record.proxyUrl : undefined;
  if (baseUrl) config.baseUrl = String(baseUrl);
  const websockets = normalizeBoolean(record?.websockets ?? record?.['websockets']);
  if (websockets !== undefined) config.websockets = websockets;
  if (proxyUrl) config.proxyUrl = String(proxyUrl);
  const disableCooling = normalizeBoolean(record?.['disable-cooling']);
  if (disableCooling !== undefined) config.disableCooling = disableCooling;
  const headers = normalizeHeaders(record?.headers);
  if (headers) config.headers = headers;
  const models = normalizeModelAliases(record?.models);
  if (models.length) config.models = models;
  const excludedModels = normalizeExcludedModels(
    record?.['excluded-models'] ??
      record?.excludedModels ??
      record?.['excluded_models'] ??
      record?.excluded_models
  );
  if (excludedModels.length) config.excludedModels = excludedModels;
  const authIndex = normalizeAuthIndex(
    record?.['auth-index'] ?? record?.authIndex ?? record?.['auth_index']
  );
  if (authIndex) config.authIndex = authIndex;

  const cloakRaw = record?.cloak;
  if (isRecord(cloakRaw)) {
    const cloak: CloakConfig = {};
    const mode = cloakRaw.mode ?? cloakRaw['mode'];
    if (typeof mode === 'string' && mode.trim()) {
      cloak.mode = mode.trim();
    }
    const strictMode = normalizeBoolean(
      cloakRaw['strict-mode'] ?? cloakRaw.strictMode ?? cloakRaw.strict_mode
    );
    if (strictMode !== undefined) {
      cloak.strictMode = strictMode;
    }
    const sensitiveWords = normalizeExcludedModels(
      cloakRaw['sensitive-words'] ?? cloakRaw.sensitiveWords ?? cloakRaw.sensitive_words
    );
    if (sensitiveWords.length) {
      cloak.sensitiveWords = sensitiveWords;
    }
    const wordsReplace = cloakRaw['sensitive-words-replace'];
    if (isRecord(wordsReplace)) {
      cloak.sensitiveWordsReplace = Object.fromEntries(
        Object.entries(wordsReplace).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string'
        )
      );
    }
    const patternsReplace = cloakRaw['sensitive-patterns-replace'];
    if (Array.isArray(patternsReplace)) {
      // Go RE2 syntax belongs to the backend; preserve order and all string contents.
      cloak.sensitivePatternsReplace = patternsReplace.flatMap((rule) =>
        isRecord(rule) && typeof rule.pattern === 'string' && typeof rule.replacement === 'string'
          ? [{ pattern: rule.pattern, replacement: rule.replacement }]
          : []
      );
    }
    const cacheUserId = normalizeBoolean(cloakRaw['cache-user-id']);
    if (cacheUserId !== undefined) {
      cloak.cacheUserId = cacheUserId;
    }
    if (Object.keys(cloak).length) {
      config.cloak = cloak;
    }
  }
  const fingerprintProfile = record?.['fingerprint-profile'];
  if (typeof fingerprintProfile === 'string' && fingerprintProfile.trim()) {
    config.fingerprintProfile = fingerprintProfile.trim();
  }
  if (record?.comment) config.comment = String(record.comment);

  return config;
};

const normalizeGeminiKeyConfig = (item: unknown): GeminiKeyConfig | null => {
  if (item === undefined || item === null) return null;
  const record = isRecord(item) ? item : null;
  let apiKey = record?.['api-key'] ?? record?.apiKey;
  if (!apiKey && typeof item === 'string') {
    apiKey = item;
  }
  const trimmed = String(apiKey || '').trim();
  if (!trimmed) return null;

  const config: GeminiKeyConfig = { apiKey: trimmed, ...normalizeRuntimePolicy(record) };
  const pool = normalizeConnectionPool(record?.['connection-pool']);
  if (pool) config.connectionPool = pool;
  const weight = readCredentialWeight(record?.weight);
  if (weight !== undefined) config.weight = weight;
  const priority = record?.priority ?? record?.['priority'];
  if (priority !== undefined && priority !== null && String(priority).trim() !== '') {
    const parsed = Number(priority);
    if (Number.isFinite(parsed)) {
      config.priority = parsed;
    }
  }
  const billingClass = record?.['billing-class'] ?? record?.billingClass;
  if (billingClass === 'metered' || billingClass === 'per-request' || billingClass === 'per_request') {
    config.billingClass = billingClass === 'per_request' ? 'per-request' : billingClass;
  }
  const prefix = normalizePrefix(record?.prefix ?? record?.['prefix']);
  if (prefix) config.prefix = prefix;
  const baseUrl = record ? record['base-url'] ?? record.baseUrl ?? record['base_url'] : undefined;
  if (baseUrl) config.baseUrl = String(baseUrl);
  const proxyUrl = record ? record['proxy-url'] ?? record.proxyUrl ?? record['proxy_url'] : undefined;
  if (proxyUrl) config.proxyUrl = String(proxyUrl);
  const disableCooling = normalizeBoolean(record?.['disable-cooling']);
  if (disableCooling !== undefined) config.disableCooling = disableCooling;
  const models = normalizeModelAliases(record?.models);
  if (models.length) config.models = models;
  const headers = normalizeHeaders(record?.headers);
  if (headers) config.headers = headers;
  const excludedModels = normalizeExcludedModels(record?.['excluded-models'] ?? record?.excludedModels);
  if (excludedModels.length) config.excludedModels = excludedModels;
  const authIndex = normalizeAuthIndex(
    record?.['auth-index'] ?? record?.authIndex ?? record?.['auth_index']
  );
  if (authIndex) config.authIndex = authIndex;
  return config;
};

const normalizeOpenAIProvider = (
  provider: unknown,
  sourceIndex?: number
): OpenAIProviderConfig | null => {
  if (!isRecord(provider)) return null;
  const name = provider.name || provider.id;
  const baseUrl = provider['base-url'] ?? provider.baseUrl;
  if (!name || !baseUrl) return null;

  let apiKeyEntries: ApiKeyEntry[] = [];
  if (Array.isArray(provider.keys)) {
    apiKeyEntries = provider.keys
      .map((entry, sourceIndex) => {
        const normalized = normalizeApiKeyEntry(entry);
        return normalized ? { ...normalized, sourceIndex } : null;
      })
      .filter(Boolean) as ApiKeyEntry[];
  } else if (Array.isArray(provider['api-key-entries'])) {
    apiKeyEntries = provider['api-key-entries']
      .map((entry) => normalizeApiKeyEntry(entry))
      .filter(Boolean) as ApiKeyEntry[];
  } else if (Array.isArray(provider['api-keys'])) {
    apiKeyEntries = provider['api-keys']
      .map((key) => normalizeApiKeyEntry({ 'api-key': key }))
      .filter(Boolean) as ApiKeyEntry[];
  }

  const headers = normalizeHeaders(provider.headers);
  const models = normalizeModelAliases(provider.models);
  const priority = provider.priority ?? provider['priority'];
  const billingClass = provider['billing-class'] ?? provider.billingClass;

  const result: OpenAIProviderConfig = {
    name: String(name),
    baseUrl: String(baseUrl),
    apiKeyEntries,
    ...normalizeRuntimePolicy(provider),
  };

  const supportPromptCacheKey = normalizeBoolean(provider['support-prompt-cache-key']);
  if (supportPromptCacheKey !== undefined) result.supportPromptCacheKey = supportPromptCacheKey;
  const disabled = normalizeBoolean(provider.disabled);
  if (disabled !== undefined) result.disabled = disabled;
  const systemContentAsString = normalizeBoolean(
    provider['system-content-as-string'] ?? provider.systemContentAsString
  );
  if (systemContentAsString !== undefined) result.systemContentAsString = systemContentAsString;
  const streamOnly = normalizeBoolean(
    provider['stream-only'] ?? provider.streamOnly
  );
  if (streamOnly !== undefined) result.streamOnly = streamOnly;
  const disableCooling = normalizeBoolean(provider['disable-cooling']);
  if (disableCooling !== undefined) result.disableCooling = disableCooling;
  const prefix = normalizePrefix(provider.prefix ?? provider['prefix']);
  if (prefix) result.prefix = prefix;
  if (headers) result.headers = headers;
  if (models.length) result.models = models;
  if (priority !== undefined) result.priority = Number(priority);
  const maxConcurrency = provider['max-concurrency'] ?? provider.maxConcurrency;
  if (typeof maxConcurrency === 'number' && Number.isSafeInteger(maxConcurrency) && maxConcurrency > 0)
    result.maxConcurrency = maxConcurrency;
  if (billingClass === 'metered' || billingClass === 'per-request' || billingClass === 'per_request') {
    result.billingClass = billingClass === 'per_request' ? 'per-request' : billingClass;
  }
  const authIndex = normalizeAuthIndex(
    provider['auth-index'] ?? provider.authIndex ?? provider['auth_index']
  );
  if (authIndex) result.authIndex = authIndex;
  if (sourceIndex !== undefined) result.sourceIndex = sourceIndex;
  return result;
};

const normalizeOauthExcluded = (payload: unknown): Record<string, string[]> | undefined => {
  if (!isRecord(payload)) return undefined;
  const source = payload;
  if (!isRecord(source)) return undefined;
  const map: Record<string, string[]> = {};
  Object.entries(source).forEach(([provider, models]) => {
    const key = String(provider || '').trim();
    if (!key) return;
    const normalized = normalizeExcludedModels(models);
    map[key.toLowerCase()] = normalized;
  });
  return map;
};

const normalizeOauthEndpointOverrides = (payload: unknown): Record<string, Record<string, string>> | undefined => {
  if (!isRecord(payload)) return undefined;
  const source = payload['oauth-endpoint-overrides'] ?? payload;
  if (!isRecord(source)) return undefined;
  const map: Record<string, Record<string, string>> = {};
  Object.entries(source).forEach(([provider, endpoints]) => {
    const key = String(provider || '').trim();
    if (!key) return;
    if (!isRecord(endpoints)) return;
    const endpointMap: Record<string, string> = {};
    Object.entries(endpoints).forEach(([endpointType, url]) => {
      const endpointKey = String(endpointType || '').trim();
      if (!endpointKey) return;
      const endpointUrl = String(url || '').trim();
      if (endpointUrl) {
        endpointMap[endpointKey] = endpointUrl;
      }
    });
    if (Object.keys(endpointMap).length > 0) {
      map[key] = endpointMap;
    }
  });
  return map;
};

// The backend synthesizes a native auth for each actual member, even without an API key,
// when these families route to a configured endpoint. An empty keys list has no members.
export const supportsEndpointOnlyKey = (family?: ProviderFamily) =>
  family === 'gemini' ||
  family === 'interactions' ||
  family === 'codex' ||
  family === 'claude' ||
  family === 'xai';

/** Resolve effective values for display only; retain the complete persisted group for writes. */
export const normalizeProviderGroups = (groups: unknown, family?: ProviderFamily) => {
  if (!Array.isArray(groups)) return [];
  return groups.flatMap<ProviderKeyConfig | OpenAIProviderConfig>((group, groupIndex) => {
    if (!isRecord(group) || !Array.isArray(group.keys)) return [];
    if (family === 'openai-compatibility') {
      const config = normalizeOpenAIProvider(group, groupIndex);
      return config ? [{ ...config, source: { groupIndex, group, groups } }] : [];
    }
    return group.keys.flatMap((key, keyIndex) => {
      if (!isRecord(key)) return [];
      const effective = { ...group };
      delete effective.keys;
      delete effective.name;
      Object.entries(key).forEach(([field, value]) => {
        if (value !== null) effective[field] = value;
      });
      // Pool settings are edited as sparse overrides, never as a flattened group copy.
      effective['connection-pool'] = key['connection-pool'];
      const config = normalizeProviderKeyConfig(
        effective,
        supportsEndpointOnlyKey(family) &&
          typeof group['base-url'] === 'string' &&
          !!group['base-url'].trim()
      );
      return config ? [{ ...config, source: { groupIndex, keyIndex, group, groups } }] : [];
    });
  });
};

export const normalizeConfigResponse = (raw: unknown): Config => {
  const config: Config = { raw: isRecord(raw) ? raw : {} };
  if (!isRecord(raw)) return config;
  const at = (path: string): unknown =>
    path
      .split('.')
      .reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), raw);
  const serverId = at('server.server-id');
  if (typeof serverId === 'string' && serverId.trim()) config.serverId = serverId.trim();
  config.debug = normalizeBoolean(at('observability.logs.debug'));
  config.requestLog = normalizeBoolean(at('observability.logs.request-log'));
  config.loggingToFile = normalizeBoolean(at('observability.logs.logging-to-file'));
  const size = at('observability.logs.logs-max-total-size-mb');
  if (typeof size === 'number') config.logsMaxTotalSizeMb = size;
  const proxy = at('requests.proxy-url');
  if (typeof proxy === 'string') config.proxyUrl = proxy;
  const retry = at('routing.retry.request-retry');
  if (typeof retry === 'number') config.requestRetry = retry;
  for (const [key, field] of [
    ['client-id', 'googleUltraClientId'],
    ['client-secret', 'googleUltraClientSecret'],
    ['client-version', 'googleUltraClientVersion'],
  ] as const) {
    const value = at(`oauth.providers.google-ultra.${key}`);
    const normalized = value == null || typeof value === 'object' ? '' : String(value).trim();
    if (!normalized) config.googleUltraMissingField ??= field;
    else if (field === 'googleUltraClientVersion') config.googleUltraClientVersion = normalized;
  }
  config.wsAuth = normalizeBoolean(at('oauth.providers.aistudio.ws-auth')) ?? true;
  config.forceModelPrefix = normalizeBoolean(at('routing.force-model-prefix'));
  const strategy = at('routing.strategy');
  if (typeof strategy === 'string') config.routingStrategy = strategy;
  const keys = at('access.api-keys');
  config.apiKeys = Array.isArray(keys)
    ? keys.filter((key): key is string => typeof key === 'string')
    : [];
  config.quotaExceeded = {
    antigravityCredits:
      normalizeBoolean(at('oauth.providers.antigravity.antigravity-credits')) ?? false,
  };
  config.providerGroups = isRecord(raw['api-keys']) ? raw['api-keys'] : {};
  config.geminiApiKeys = normalizeProviderGroups(
    at('api-keys.gemini'),
    'gemini'
  ) as ProviderKeyConfig[];
  config.interactionsApiKeys = normalizeProviderGroups(
    at('api-keys.interactions'),
    'interactions'
  ) as ProviderKeyConfig[];
  config.codexApiKeys = normalizeProviderGroups(
    at('api-keys.codex'),
    'codex'
  ) as ProviderKeyConfig[];
  config.metaApiKeys = normalizeProviderGroups(at('api-keys.meta'), 'meta') as ProviderKeyConfig[];
  config.xaiApiKeys = normalizeProviderGroups(at('api-keys.xai'), 'xai') as ProviderKeyConfig[];
  config.claudeApiKeys = normalizeProviderGroups(
    at('api-keys.claude'),
    'claude'
  ) as ProviderKeyConfig[];
  config.vertexApiKeys = normalizeProviderGroups(
    at('api-keys.vertex'),
    'vertex'
  ) as ProviderKeyConfig[];
  config.minimaxApiKeys = normalizeProviderGroups(
    at('api-keys.minimax'),
    'minimax'
  ) as ProviderKeyConfig[];
  config.openaiCompatibility = normalizeProviderGroups(
    at('api-keys.openai-compatibility'),
    'openai-compatibility'
  ) as OpenAIProviderConfig[];
  config.oauthExcludedModels = normalizeOauthExcluded(at('oauth.excluded-models'));
  config.requestLogSuccessBody = normalizeBoolean(at('observability.logs.request-log-success-body'));
  const detailedLimit = at('observability.logs.detailed-api-error-body-log-limit');
  if (typeof detailedLimit === 'number' && Number.isFinite(detailedLimit)) {
    config.detailedAPIErrorBodyLogLimit = detailedLimit;
  }
  // Fork routing extensions keep their legacy key names under routing.* in the v8 tree.
  const routing = raw.routing;
  const modeRaw = isRecord(routing)
    ? (routing.mode ?? routing['mode'])
    : (raw['routing-mode'] ?? raw.routingMode);
  if (modeRaw !== undefined && modeRaw !== null) {
    config.routingMode = String(modeRaw);
  }

  const tokenThresholdRulesRaw = isRecord(routing)
    ? routing['token-threshold-rules']
    : (raw['token-threshold-rules'] ?? raw.tokenThresholdRules);
  if (Array.isArray(tokenThresholdRulesRaw)) {
    const tokenThresholdRules = tokenThresholdRulesRaw
      .map((item) => {
        if (!isRecord(item)) return null;
        
        const minTokens = typeof item['min-tokens'] !== 'undefined' 
          ? Number(item['min-tokens']) 
          : (typeof item.minTokens !== 'undefined' ? Number(item.minTokens) : undefined);
          
        const maxTokens = typeof item['max-tokens'] !== 'undefined' 
          ? Number(item['max-tokens']) 
          : (typeof item.maxTokens !== 'undefined' ? Number(item.maxTokens) : undefined);
          
        const billingClass = item['billing-class'] ?? item.billingClass;
        
		const isValidMin = minTokens === undefined || (Number.isFinite(minTokens) && minTokens >= 0);
		const isValidMax = maxTokens === undefined || (Number.isFinite(maxTokens) && maxTokens >= 0);
        
        // At least one of min or max must be valid
        if (!isValidMin || !isValidMax || (minTokens === undefined && maxTokens === undefined)) return null;
        if (!(billingClass === 'metered' || billingClass === 'per-request' || billingClass === 'per_request')) return null;
        
        return {
          modelPattern: typeof (item['model-pattern'] ?? item.modelPattern) === 'string' ? String(item['model-pattern'] ?? item.modelPattern).trim() : undefined,
          ...(minTokens !== undefined ? { minTokens } : {}),
          ...(maxTokens !== undefined ? { maxTokens } : {}),
          billingClass: billingClass === 'per_request' ? 'per-request' : 'per-request' === billingClass ? 'per-request' : 'metered',
          enabled: normalizeBoolean(item.enabled) ?? true,
        };
      })
      .filter(Boolean) as NonNullable<Config['tokenThresholdRules']>;
    if (tokenThresholdRules.length > 0) {
      config.tokenThresholdRules = tokenThresholdRules;
    }
  }

  const fallbackModelsRaw = isRecord(routing)
    ? routing['fallback-models']
    : (raw['fallback-models'] ?? raw.fallbackModels);
  if (isRecord(fallbackModelsRaw)) {
    const fallbackModels: Record<string, string> = {};
    Object.entries(fallbackModelsRaw).forEach(([source, target]) => {
      const sourceModel = String(source || '').trim();
      const targetModel = String(target || '').trim();
      if (sourceModel && targetModel) fallbackModels[sourceModel] = targetModel;
    });
    if (Object.keys(fallbackModels).length > 0) {
      config.fallbackModels = fallbackModels;
    }
  }

  const fallbackChainRaw = isRecord(routing)
    ? routing['fallback-chain']
    : (raw['fallback-chain'] ?? raw.fallbackChain);
  if (Array.isArray(fallbackChainRaw)) {
    const fallbackChain = fallbackChainRaw
      .map((item) => String(item || '').trim())
      .filter((item) => item.length > 0);
    if (fallbackChain.length > 0) {
      config.fallbackChain = fallbackChain;
    }
  }
  const fallbackMaxDepthRaw = isRecord(routing)
    ? routing['fallback-max-depth']
    : (raw['fallback-max-depth'] ?? raw.fallbackMaxDepth);
  if (fallbackMaxDepthRaw != null) {
    const n = Number(fallbackMaxDepthRaw);
    if (Number.isFinite(n) && n >= 0) {
      config.fallbackMaxDepth = n;
    }
  }
  const oauthOverrides = normalizeOauthEndpointOverrides(at('oauth.endpoint-overrides'));
  if (oauthOverrides) {
    config.oauthEndpointOverrides = oauthOverrides;
  }
  return config;
};

export {
  normalizeApiKeyEntry,
  normalizeGeminiKeyConfig,
  normalizeModelAliases,
  normalizeOpenAIProvider,
  normalizeProviderKeyConfig,
  normalizeHeaders,
  normalizeExcludedModels,
  normalizeOauthEndpointOverrides
};
