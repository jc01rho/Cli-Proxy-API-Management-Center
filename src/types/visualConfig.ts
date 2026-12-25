import type { ErrorRuleDraft } from '@/features/providers/errorRules';

export type OAuthChannelRules = { channel: string; rules: ErrorRuleDraft[] };

export type PayloadParamValueType = 'string' | 'number' | 'boolean' | 'json';
export type DisableImageGenerationMode = 'false' | 'true' | 'chat' | 'passthrough';
export type RoutingStrategy =
  | 'round-robin'
  | 'weighted-round-robin'
  | 'fill-first'
  | 'weight-robin';
export type ClaudeGuardMode = 'observe' | 'enforce';
export type ClaudeGuardOnExceed = 'reject' | 'fallback';
export type PluginStoreAuthType = 'none' | 'bearer' | 'basic' | 'header' | 'github-token';
export type PluginStoreAuthApplyTo = 'registry' | 'metadata' | 'artifact';
export type PayloadParamValidationErrorCode =
  'payload_invalid_number' | 'payload_invalid_boolean' | 'payload_invalid_json';

export type OauthEndpointOverrideEntry = {
  id: string;
  provider: string;
  apiBaseUrl: string;
  authorizeUrl: string;
  tokenUrl: string;
  refreshUrl: string;
  userinfoUrl: string;
  deviceAuthorizeUrl: string;
};

export type CodexLiveICEServerDraft = {
  id: string;
  urlsText: string;
  username: string;
  credential: string;
};

export type VisualConfigFieldPath =
  | 'maxRequestBodyBytes'
  | 'tlsHandshakeTimeoutSeconds'
  | 'modelCatalog'
  | 'codexModelCatalog'
  | 'devinModelCatalog'
  | 'serverId'
  | 'oauthErrorRules'
  | 'trustedProxies'
  | 'discoveryServiceType'
  | 'transientErrorCooldownSeconds'
  | 'slowResponseCooldownEnabled'
  | 'slowResponseCooldownThresholdSeconds'
  | 'slowResponseCooldownSeconds'
  | 'slowResponseCooldownSkipSingleCandidate'
  | 'videoResultAuthCacheTTL'
  | 'claudeHeaderTimezone'
  | 'codexStreamBootstrapTimeout'
  | 'antigravityConnectionPoolIdleTimeout'
  | 'antigravityConnectionPoolMaxIdleConnsPerHost'
  | 'codexLiveMediaRelayMaxSessions'
  | 'codexLiveMediaRelayPublicIP'
  | 'codexLiveMediaRelayUDPPortMin'
  | 'codexLiveMediaRelayUDPPortMax'
  | 'codexLiveMediaRelayICEServers'
  | 'kiroMaxInflight'
  | 'responseHeaderTimeoutSeconds'
  | 'port'
  | 'errorLogsMaxFiles'
  | 'logsMaxTotalSizeMb'
  | 'redisUsageQueueRetentionSeconds'
  | 'requestRetry'
  | 'maxRetryCredentials'
  | 'maxRetryInterval'
  | 'authAutoRefreshWorkers'
  | 'claudeWarmupMaxTokens'
  | 'claudeWarmupTimezone'
  | 'claudeWarmupJitter'
  | 'resetCreditAutoUseBeforeExpiry'
  | 'claudeGuardQueueTimeoutSeconds'
  | 'claudeGuardOrgMaxConcurrency'
  | 'claudeGuardOrgMaxRequestsPerMinute'
  | 'claudeGuardOrgMaxTokensPerMinute'
  | 'claudeGuardApiKeyMaxConcurrency'
  | 'claudeGuardApiKeyMaxRequestsPerMinute'
  | 'claudeGuardApiKeyMaxTokensPerMinute'
  | 'streaming.keepaliveSeconds'
  | 'streaming.bootstrapRetries'
  | 'streaming.nonstreamKeepaliveInterval';

export type VisualConfigValidationErrorCode =
  | 'invalid_catalog_source'
  | 'invalid_server_id'
  | 'invalid_oauth_error_rules'
  | 'invalid_trusted_proxies'
  | 'invalid_discovery_service_type'
  | 'invalid_duration'
  | 'positive_duration'
  | 'invalid_timezone'
  | 'invalid_ip'
  | 'udp_port_pair'
  | 'udp_port_capacity'
  | 'invalid_ice_servers'
  | 'integer_range_0_65535'
  | 'port_range'
  | 'integer'
  | 'unsafe_integer_use_source'
  | 'non_negative_integer'
  | 'integer_range_1_3600';

export type BillingClass = 'metered' | 'per-request';

export type TokenThresholdRule = {
	id: string;
	modelPattern: string;
	minTokens?: string;
	maxTokens?: string;
	billingClass: BillingClass;
	enabled: boolean;
};

export type ModelTimeGateMode = 'exclude' | 'allow';

export type ModelTimeGate = {
	id: string;
	name: string;
	schedule: string;
	duration: string;
	provider: string;
	authId: string;
	mode: ModelTimeGateMode;
	models: string;
	enabled: boolean;
};

export type VisualConfigValidationErrors = Partial<
  Record<VisualConfigFieldPath, VisualConfigValidationErrorCode>
>;

export type PayloadParamEntry = {
  id: string;
  path: string;
  valueType: PayloadParamValueType;
  value: string;
};

export type PayloadHeaderEntry = {
  id: string;
  name: string;
  value: string;
};

export type PayloadModelEntry = {
  id: string;
  name: string;
  protocol?: string;
  fromProtocol?: string;
  headers?: PayloadHeaderEntry[];
  match?: PayloadParamEntry[];
  notMatch?: PayloadParamEntry[];
  exist?: string[];
  notExist?: string[];
};

export type PayloadRule = {
  id: string;
  models: PayloadModelEntry[];
  params: PayloadParamEntry[];
};

export const PAYLOAD_REPLACE_ROLES = ['user', 'system', 'developer'] as const;

export function isPayloadReplaceRole(value: string): boolean {
  return PAYLOAD_REPLACE_ROLES.some((role) => role === value);
}

export type PayloadReplaceRule = {
  id: string;
  models: PayloadRule['models'];
  /** Paths select path mode when present, even if the draft list is empty. */
  target: { role: string; all: boolean; positions: string; paths?: string[] };
  replacements: { id: string; from: string; to: string; regex?: boolean }[];
  /** Malformed source shape; clear explicitly after repairing the draft. */
  invalid?: boolean;
};

export type PayloadFilterRule = {
  id: string;
  models: PayloadModelEntry[];
  params: string[];
};

export type APIKeyBlacklistEntry = {
  ip: string;
  failureCount: number;
  lastFailureAt?: string;
  blockedUntil?: string;
  remainingBlockSeconds: number;
};

export interface StreamingConfig {
  keepaliveSeconds: string;
  bootstrapRetries: string;
  nonstreamKeepaliveInterval: string;
}

export type PluginStoreAuthRule = {
  id: string;
  match: string;
  applyTo: PluginStoreAuthApplyTo[];
  type: PluginStoreAuthType;
  tokenEnv: string;
  usernameEnv: string;
  passwordEnv: string;
  headerName: string;
  headerValueEnv: string;
  allowInsecure: boolean;
};

import {
  DEFAULT_KEEPER_EXPORT_VISUAL_VALUES,
  type KeeperExportVisualValues,
} from './keeperExportVisual';

/** UI draft keys; YAML persistence uses the v8 tree, not these flattened names. */
export type VisualConfigValues = {
  keeperExport: KeeperExportVisualValues;
  oauthErrorRules: OAuthChannelRules[];
  serverId: string;
  githubToken: string;
  trustedProxies: string[];
  discoveryEnabled: boolean;
  discoveryServiceName: string;
  discoveryServiceType: string;
  discoverySubtypes: string[];
  discoveryInterfacesInclude: string[];
  discoveryInterfacesExclude: string[];
  discoveryAuthRequired: boolean;

  maxRequestBodyBytes: string;
  tlsHandshakeTimeoutSeconds: string;
  sendKeepaliveBeforeFt: boolean;
  modelCatalog: string;
  codexModelCatalog: string;
  googleUltraClientId: string;
  googleUltraClientSecret: string;
  googleUltraClientVersion: string;
  devinModelCatalog: string;
  routingSessionAffinitySubagents: boolean;
  saveCooldownStatus: boolean;
  transientErrorCooldownSeconds: string;
  slowResponseCooldownEnabled: boolean;
  slowResponseCooldownThresholdSeconds: string;
  slowResponseCooldownSeconds: string;
  slowResponseCooldownSkipSingleCandidate: boolean;
  videoResultAuthCacheTTL: string;
  claudeHeaderTimezone: string;
  claudeModelLevelCooling: boolean;
  claudeDisableCloakMode: boolean;
  claudeCodeDisableCloakingModelList: boolean;
  codexDisableCloaking: boolean;
  codexModelLevelCooling: boolean;
  codexStreamBootstrapBuffering: boolean;
  codexStreamBootstrapTimeout: string;
  codexOptimizeMultiAgentV2: boolean;
  codexOrphanDelegationCompatibility: boolean;
  codexResponseSteering: boolean;
  antigravityConnectionPoolEnabled: boolean;
  antigravityConnectionPoolIdleTimeout: string;
  antigravityConnectionPoolMaxIdleConnsPerHost: string;
  xaiInjectXSearch: boolean;
  codexLiveMediaRelayEnabled: boolean;
  codexLiveMediaRelayMaxSessions: string;
  codexLiveMediaRelayDisablePrivateRemoteIPs: boolean;
  codexLiveMediaRelayPublicIP: string;
  codexLiveMediaRelayUDPPortMin: string;
  codexLiveMediaRelayUDPPortMax: string;
  codexLiveMediaRelayICEServers: CodexLiveICEServerDraft[];
  host: string;
  port: string;
  tlsEnable: boolean;
  tlsCert: string;
  tlsKey: string;
  rmAllowRemote: boolean;
  rmSecretKey: string;
  rmDisableControlPanel: boolean;
  rmDisableAutoUpdatePanel: boolean;
  rmPanelRepo: string;
  authDir: string;
  /** Client authentication keys at access.api-keys (never the upstream api-keys map). */
  apiKeysText: string;
  apiKeyModelWhitelists: Record<string, string[]>;
  pluginsEnabled: boolean;
  pluginStoreSources: string[];
  pluginStoreAuth: PluginStoreAuthRule[];
  debug: boolean;
  commercialMode: boolean;
  loggingToFile: boolean;
  logsMaxTotalSizeMb: string;
  errorLogsMaxFiles: string;
  usageStatisticsEnabled: boolean;
  redisUsageQueueRetentionSeconds: string;
  proxyUrl: string;
  forceModelPrefix: boolean;
  passthroughHeaders: boolean;
  requestRetry: string;
  maxRetryCredentials: string;
  maxRetryInterval: string;
  disableCooling: boolean;
  disableImageGeneration: DisableImageGenerationMode;
  gptImage2BaseModel: string;
  authAutoRefreshWorkers: string;
  /** Fork-only legacy quota switches; absent from a v8-only document. */
  quotaSwitchProject?: boolean;
  quotaSwitchPreviewModel?: boolean;
  /** OAuth-only: oauth.providers.antigravity.antigravity-credits. */
  quotaAntigravityCredits: boolean;
  /** Fork-only root claude-warmup: scheduled Claude OAuth warmup. Empty strings use backend defaults. */
  claudeWarmupEnabled: boolean;
  claudeWarmupSchedule: string;
  claudeWarmupTimezone: string;
  claudeWarmupModel: string;
  claudeWarmupMaxTokens: string;
  claudeWarmupJitter: string;
  resetCreditAutoUseClaude: boolean;
  resetCreditAutoUseCodex: boolean;
  resetCreditAutoUseBeforeExpiry: string;
  claudeGuardEnabled: boolean;
  claudeGuardMode: ClaudeGuardMode;
  claudeGuardOnExceed: ClaudeGuardOnExceed;
  claudeGuardQueueTimeoutSeconds: string;
  claudeGuardOrgMaxConcurrency: string;
  claudeGuardOrgMaxRequestsPerMinute: string;
  claudeGuardOrgMaxTokensPerMinute: string;
  claudeGuardApiKeyMaxConcurrency: string;
  claudeGuardApiKeyMaxRequestsPerMinute: string;
  claudeGuardApiKeyMaxTokensPerMinute: string;
  routingSessionAffinityRebindOn: 'any' | 'quota' | 'never';
  routingSessionAffinityRebindOnModels: string[];
  routingStrategy: RoutingStrategy;
  routingMode: 'provider-based' | 'key-based';
  tokenThresholdRules: TokenThresholdRule[];
  modelTimeGates: ModelTimeGate[];
  fallbackModels: Record<string, string>;
  fallbackChain: string[];
  fallbackMaxDepth: string;
  fallbackAllowedModels: string[];
  routingSessionAffinityPromotePriority: boolean;
  antigravityPrimaryHandoff: boolean;
  incognitoBrowser: boolean;
  clineFreeModelsOnly: boolean;
  kiroPreferredEndpoint: string;
  kiroProxyUrls: string[];
  kiroMaxInflight: string;
  responseHeaderTimeoutSeconds: string;
  detailedApiErrorBodyLogFormat: '' | 'full' | 'summary';
  routingSessionAffinity: boolean;
  routingSessionAffinityTTL: string;
  wsAuth: boolean;
  apiKeyIpBlacklistFailureThreshold: string;
  apiKeyIpBlacklistFailureWindow: string;
  apiKeyIpBlacklistBlockDuration: string;
  antigravitySensitiveWordsReplace: Record<string, string>;
  devinSensitiveWordsReplace: Record<string, string>;
  antigravitySensitivePatternsReplace: { pattern: string; replacement: string }[];
  devinSensitivePatternsReplace: { pattern: string; replacement: string }[];
  antigravitySensitiveWords: string[];
  devinSensitiveWords: string[];
  antigravitySignatureCacheEnabled: boolean;
  antigravitySignatureBypassStrict: boolean;
  claudeHeaderUserAgent: string;
  claudeHeaderPackageVersion: string;
  claudeHeaderRuntimeVersion: string;
  claudeHeaderOs: string;
  claudeHeaderArch: string;
  claudeHeaderTimeout: string;
  claudeHeaderStabilizeDeviceProfile: boolean;
  codexHeaderUserAgent: string;
  codexHeaderBetaFeatures: string;
  payloadDefaultRules: PayloadRule[];
  payloadDefaultRawRules: PayloadRule[];
  payloadOverrideRules: PayloadRule[];
  payloadOverrideRawRules: PayloadRule[];
  payloadFilterRules: PayloadFilterRule[];
  payloadReplaceRules: PayloadReplaceRule[];
  streaming: StreamingConfig;
  oauthEndpointOverrides: OauthEndpointOverrideEntry[];
};

export const makeClientId = () => {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
};

export const DEFAULT_VISUAL_VALUES: VisualConfigValues = {
  keeperExport: DEFAULT_KEEPER_EXPORT_VISUAL_VALUES,
  oauthErrorRules: [],
  serverId: '',
  githubToken: '',
  trustedProxies: [],
  discoveryEnabled: false,
  discoveryServiceName: '',
  discoveryServiceType: '',
  discoverySubtypes: [],
  discoveryInterfacesInclude: [],
  discoveryInterfacesExclude: [],
  discoveryAuthRequired: true,

  maxRequestBodyBytes: '',
  tlsHandshakeTimeoutSeconds: '',
  sendKeepaliveBeforeFt: false,
  modelCatalog: '',
  codexModelCatalog: '',
  googleUltraClientId: '',
  googleUltraClientSecret: '',
  googleUltraClientVersion: '',
  devinModelCatalog: '',
  routingSessionAffinitySubagents: true,
  saveCooldownStatus: false,
  transientErrorCooldownSeconds: '',
  slowResponseCooldownEnabled: false,
  slowResponseCooldownThresholdSeconds: '',
  slowResponseCooldownSeconds: '',
  slowResponseCooldownSkipSingleCandidate: true,
  videoResultAuthCacheTTL: '',
  claudeHeaderTimezone: '',
  claudeModelLevelCooling: false,
  claudeDisableCloakMode: false,
  claudeCodeDisableCloakingModelList: false,
  codexDisableCloaking: false,
  codexModelLevelCooling: false,
  codexStreamBootstrapBuffering: false,
  codexStreamBootstrapTimeout: '',
  codexOptimizeMultiAgentV2: false,
  codexOrphanDelegationCompatibility: false,
  codexResponseSteering: false,
  antigravityConnectionPoolEnabled: false,
  antigravityConnectionPoolIdleTimeout: '',
  antigravityConnectionPoolMaxIdleConnsPerHost: '',
  xaiInjectXSearch: false,
  codexLiveMediaRelayEnabled: false,
  codexLiveMediaRelayMaxSessions: '',
  codexLiveMediaRelayDisablePrivateRemoteIPs: false,
  codexLiveMediaRelayPublicIP: '',
  codexLiveMediaRelayUDPPortMin: '',
  codexLiveMediaRelayUDPPortMax: '',
  codexLiveMediaRelayICEServers: [],
  host: '',
  port: '',
  tlsEnable: false,
  tlsCert: '',
  tlsKey: '',
  rmAllowRemote: false,
  rmSecretKey: '',
  rmDisableControlPanel: false,
  rmDisableAutoUpdatePanel: false,
  rmPanelRepo: '',
  authDir: '',
  apiKeysText: '',
  apiKeyModelWhitelists: {},
  pluginsEnabled: false,
  pluginStoreSources: [],
  pluginStoreAuth: [],
  debug: false,
  commercialMode: false,
  loggingToFile: false,
  logsMaxTotalSizeMb: '',
  errorLogsMaxFiles: '',
  usageStatisticsEnabled: false,
  redisUsageQueueRetentionSeconds: '',
  proxyUrl: '',
  forceModelPrefix: false,
  passthroughHeaders: false,
  requestRetry: '',
  maxRetryCredentials: '',
  maxRetryInterval: '',
  disableCooling: false,
  disableImageGeneration: 'false',
  gptImage2BaseModel: '',
  authAutoRefreshWorkers: '',
  quotaAntigravityCredits: false,
  claudeWarmupEnabled: false,
  claudeWarmupSchedule: '',
  claudeWarmupTimezone: '',
  claudeWarmupModel: '',
  claudeWarmupMaxTokens: '',
  claudeWarmupJitter: '',
  resetCreditAutoUseClaude: false,
  resetCreditAutoUseCodex: false,
  resetCreditAutoUseBeforeExpiry: '',
  claudeGuardEnabled: false,
  claudeGuardMode: 'observe',
  claudeGuardOnExceed: 'reject',
  claudeGuardQueueTimeoutSeconds: '',
  claudeGuardOrgMaxConcurrency: '',
  claudeGuardOrgMaxRequestsPerMinute: '',
  claudeGuardOrgMaxTokensPerMinute: '',
  claudeGuardApiKeyMaxConcurrency: '',
  claudeGuardApiKeyMaxRequestsPerMinute: '',
  claudeGuardApiKeyMaxTokensPerMinute: '',
  routingSessionAffinityRebindOn: 'any',
  routingSessionAffinityRebindOnModels: [],
  routingStrategy: 'round-robin',
  routingMode: 'provider-based',
  tokenThresholdRules: [],
  modelTimeGates: [],
  fallbackModels: {},
  fallbackChain: [],
  fallbackMaxDepth: '',
  fallbackAllowedModels: [],
  routingSessionAffinityPromotePriority: false,
  antigravityPrimaryHandoff: false,
  incognitoBrowser: false,
  clineFreeModelsOnly: false,
  kiroPreferredEndpoint: '',
  kiroProxyUrls: [],
  kiroMaxInflight: '',
  responseHeaderTimeoutSeconds: '',
  detailedApiErrorBodyLogFormat: '',
  routingSessionAffinity: false,
  routingSessionAffinityTTL: '',
  wsAuth: true,
  apiKeyIpBlacklistFailureThreshold: '',
  apiKeyIpBlacklistFailureWindow: '',
  apiKeyIpBlacklistBlockDuration: '',
  antigravitySensitiveWordsReplace: {},
  devinSensitiveWordsReplace: {},
  antigravitySensitivePatternsReplace: [],
  devinSensitivePatternsReplace: [],
  antigravitySensitiveWords: [],
  devinSensitiveWords: [],
  antigravitySignatureCacheEnabled: true,
  antigravitySignatureBypassStrict: false,
  claudeHeaderUserAgent: '',
  claudeHeaderPackageVersion: '',
  claudeHeaderRuntimeVersion: '',
  claudeHeaderOs: '',
  claudeHeaderArch: '',
  claudeHeaderTimeout: '',
  claudeHeaderStabilizeDeviceProfile: false,
  codexHeaderUserAgent: '',
  codexHeaderBetaFeatures: '',
  payloadDefaultRules: [],
  payloadDefaultRawRules: [],
  payloadOverrideRules: [],
  payloadOverrideRawRules: [],
  payloadFilterRules: [],
  payloadReplaceRules: [],
  streaming: {
    keepaliveSeconds: '',
    bootstrapRetries: '',
    nonstreamKeepaliveInterval: '',
  },
  oauthEndpointOverrides: [],
};
