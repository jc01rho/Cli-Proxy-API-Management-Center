// Search index for the visual config editor's global "jump to field" search.
//
// IMPORTANT: this index is maintained by hand and is NOT what drives field
// rendering — it only powers search. When you add, remove, or move a field in
// VisualConfigEditor.tsx, update the matching entry here (and wrap the field's
// JSX in <FieldAnchor fieldId="..."> using the same `fieldId`).

export type VisualSectionId =
  'connectivity' | 'network' | 'logging' | 'quota' | 'streaming' | 'advanced' | 'payload' | 'keeperExport';

export interface ConfigFieldSearchEntry {
  /** Stable anchor id; matches FieldAnchor's `fieldId` and the rendered DOM id. */
  fieldId: string;
  sectionId: VisualSectionId;
  /** i18n key resolved with t() at search time so matching follows the active language. */
  labelKey: string;
  /** Optional secondary i18n key shown next to the label to disambiguate duplicates
   *  (e.g. Claude vs Codex "User-Agent"). Also searchable. */
  qualifierKey?: string;
  /** Optional hint i18n key — searchable but not shown in results. */
  hintKey?: string;
  /** Backend YAML key aliases, e.g. ['proxy-url']. Static strings (language-agnostic). */
  yamlKeys?: string[];
  /** Extra synonyms to match against (language-agnostic, lowercase). */
  keywords?: string[];
  /** Stable order for exact domain queries whose translated labels vary by locale. */
  searchOrder?: number;
}

/** DOM id for a field anchor — kept in one place so the index and the anchors agree. */
export const configFieldDomId = (fieldId: string) => `cfg-field-${fieldId}`;

type Translate = (key: string) => string;

// Compact helper: every label/hint key lives under config_management.visual.
const L = (key: string) => `config_management.visual.${key}`;

export const CONFIG_FIELD_SEARCH_INDEX: ConfigFieldSearchEntry[] = [
  // ── connectivity ──────────────────────────────────────────────────────────
  {
    fieldId: 'host',
    sectionId: 'connectivity',
    labelKey: L('sections.server.host'),
    yamlKeys: ['host'],
  },
  {
    fieldId: 'port',
    sectionId: 'connectivity',
    labelKey: L('sections.server.port'),
    yamlKeys: ['port'],
  },
  {
    fieldId: 'authDir',
    sectionId: 'connectivity',
    labelKey: L('sections.auth.auth_dir'),
    hintKey: L('sections.auth.auth_dir_hint'),
    yamlKeys: ['auth-dir'],
  },
  {
    fieldId: 'apiKeys',
    sectionId: 'connectivity',
    labelKey: L('api_keys.label'),
    yamlKeys: ['api-keys', 'api-key-model-whitelists'],
    keywords: ['api key', 'apikey', 'token'],
  },
  {
    fieldId: 'tlsEnable',
    sectionId: 'connectivity',
    labelKey: L('sections.tls.enable'),
    hintKey: L('sections.tls.enable_desc'),
    yamlKeys: ['tls'],
    keywords: ['tls', 'ssl', 'https'],
  },
  {
    fieldId: 'tlsCert',
    sectionId: 'connectivity',
    labelKey: L('sections.tls.cert'),
    yamlKeys: ['tls', 'cert'],
    keywords: ['tls', 'ssl', 'certificate'],
  },
  {
    fieldId: 'tlsKey',
    sectionId: 'connectivity',
    labelKey: L('sections.tls.key'),
    yamlKeys: ['tls', 'key'],
    keywords: ['tls', 'ssl', 'private key'],
  },
  {
    fieldId: 'rmAllowRemote',
    sectionId: 'connectivity',
    labelKey: L('sections.remote.allow_remote'),
    hintKey: L('sections.remote.allow_remote_desc'),
    yamlKeys: ['remote-management', 'allow-remote'],
  },
  {
    fieldId: 'rmDisableControlPanel',
    sectionId: 'connectivity',
    labelKey: L('sections.remote.disable_panel'),
    yamlKeys: ['remote-management', 'disable-control-panel'],
  },
  {
    fieldId: 'rmDisableAutoUpdatePanel',
    sectionId: 'connectivity',
    labelKey: L('sections.remote.disable_auto_update_panel'),
    yamlKeys: ['remote-management', 'disable-auto-update-panel'],
  },
  {
    fieldId: 'rmSecretKey',
    sectionId: 'connectivity',
    labelKey: L('sections.remote.secret_key'),
    yamlKeys: ['remote-management', 'secret-key'],
  },
  {
    fieldId: 'rmPanelRepo',
    sectionId: 'connectivity',
    labelKey: L('sections.remote.panel_repo'),
    yamlKeys: ['remote-management', 'panel-github-repository'],
  },
  // ── network ───────────────────────────────────────────────────────────────
  {
    fieldId: 'proxyUrl',
    sectionId: 'network',
    labelKey: L('sections.network.proxy_url'),
    yamlKeys: ['proxy-url'],
  },
  {
    fieldId: 'requestRetry',
    sectionId: 'network',
    labelKey: L('sections.network.request_retry'),
    yamlKeys: ['request-retry'],
  },
  {
    fieldId: 'maxRetryCredentials',
    sectionId: 'network',
    labelKey: L('sections.network.max_retry_credentials'),
    hintKey: L('sections.network.max_retry_credentials_hint'),
    yamlKeys: ['max-retry-credentials'],
  },
  {
    fieldId: 'maxRetryInterval',
    sectionId: 'network',
    labelKey: L('sections.network.max_retry_interval'),
    yamlKeys: ['max-retry-interval'],
  },
  {
    fieldId: 'authAutoRefreshWorkers',
    sectionId: 'network',
    labelKey: L('sections.network.auth_auto_refresh_workers'),
    hintKey: L('sections.network.auth_auto_refresh_workers_hint'),
    yamlKeys: ['auth-auto-refresh-workers'],
  },
  {
    fieldId: 'routingStrategy',
    sectionId: 'network',
    labelKey: L('sections.network.routing_strategy'),
    hintKey: L('sections.network.routing_strategy_hint'),
    yamlKeys: ['routing', 'strategy'],
    keywords: ['round-robin', 'weighted-round-robin', 'wrr', 'fill-first'],
  },
  {
    fieldId: 'disableImageGeneration',
    sectionId: 'network',
    labelKey: L('sections.network.disable_image_generation'),
    hintKey: L('sections.network.disable_image_generation_hint'),
    yamlKeys: ['disable-image-generation'],
    keywords: ['false', 'true', 'chat', 'passthrough'],
  },
  {
    fieldId: 'gptImage2BaseModel',
    sectionId: 'network',
    labelKey: L('sections.network.gpt_image_2_base_model'),
    hintKey: L('sections.network.gpt_image_2_base_model_hint'),
    yamlKeys: ['gpt-image-2-base-model'],
  },
  {
    fieldId: 'routingSessionAffinityTTL',
    sectionId: 'network',
    labelKey: L('sections.network.session_affinity_ttl'),
    yamlKeys: ['routing', 'session-affinity-ttl'],
  },
  {
    fieldId: 'forceModelPrefix',
    sectionId: 'network',
    labelKey: L('sections.network.force_model_prefix'),
    hintKey: L('sections.network.force_model_prefix_desc'),
    yamlKeys: ['force-model-prefix'],
  },
  {
    fieldId: 'passthroughHeaders',
    sectionId: 'network',
    labelKey: L('sections.network.passthrough_headers'),
    hintKey: L('sections.network.passthrough_headers_desc'),
    yamlKeys: ['passthrough-headers'],
  },
  {
    fieldId: 'disableCooling',
    sectionId: 'network',
    labelKey: L('sections.network.disable_cooling'),
    hintKey: L('sections.network.disable_cooling_desc'),
    yamlKeys: ['disable-cooling'],
  },
  {
    fieldId: 'routingSessionAffinity',
    sectionId: 'network',
    labelKey: L('sections.network.session_affinity'),
    yamlKeys: ['routing', 'session-affinity'],
  },
  {
    fieldId: 'wsAuth',
    sectionId: 'network',
    labelKey: L('sections.network.ws_auth'),
    hintKey: L('sections.network.ws_auth_desc'),
    yamlKeys: ['ws-auth'],
    keywords: ['websocket'],
  },
  // ── logging ───────────────────────────────────────────────────────────────
  {
    fieldId: 'debug',
    sectionId: 'logging',
    labelKey: L('sections.system.debug'),
    hintKey: L('sections.system.debug_desc'),
    yamlKeys: ['debug'],
  },
  {
    fieldId: 'commercialMode',
    sectionId: 'logging',
    labelKey: L('sections.system.commercial_mode'),
    hintKey: L('sections.system.commercial_mode_desc'),
    yamlKeys: ['commercial-mode'],
  },
  {
    fieldId: 'loggingToFile',
    sectionId: 'logging',
    labelKey: L('sections.system.logging_to_file'),
    hintKey: L('sections.system.logging_to_file_desc'),
    yamlKeys: ['logging-to-file'],
  },
  {
    fieldId: 'logsMaxTotalSizeMb',
    sectionId: 'logging',
    labelKey: L('sections.system.logs_max_size'),
    yamlKeys: ['logs-max-total-size-mb'],
  },
  {
    fieldId: 'errorLogsMaxFiles',
    sectionId: 'logging',
    labelKey: L('sections.system.error_logs_max_files'),
    yamlKeys: ['error-logs-max-files'],
  },
  {
    fieldId: 'redisUsageQueueRetentionSeconds',
    sectionId: 'logging',
    labelKey: L('sections.system.redis_usage_retention'),
    hintKey: L('sections.system.redis_usage_retention_hint'),
    yamlKeys: ['redis-usage-queue-retention-seconds'],
  },
  {
    fieldId: 'usageStatisticsEnabled',
    sectionId: 'logging',
    labelKey: L('sections.system.usage_statistics_enabled'),
    hintKey: L('sections.system.usage_statistics_enabled_desc'),
    yamlKeys: ['usage-statistics-enabled'],
  },
  // ── quota ─────────────────────────────────────────────────────────────────
  {
    fieldId: 'quotaSwitchProject',
    sectionId: 'quota',
    labelKey: L('sections.quota.switch_project'),
    hintKey: L('sections.quota.switch_project_desc'),
    yamlKeys: ['quota-exceeded', 'switch-project'],
  },
  {
    fieldId: 'quotaSwitchPreviewModel',
    sectionId: 'quota',
    labelKey: L('sections.quota.switch_preview_model'),
    hintKey: L('sections.quota.switch_preview_model_desc'),
    yamlKeys: ['quota-exceeded', 'switch-preview-model'],
  },
  {
    fieldId: 'quotaAntigravityCredits',
    sectionId: 'quota',
    labelKey: L('sections.quota.antigravity_credits'),
    yamlKeys: ['quota-exceeded', 'antigravity-credits'],
  },
  {
    fieldId: 'claudeWarmupEnabled',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_warmup.enabled'),
    hintKey: L('sections.quota.claude_warmup.enabled_desc'),
    yamlKeys: ['claude-warmup', 'enabled'],
    keywords: ['claude warmup', 'warmup', '5h window'],
  },
  {
    fieldId: 'claudeWarmupSchedule',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_warmup.schedule'),
    hintKey: L('sections.quota.claude_warmup.schedule_hint'),
    yamlKeys: ['claude-warmup', 'schedule'],
    keywords: ['claude warmup', 'warmup', '5h window'],
  },
  {
    fieldId: 'claudeWarmupTimezone',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_warmup.timezone'),
    yamlKeys: ['claude-warmup', 'timezone'],
    keywords: ['claude warmup', 'warmup', '5h window'],
  },
  {
    fieldId: 'claudeWarmupModel',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_warmup.model'),
    yamlKeys: ['claude-warmup', 'model'],
    keywords: ['claude warmup', 'warmup', '5h window'],
  },
  {
    fieldId: 'claudeWarmupMaxTokens',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_warmup.max_tokens'),
    yamlKeys: ['claude-warmup', 'max-tokens'],
    keywords: ['claude warmup', 'warmup', '5h window'],
  },
  {
    fieldId: 'claudeWarmupJitter',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_warmup.jitter'),
    hintKey: L('sections.quota.claude_warmup.jitter_hint'),
    yamlKeys: ['claude-warmup', 'jitter'],
    keywords: ['claude warmup', 'warmup', '5h window'],
  },
  {
    fieldId: 'resetCreditAutoUseClaude',
    sectionId: 'quota',
    labelKey: L('sections.quota.reset_credit_auto_use.claude'),
    yamlKeys: ['reset-credit-auto-use', 'claude'],
    keywords: ['reset credit', 'expiring credit', 'auto use', 'claude'],
  },
  {
    fieldId: 'resetCreditAutoUseCodex',
    sectionId: 'quota',
    labelKey: L('sections.quota.reset_credit_auto_use.codex'),
    yamlKeys: ['reset-credit-auto-use', 'codex'],
    keywords: ['reset credit', 'expiring credit', 'auto use', 'codex'],
  },
  {
    fieldId: 'resetCreditAutoUseBeforeExpiry',
    sectionId: 'quota',
    labelKey: L('sections.quota.reset_credit_auto_use.before_expiry'),
    hintKey: L('sections.quota.reset_credit_auto_use.before_expiry_hint'),
    yamlKeys: ['reset-credit-auto-use', 'before-expiry'],
    keywords: ['reset credit', 'expiring credit', 'auto use', 'duration'],
  },
  {
    fieldId: 'claudeGuardEnabled',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.enabled'),
    hintKey: L('sections.quota.claude_guard.enabled_desc'),
    yamlKeys: ['claude-guard', 'enabled'],
    keywords: ['claude guard', 'rate limit', 'concurrency', 'oauth'],
  },
  {
    fieldId: 'claudeGuardMode',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.mode'),
    hintKey: L('sections.quota.claude_guard.mode_hint'),
    yamlKeys: ['claude-guard', 'mode'],
    keywords: ['claude guard', 'observe', 'enforce'],
  },
  {
    fieldId: 'claudeGuardOnExceed',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.on_exceed'),
    hintKey: L('sections.quota.claude_guard.on_exceed_hint'),
    yamlKeys: ['claude-guard', 'on-exceed'],
    keywords: ['claude guard', 'reject', 'fallback', '429'],
  },
  {
    fieldId: 'claudeGuardQueueTimeoutSeconds',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.queue_timeout_seconds'),
    hintKey: L('sections.quota.claude_guard.queue_timeout_seconds_hint'),
    yamlKeys: ['claude-guard', 'queue-timeout-seconds'],
    keywords: ['claude guard', 'queue', 'timeout', 'wait'],
  },
  {
    fieldId: 'claudeGuardOrgMaxConcurrency',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.org_max_concurrency'),
    hintKey: L('sections.quota.claude_guard.org_max_concurrency_hint'),
    yamlKeys: ['claude-guard', 'organization', 'max-concurrency'],
    keywords: ['claude guard', 'organization', 'concurrency'],
  },
  {
    fieldId: 'claudeGuardOrgMaxRequestsPerMinute',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.org_max_rpm'),
    hintKey: L('sections.quota.claude_guard.org_max_rpm_hint'),
    yamlKeys: ['claude-guard', 'organization', 'max-requests-per-minute'],
    keywords: ['claude guard', 'organization', 'rpm', 'requests per minute'],
  },
  {
    fieldId: 'claudeGuardOrgMaxTokensPerMinute',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.org_max_tpm'),
    hintKey: L('sections.quota.claude_guard.org_max_tpm_hint'),
    yamlKeys: ['claude-guard', 'organization', 'max-tokens-per-minute'],
    keywords: ['claude guard', 'organization', 'tpm', 'tokens per minute'],
  },
  {
    fieldId: 'claudeGuardApiKeyMaxConcurrency',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.api_key_max_concurrency'),
    hintKey: L('sections.quota.claude_guard.api_key_max_concurrency_hint'),
    yamlKeys: ['claude-guard', 'api-key', 'max-concurrency'],
    keywords: ['claude guard', 'api-key', 'credential', 'concurrency'],
  },
  {
    fieldId: 'claudeGuardApiKeyMaxRequestsPerMinute',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.api_key_max_rpm'),
    hintKey: L('sections.quota.claude_guard.api_key_max_rpm_hint'),
    yamlKeys: ['claude-guard', 'api-key', 'max-requests-per-minute'],
    keywords: ['claude guard', 'api-key', 'credential', 'rpm'],
  },
  {
    fieldId: 'claudeGuardApiKeyMaxTokensPerMinute',
    sectionId: 'quota',
    labelKey: L('sections.quota.claude_guard.api_key_max_tpm'),
    hintKey: L('sections.quota.claude_guard.api_key_max_tpm_hint'),
    yamlKeys: ['claude-guard', 'api-key', 'max-tokens-per-minute'],
    keywords: ['claude guard', 'api-key', 'credential', 'tpm'],
  },
  // ── streaming ─────────────────────────────────────────────────────────────
  {
    fieldId: 'streamingKeepaliveSeconds',
    sectionId: 'streaming',
    labelKey: L('sections.streaming.keepalive_seconds'),
    hintKey: L('sections.streaming.keepalive_hint'),
    yamlKeys: ['streaming', 'keepalive-seconds'],
  },
  {
    fieldId: 'streamingBootstrapRetries',
    sectionId: 'streaming',
    labelKey: L('sections.streaming.bootstrap_retries'),
    hintKey: L('sections.streaming.bootstrap_hint'),
    yamlKeys: ['streaming', 'bootstrap-retries'],
  },
  {
    fieldId: 'streamingNonstreamKeepalive',
    sectionId: 'streaming',
    labelKey: L('sections.streaming.nonstream_keepalive'),
    hintKey: L('sections.streaming.nonstream_keepalive_hint'),
    yamlKeys: ['streaming', 'nonstream-keepalive-interval'],
  },
  // ── advanced ──────────────────────────────────────────────────────────────
  {
    fieldId: 'pluginsEnabled',
    sectionId: 'advanced',
    labelKey: L('sections.system.plugins_enabled'),
    hintKey: L('sections.system.plugins_enabled_desc'),
    yamlKeys: ['plugins'],
  },
  {
    fieldId: 'pluginStoreSources',
    sectionId: 'advanced',
    labelKey: L('sections.system.plugin_store_sources'),
    hintKey: L('sections.system.plugin_store_sources_hint'),
    yamlKeys: ['plugins', 'store-sources'],
  },
  {
    fieldId: 'pluginStoreAuth',
    sectionId: 'advanced',
    labelKey: L('sections.system.plugin_store_auth'),
    hintKey: L('sections.system.plugin_store_auth_hint'),
    yamlKeys: ['plugins', 'store-auth'],
  },
  {
    fieldId: 'antigravitySignatureCacheEnabled',
    sectionId: 'advanced',
    labelKey: L('sections.system.antigravity_signature_cache'),
    hintKey: L('sections.system.antigravity_signature_cache_desc'),
    yamlKeys: ['antigravity-signature-cache-enabled'],
  },
  {
    fieldId: 'antigravitySignatureBypassStrict',
    sectionId: 'advanced',
    labelKey: L('sections.system.antigravity_signature_strict'),
    hintKey: L('sections.system.antigravity_signature_strict_desc'),
    yamlKeys: ['antigravity-signature-bypass-strict'],
  },
  // Claude header defaults — qualifierKey disambiguates the shared "User-Agent" label.
  {
    fieldId: 'claudeHeaderUserAgent',
    sectionId: 'advanced',
    labelKey: L('sections.headers.user_agent'),
    qualifierKey: L('sections.headers.claude_title'),
    yamlKeys: ['claude-header-defaults', 'user-agent'],
    keywords: ['claude'],
  },
  {
    fieldId: 'claudeHeaderPackageVersion',
    sectionId: 'advanced',
    labelKey: L('sections.headers.package_version'),
    qualifierKey: L('sections.headers.claude_title'),
    yamlKeys: ['claude-header-defaults', 'package-version'],
    keywords: ['claude'],
  },
  {
    fieldId: 'claudeHeaderRuntimeVersion',
    sectionId: 'advanced',
    labelKey: L('sections.headers.runtime_version'),
    qualifierKey: L('sections.headers.claude_title'),
    yamlKeys: ['claude-header-defaults', 'runtime-version'],
    keywords: ['claude'],
  },
  {
    fieldId: 'claudeHeaderOs',
    sectionId: 'advanced',
    labelKey: L('sections.headers.os'),
    qualifierKey: L('sections.headers.claude_title'),
    yamlKeys: ['claude-header-defaults', 'os'],
    keywords: ['claude'],
  },
  {
    fieldId: 'claudeHeaderArch',
    sectionId: 'advanced',
    labelKey: L('sections.headers.arch'),
    qualifierKey: L('sections.headers.claude_title'),
    yamlKeys: ['claude-header-defaults', 'arch'],
    keywords: ['claude'],
  },
  {
    fieldId: 'claudeHeaderTimeout',
    sectionId: 'advanced',
    labelKey: L('sections.headers.timeout'),
    qualifierKey: L('sections.headers.claude_title'),
    yamlKeys: ['claude-header-defaults', 'timeout'],
    keywords: ['claude'],
  },
  {
    fieldId: 'claudeHeaderStabilizeDeviceProfile',
    sectionId: 'advanced',
    labelKey: L('sections.headers.stabilize_device'),
    qualifierKey: L('sections.headers.claude_title'),
    hintKey: L('sections.headers.stabilize_device_desc'),
    yamlKeys: ['claude-header-defaults', 'stabilize-device-profile'],
    keywords: ['claude'],
  },
  // Codex header defaults.
  {
    fieldId: 'codexHeaderUserAgent',
    sectionId: 'advanced',
    labelKey: L('sections.headers.user_agent'),
    qualifierKey: L('sections.headers.codex_title'),
    yamlKeys: ['codex-header-defaults', 'user-agent'],
    keywords: ['codex'],
  },
  {
    fieldId: 'codexHeaderBetaFeatures',
    sectionId: 'advanced',
    labelKey: L('sections.headers.beta_features'),
    qualifierKey: L('sections.headers.codex_title'),
    yamlKeys: ['codex-header-defaults', 'beta-features'],
    keywords: ['codex'],
  },
  {
    fieldId: 'modelTimeGates',
    sectionId: 'logging',
    labelKey: L('sections.network.model_time_gates_title'),
    hintKey: L('sections.network.model_time_gates_desc'),
    yamlKeys: ['routing', 'model-time-gates'],
    keywords: ['time gate', 'blackout', 'cron'],
  },
  // ── Keeper Export ──────────────────────────────────────────────────────────
  {
    fieldId: 'keeperExportEnabled',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.title'),
    yamlKeys: ['usage-export', 'enabled'],
    keywords: ['keeper', 'export', 'usage', 'push'],
    searchOrder: 0,
  },
  {
    fieldId: 'keeperUrl',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.fields.keeper_url'),
    yamlKeys: ['usage-export', 'keeper', 'url'],
    keywords: ['keeper', 'https', 'endpoint'],
    searchOrder: 1,
  },
  {
    fieldId: 'keeperTokenEnv',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.fields.token_env'),
    yamlKeys: ['usage-export', 'keeper', 'token-env'],
    keywords: ['secret', 'environment', 'credential'],
    searchOrder: 2,
  },
  {
    fieldId: 'keeperOutbox',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.fields.outbox_path'),
    yamlKeys: ['usage-export', 'outbox', 'path'],
    keywords: ['keeper', 'durable', 'backlog', 'disk'],
    searchOrder: 3,
  },
  {
    fieldId: 'keeperDelivery',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.fields.delivery'),
    yamlKeys: ['usage-export', 'delivery'],
    keywords: ['batch', 'flush', 'retry', 'timeout'],
  },
  {
    fieldId: 'keeperMetadata',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.fields.metadata'),
    yamlKeys: ['usage-export', 'metadata'],
    keywords: ['snapshot', 'revision'],
  },
  {
    fieldId: 'keeperPrivacy',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.fields.privacy'),
    yamlKeys: ['usage-export', 'privacy'],
    keywords: ['ip', 'user agent', 'privacy'],
  },
  {
    fieldId: 'keeperBacklog',
    sectionId: 'keeperExport',
    labelKey: L('sections.keeper_export.status.backlog'),
    yamlKeys: ['usage-export', 'status', 'backlog'],
    keywords: ['ack', 'sequence', 'status', 'errors'],
  },

  // ── payload (coarse: one entry per rule group) ──────────────────────────────
  {
    fieldId: 'payloadDefaultRules',
    sectionId: 'payload',
    labelKey: L('sections.payload.default_rules'),
    hintKey: L('sections.payload.default_rules_desc'),
    keywords: ['payload', 'rule'],
  },
  {
    fieldId: 'payloadDefaultRawRules',
    sectionId: 'payload',
    labelKey: L('sections.payload.default_raw_rules'),
    hintKey: L('sections.payload.default_raw_rules_desc'),
    keywords: ['payload', 'rule', 'json'],
  },
  {
    fieldId: 'payloadOverrideRules',
    sectionId: 'payload',
    labelKey: L('sections.payload.override_rules'),
    hintKey: L('sections.payload.override_rules_desc'),
    keywords: ['payload', 'rule'],
  },
  {
    fieldId: 'payloadOverrideRawRules',
    sectionId: 'payload',
    labelKey: L('sections.payload.override_raw_rules'),
    hintKey: L('sections.payload.override_raw_rules_desc'),
    keywords: ['payload', 'rule', 'json'],
  },
  {
    fieldId: 'payloadFilterRules',
    sectionId: 'payload',
    labelKey: L('sections.payload.filter_rules'),
    hintKey: L('sections.payload.filter_rules_desc'),
    keywords: ['payload', 'rule', 'filter'],
  },
];

const MAX_RESULTS = 8;

export type VisualSearchDirection = 'next' | 'prev';

export function getVisualSearchTargetIndex(
  currentIndex: number,
  matchCount: number,
  direction: VisualSearchDirection
): number {
  if (matchCount <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= matchCount) return direction === 'prev' ? matchCount - 1 : 0;
  return direction === 'prev'
    ? (currentIndex - 1 + matchCount) % matchCount
    : (currentIndex + 1) % matchCount;
}

/**
 * Lowercase substring search over label + qualifier + hint + YAML keys + keywords.
 * Returns the best ~8 matches, label/qualifier hits ranked above alias-only hits.
 */
export function searchConfigFields(query: string, t: Translate): ConfigFieldSearchEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const scored: { entry: ConfigFieldSearchEntry; score: number }[] = [];

  for (const entry of CONFIG_FIELD_SEARCH_INDEX) {
    const label = t(entry.labelKey).toLowerCase();
    const qualifier = entry.qualifierKey ? t(entry.qualifierKey).toLowerCase() : '';
    const hint = entry.hintKey ? t(entry.hintKey).toLowerCase() : '';
    const yaml = (entry.yamlKeys ?? []).join(' ').toLowerCase();
    const keywords = (entry.keywords ?? []).join(' ').toLowerCase();

    let score = Number.POSITIVE_INFINITY;
    if (q === 'keeper' && entry.sectionId === 'keeperExport' && entry.searchOrder !== undefined) score = 0;
    else if (label.startsWith(q)) score = 0;
    else if (label.includes(q)) score = 1;
    else if (qualifier.includes(q) || keywords.includes(q)) score = 2;
    else if (yaml.includes(q)) score = 3;
    else if (hint.includes(q)) score = 4;

    if (Number.isFinite(score)) scored.push({ entry, score });
  }

  scored.sort((a, b) => a.score - b.score || (a.entry.searchOrder ?? Number.MAX_SAFE_INTEGER) - (b.entry.searchOrder ?? Number.MAX_SAFE_INTEGER));
  return scored.slice(0, MAX_RESULTS).map((item) => item.entry);
}
