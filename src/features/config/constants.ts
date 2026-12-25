import type { ComponentType } from 'react';
import {
  IconCode,
  IconKey,
  IconNetwork,
  IconSatellite,
  IconScrollText,
  IconShield,
  IconSlidersHorizontal,
  type IconProps,
} from '@/components/ui/icons';
import type { VisualConfigFieldPath } from '@/types/visualConfig';
import type { VisualSectionId } from './searchIndex';

/** 编辑模式：可视化表单 or YAML 源码。 */
export type ConfigEditorMode = 'visual' | 'source';

/** 顶部 tabs：'common'（常用，原简单模式的继任者）+ 6 个正典分区。 */
export type ConfigTabId = 'common' | VisualSectionId;

export const CONFIG_SECTION_IDS = [
  'connectivity',
  'network',
  'logging',
  'streaming',
  'advanced',
  'payload',
  'keeperExport',
] as const satisfies readonly VisualSectionId[];

export const CONFIG_TAB_IDS: readonly ConfigTabId[] = ['common', ...CONFIG_SECTION_IDS];

/** Locale key of a tab title. The locales store the keeperExport section as `keeper_export`. */
export const sectionTitleKey = (id: ConfigTabId): string =>
  `config_management.visual.sections.${id === 'keeperExport' ? 'keeper_export' : id}.title`;

/** 分区序号（01–06）。常用 tab 是别名视图，不占序号。 */
export const SECTION_INDEX_LABELS: Record<VisualSectionId, string> = {
  connectivity: '01',
  network: '02',
  logging: '03',
  streaming: '04',
  advanced: '05',
  payload: '06',
  keeperExport: '07',
};

export const CONFIG_TAB_ICONS: Record<ConfigTabId, ComponentType<IconProps>> = {
  common: IconSlidersHorizontal,
  connectivity: IconKey,
  network: IconNetwork,
  logging: IconScrollText,
  streaming: IconSatellite,
  advanced: IconShield,
  payload: IconCode,
  keeperExport: IconSlidersHorizontal,
};

/** 常用 tab 的 6 个字段（原简单模式），渲染源与正典分区共享（fields/sharedFields.tsx）。 */
export const COMMON_FIELD_IDS = [
  'host',
  'port',
  'apiKeys',
  'proxyUrl',
  'debug',
  'loggingToFile',
] as const;

/**
 * 每个分区承载的校验字段路径（tab 错误徽章的分桶依据）。
 * payload 的校验不走字段路径，由 hasPayloadValidationErrors 旗标补记。
 */
export const SECTION_VALIDATION_FIELDS: Record<VisualSectionId, readonly VisualConfigFieldPath[]> =
  {
    connectivity: [
      'port',
      'serverId',
      'trustedProxies',
      'discoveryServiceType',
      'maxRequestBodyBytes',
    ],
    network: [
      'tlsHandshakeTimeoutSeconds',
      'requestRetry',
      'maxRetryCredentials',
      'maxRetryInterval',
      'authAutoRefreshWorkers',
      'transientErrorCooldownSeconds',
      'slowResponseCooldownThresholdSeconds',
      'slowResponseCooldownSeconds',
      'videoResultAuthCacheTTL',
    ],
    logging: ['errorLogsMaxFiles', 'logsMaxTotalSizeMb', 'redisUsageQueueRetentionSeconds'],
    streaming: [
      'streaming.keepaliveSeconds',
      'streaming.bootstrapRetries',
      'streaming.nonstreamKeepaliveInterval',
    ],
    advanced: [
      'modelCatalog',
      'codexModelCatalog',
      'devinModelCatalog',
      'claudeHeaderTimezone',
      'claudeWarmupMaxTokens',
      'claudeWarmupTimezone',
      'claudeWarmupJitter',
      'resetCreditAutoUseBeforeExpiry',
      'claudeGuardQueueTimeoutSeconds',
      'claudeGuardOrgMaxConcurrency',
      'claudeGuardOrgMaxRequestsPerMinute',
      'claudeGuardOrgMaxTokensPerMinute',
      'claudeGuardApiKeyMaxConcurrency',
      'claudeGuardApiKeyMaxRequestsPerMinute',
      'claudeGuardApiKeyMaxTokensPerMinute',
      'codexStreamBootstrapTimeout',
      'antigravityConnectionPoolIdleTimeout',
      'antigravityConnectionPoolMaxIdleConnsPerHost',
      'codexLiveMediaRelayMaxSessions',
      'codexLiveMediaRelayPublicIP',
      'codexLiveMediaRelayUDPPortMin',
      'codexLiveMediaRelayUDPPortMax',
      'oauthErrorRules',
      'codexLiveMediaRelayICEServers',
      'kiroMaxInflight',
      'responseHeaderTimeoutSeconds',
    ],
    payload: [],
    keeperExport: [],
  };

/**
 * fieldId → useVisualConfig dirtyFields 的键（= VisualConfigValues 叶值键，streaming 用点号叶）。
 * 与搜索索引一一对应；三方对账由 tests/configFieldParity.test.ts 守护 ——
 * 增删字段时漏改任何一边（索引 / 本表 / 分区 JSX）都会红。
 */
export const FIELD_VALUE_KEYS: Record<string, readonly string[]> = {
  routingSessionAffinityRebindOn: ['routingSessionAffinityRebindOn'],
  routingSessionAffinityRebindOnModels: ['routingSessionAffinityRebindOnModels'],
  maxRequestBodyBytes: ['maxRequestBodyBytes'],
  tlsHandshakeTimeoutSeconds: ['tlsHandshakeTimeoutSeconds'],
  sendKeepaliveBeforeFt: ['sendKeepaliveBeforeFt'],
  modelCatalog: ['modelCatalog'],
  codexModelCatalog: ['codexModelCatalog'],
  googleUltraClientId: ['googleUltraClientId'],
  googleUltraClientSecret: ['googleUltraClientSecret'],
  googleUltraClientVersion: ['googleUltraClientVersion'],
  devinModelCatalog: ['devinModelCatalog'],
  routingSessionAffinitySubagents: ['routingSessionAffinitySubagents'],
  saveCooldownStatus: ['saveCooldownStatus'],
  transientErrorCooldownSeconds: ['transientErrorCooldownSeconds'],
  slowResponseCooldownEnabled: ['slowResponseCooldownEnabled'],
  slowResponseCooldownThresholdSeconds: ['slowResponseCooldownThresholdSeconds'],
  slowResponseCooldownSeconds: ['slowResponseCooldownSeconds'],
  slowResponseCooldownSkipSingleCandidate: ['slowResponseCooldownSkipSingleCandidate'],
  videoResultAuthCacheTTL: ['videoResultAuthCacheTTL'],
  claudeHeaderTimezone: ['claudeHeaderTimezone'],
  claudeModelLevelCooling: ['claudeModelLevelCooling'],
  claudeDisableCloakMode: ['claudeDisableCloakMode'],
  claudeCodeDisableCloakingModelList: ['claudeCodeDisableCloakingModelList'],
  codexDisableCloaking: ['codexDisableCloaking'],
  codexModelLevelCooling: ['codexModelLevelCooling'],
  codexStreamBootstrapBuffering: ['codexStreamBootstrapBuffering'],
  codexStreamBootstrapTimeout: ['codexStreamBootstrapTimeout'],
  codexOptimizeMultiAgentV2: ['codexOptimizeMultiAgentV2'],
  codexOrphanDelegationCompatibility: ['codexOrphanDelegationCompatibility'],
  codexResponseSteering: ['codexResponseSteering'],
  antigravityConnectionPoolEnabled: ['antigravityConnectionPoolEnabled'],
  antigravityConnectionPoolIdleTimeout: ['antigravityConnectionPoolIdleTimeout'],
  antigravityConnectionPoolMaxIdleConnsPerHost: ['antigravityConnectionPoolMaxIdleConnsPerHost'],
  xaiInjectXSearch: ['xaiInjectXSearch'],
  codexLiveMediaRelayEnabled: ['codexLiveMediaRelayEnabled'],
  codexLiveMediaRelayMaxSessions: ['codexLiveMediaRelayMaxSessions'],
  codexLiveMediaRelayDisablePrivateRemoteIPs: ['codexLiveMediaRelayDisablePrivateRemoteIPs'],
  codexLiveMediaRelayPublicIP: ['codexLiveMediaRelayPublicIP'],
  codexLiveMediaRelayUDPPortMin: ['codexLiveMediaRelayUDPPortMin'],
  codexLiveMediaRelayUDPPortMax: ['codexLiveMediaRelayUDPPortMax'],
  codexLiveMediaRelayICEServers: ['codexLiveMediaRelayICEServers'],

  // ── connectivity ──────────────────────────────────────────────────────────
  githubToken: ['githubToken'],
  serverId: ['serverId'],
  oauthErrorRules: ['oauthErrorRules'],
  trustedProxies: ['trustedProxies'],
  discoveryEnabled: ['discoveryEnabled'],
  discoveryServiceName: ['discoveryServiceName'],
  discoveryServiceType: ['discoveryServiceType'],
  discoverySubtypes: ['discoverySubtypes'],
  discoveryInterfacesInclude: ['discoveryInterfacesInclude'],
  discoveryInterfacesExclude: ['discoveryInterfacesExclude'],
  discoveryAuthRequired: ['discoveryAuthRequired'],
  host: ['host'],
  port: ['port'],
  authDir: ['authDir'],
  apiKeys: ['apiKeysText', 'apiKeyModelWhitelists'],
  apiKeyIpBlacklist: [
    'apiKeyIpBlacklistFailureThreshold',
    'apiKeyIpBlacklistFailureWindow',
    'apiKeyIpBlacklistBlockDuration',
  ],
  tlsEnable: ['tlsEnable'],
  tlsCert: ['tlsCert'],
  tlsKey: ['tlsKey'],
  rmAllowRemote: ['rmAllowRemote'],
  rmDisableControlPanel: ['rmDisableControlPanel'],
  rmDisableAutoUpdatePanel: ['rmDisableAutoUpdatePanel'],
  rmSecretKey: ['rmSecretKey'],
  rmPanelRepo: ['rmPanelRepo'],
  // ── network ───────────────────────────────────────────────────────────────
  proxyUrl: ['proxyUrl'],
  requestRetry: ['requestRetry'],
  maxRetryCredentials: ['maxRetryCredentials'],
  maxRetryInterval: ['maxRetryInterval'],
  authAutoRefreshWorkers: ['authAutoRefreshWorkers'],
  routingStrategy: ['routingStrategy'],
  routingMode: ['routingMode'],
  tokenThresholdRules: ['tokenThresholdRules'],
  modelTimeGates: ['modelTimeGates'],
  fallbackModels: ['fallbackModels'],
  fallbackChain: ['fallbackChain'],
  fallbackMaxDepth: ['fallbackMaxDepth'],
  fallbackAllowedModels: ['fallbackAllowedModels'],
  routingSessionAffinityPromotePriority: ['routingSessionAffinityPromotePriority'],
  antigravityPrimaryHandoff: ['antigravityPrimaryHandoff'],
  incognitoBrowser: ['incognitoBrowser'],
  clineFreeModelsOnly: ['clineFreeModelsOnly'],
  kiroPreferredEndpoint: ['kiroPreferredEndpoint'],
  kiroProxyUrls: ['kiroProxyUrls'],
  kiroMaxInflight: ['kiroMaxInflight'],
  responseHeaderTimeoutSeconds: ['responseHeaderTimeoutSeconds'],
  detailedApiErrorBodyLogFormat: ['detailedApiErrorBodyLogFormat'],
  oauthEndpointOverrides: ['oauthEndpointOverrides'],
  disableImageGeneration: ['disableImageGeneration'],
  gptImage2BaseModel: ['gptImage2BaseModel'],
  routingSessionAffinityTTL: ['routingSessionAffinityTTL'],
  forceModelPrefix: ['forceModelPrefix'],
  passthroughHeaders: ['passthroughHeaders'],
  disableCooling: ['disableCooling'],
  routingSessionAffinity: ['routingSessionAffinity'],
  wsAuth: ['wsAuth'],
  // ── logging ───────────────────────────────────────────────────────────────
  debug: ['debug'],
  commercialMode: ['commercialMode'],
  loggingToFile: ['loggingToFile'],
  logsMaxTotalSizeMb: ['logsMaxTotalSizeMb'],
  errorLogsMaxFiles: ['errorLogsMaxFiles'],
  redisUsageQueueRetentionSeconds: ['redisUsageQueueRetentionSeconds'],
  usageStatisticsEnabled: ['usageStatisticsEnabled'],
  // ── streaming ─────────────────────────────────────────────────────────────
  streamingKeepaliveSeconds: ['streaming.keepaliveSeconds'],
  streamingBootstrapRetries: ['streaming.bootstrapRetries'],
  streamingNonstreamKeepalive: ['streaming.nonstreamKeepaliveInterval'],
  // ── advanced ──────────────────────────────────────────────────────────────
  quotaAntigravityCredits: ['quotaAntigravityCredits'],
  claudeWarmupEnabled: ['claudeWarmupEnabled'],
  claudeWarmupSchedule: ['claudeWarmupSchedule'],
  claudeWarmupTimezone: ['claudeWarmupTimezone'],
  claudeWarmupModel: ['claudeWarmupModel'],
  claudeWarmupMaxTokens: ['claudeWarmupMaxTokens'],
  claudeWarmupJitter: ['claudeWarmupJitter'],
  resetCreditAutoUseClaude: ['resetCreditAutoUseClaude'],
  resetCreditAutoUseCodex: ['resetCreditAutoUseCodex'],
  resetCreditAutoUseBeforeExpiry: ['resetCreditAutoUseBeforeExpiry'],
  claudeGuardEnabled: ['claudeGuardEnabled'],
  claudeGuardMode: ['claudeGuardMode'],
  claudeGuardOnExceed: ['claudeGuardOnExceed'],
  claudeGuardQueueTimeoutSeconds: ['claudeGuardQueueTimeoutSeconds'],
  claudeGuardOrgMaxConcurrency: ['claudeGuardOrgMaxConcurrency'],
  claudeGuardOrgMaxRequestsPerMinute: ['claudeGuardOrgMaxRequestsPerMinute'],
  claudeGuardOrgMaxTokensPerMinute: ['claudeGuardOrgMaxTokensPerMinute'],
  claudeGuardApiKeyMaxConcurrency: ['claudeGuardApiKeyMaxConcurrency'],
  claudeGuardApiKeyMaxRequestsPerMinute: ['claudeGuardApiKeyMaxRequestsPerMinute'],
  claudeGuardApiKeyMaxTokensPerMinute: ['claudeGuardApiKeyMaxTokensPerMinute'],
  pluginsEnabled: ['pluginsEnabled'],
  pluginStoreSources: ['pluginStoreSources'],
  pluginStoreAuth: ['pluginStoreAuth'],
  keeperExportEnabled: ['keeperExport'],
  keeperDelivery: ['keeperExport'],
  keeperMetadata: ['keeperExport'],
  keeperPrivacy: ['keeperExport'],
  keeperTokenEnv: ['keeperExport'],
  keeperOutbox: ['keeperExport'],
  keeperBacklog: ['keeperExport'],
  keeperUrl: ['keeperExport'],
  antigravitySensitiveWordsReplace: ['antigravitySensitiveWordsReplace'],
  antigravitySensitivePatternsReplace: ['antigravitySensitivePatternsReplace'],
  devinSensitiveWordsReplace: ['devinSensitiveWordsReplace'],
  devinSensitivePatternsReplace: ['devinSensitivePatternsReplace'],
  antigravitySensitiveWords: ['antigravitySensitiveWords'],
  devinSensitiveWords: ['devinSensitiveWords'],
  antigravitySignatureCacheEnabled: ['antigravitySignatureCacheEnabled'],
  antigravitySignatureBypassStrict: ['antigravitySignatureBypassStrict'],
  claudeHeaderUserAgent: ['claudeHeaderUserAgent'],
  claudeHeaderPackageVersion: ['claudeHeaderPackageVersion'],
  claudeHeaderRuntimeVersion: ['claudeHeaderRuntimeVersion'],
  claudeHeaderOs: ['claudeHeaderOs'],
  claudeHeaderArch: ['claudeHeaderArch'],
  claudeHeaderTimeout: ['claudeHeaderTimeout'],
  claudeHeaderStabilizeDeviceProfile: ['claudeHeaderStabilizeDeviceProfile'],
  codexHeaderUserAgent: ['codexHeaderUserAgent'],
  codexHeaderBetaFeatures: ['codexHeaderBetaFeatures'],
  // ── payload ───────────────────────────────────────────────────────────────
  payloadDefaultRules: ['payloadDefaultRules'],
  payloadDefaultRawRules: ['payloadDefaultRawRules'],
  payloadOverrideRules: ['payloadOverrideRules'],
  payloadOverrideRawRules: ['payloadOverrideRawRules'],
  payloadFilterRules: ['payloadFilterRules'],
  payloadReplaceRules: ['payloadReplaceRules'],
};

/** tab / tabpanel 的 DOM id：单点定义，ConfigTabs 与页面侧面板用同一函数生成 aria 关联。 */
export const configTabDomId = (id: ConfigTabId) => `config-tab-${id}`;
export const configPanelDomId = (id: ConfigTabId) => `config-panel-${id}`;

/** localStorage 键：mode 沿用旧键（'visual' | 'source' 值域不变）；section 为新键。 */
export const CONFIG_MODE_STORAGE_KEY = 'config-management:tab';
export const CONFIG_SECTION_STORAGE_KEY = 'config-management:section';
/** 旧「简单/完整」双模式的持久化键，模式轴已删除；挂载时清理。 */
export const LEGACY_EDITOR_MODE_STORAGE_KEY = 'config-management:editor-mode';
