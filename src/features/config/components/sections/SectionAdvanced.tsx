import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Collapsible } from '@/components/ui/Collapsible';
import {
  LiteralReplacementEditor,
  PatternReplacementEditor,
} from '@/components/providers/SensitiveReplacementEditor';
import type { PluginStoreAuthRule } from '@/types/visualConfig';
import { CONFIG_TAB_ICONS, SECTION_INDEX_LABELS } from '../../constants';
import type { ConfigSectionProps } from '../../types';
import { SectionCard } from '../SectionCard';
import {
  BlockSetting,
  FieldHint,
  FieldStack,
  SelectSetting,
  SettingCell,
  SettingList,
  TextSetting,
  ToggleSetting,
} from '../fields/FieldPrimitives';
import { PluginStoreAuthEditor } from '../blocks/PluginStoreAuthEditor';
import { StringListEditor } from '../blocks/StringListEditor';
import { ForkOnlyFields } from '../fields/sharedFields';
import { getValidationMessage } from '../blocks/shared';
import { SectionOAuthBehavior } from './SectionOAuthBehavior';
import { ClaudeWarmupRunPanel } from '@/components/config/ClaudeWarmupRunPanel';

const Icon = CONFIG_TAB_ICONS.advanced;

/** 05 高级与实验：模型目录来源、插件源、供应商敏感词、签名缓存与请求头默认值。 */
export function SectionAdvanced({
  values,
  validationErrors,
  disabled,
  animateIn,
  onChange,
}: ConfigSectionProps) {
  const { t } = useTranslation();

  const handlePluginStoreSourcesChange = useCallback(
    (pluginStoreSources: string[]) => onChange({ pluginStoreSources }),
    [onChange]
  );
  const handlePluginStoreAuthChange = useCallback(
    (pluginStoreAuth: PluginStoreAuthRule[]) => onChange({ pluginStoreAuth }),
    [onChange]
  );
  const handleAntigravitySensitiveWordsChange = useCallback(
    (antigravitySensitiveWords: string[]) => onChange({ antigravitySensitiveWords }),
    [onChange]
  );
  const handleDevinSensitiveWordsChange = useCallback(
    (devinSensitiveWords: string[]) => onChange({ devinSensitiveWords }),
    [onChange]
  );

  return (
    <SectionCard
      indexLabel={SECTION_INDEX_LABELS.advanced}
      icon={<Icon size={16} />}
      title={t('config_management.visual.sections.advanced.title')}
      animateIn={animateIn}
    >
      <ForkOnlyFields
        values={values}
        disabled={disabled}
        onChange={onChange}
        validationErrors={validationErrors}
      />
      {/* 系统页「更新模型目录」旁的链接深链到 modelCatalog；这里是三个来源唯一的编辑处。 */}
      <SettingList
        title={t('config_management.visual.additions.modelCatalogs.title')}
        description={t('config_management.visual.additions.modelCatalogs.hint')}
      >
        <TextSetting
          fieldId="modelCatalog"
          size="lg"
          label={t('config_management.visual.additions.modelCatalogs.general')}
          placeholder={t('config_management.visual.additions.modelCatalogs.placeholder')}
          value={values.modelCatalog}
          onChange={(modelCatalog) => onChange({ modelCatalog })}
          disabled={disabled}
          error={getValidationMessage(t, validationErrors?.modelCatalog)}
        />
        <TextSetting
          fieldId="codexModelCatalog"
          size="lg"
          label={t('config_management.visual.additions.modelCatalogs.codex')}
          placeholder={t('config_management.visual.additions.modelCatalogs.placeholder')}
          value={values.codexModelCatalog}
          onChange={(codexModelCatalog) => onChange({ codexModelCatalog })}
          disabled={disabled}
          error={getValidationMessage(t, validationErrors?.codexModelCatalog)}
        />
        <TextSetting
          fieldId="devinModelCatalog"
          size="lg"
          label={t('config_management.visual.additions.modelCatalogs.devin')}
          placeholder={t('config_management.visual.additions.modelCatalogs.placeholder')}
          value={values.devinModelCatalog}
          onChange={(devinModelCatalog) => onChange({ devinModelCatalog })}
          disabled={disabled}
          error={getValidationMessage(t, validationErrors?.devinModelCatalog)}
        />
      </SettingList>

      <SectionOAuthBehavior
        values={values}
        validationErrors={validationErrors}
        disabled={disabled}
        onChange={onChange}
      />

      <Collapsible
        label={t('config_management.visual.sections.advanced.plugins_title')}
        defaultOpen={false}
      >
        <FieldStack>
          <SettingList>
            <ToggleSetting
              fieldId="pluginsEnabled"
              label={t('config_management.visual.sections.system.plugins_enabled')}
              description={t('config_management.visual.sections.system.plugins_enabled_desc')}
              checked={values.pluginsEnabled}
              disabled={disabled}
              onChange={(pluginsEnabled) => onChange({ pluginsEnabled })}
            />
          </SettingList>

          <SettingList
            title={t('config_management.visual.sections.system.plugin_store_sources')}
            description={t('config_management.visual.sections.system.plugin_store_sources_desc')}
          >
            <BlockSetting
              fieldId="pluginStoreSources"
              label={t('config_management.visual.sections.system.plugin_store_sources_label')}
            >
              <StringListEditor
                value={values.pluginStoreSources}
                disabled={disabled}
                placeholder={t(
                  'config_management.visual.sections.system.plugin_store_sources_placeholder'
                )}
                inputAriaLabel={t(
                  'config_management.visual.sections.system.plugin_store_sources_label'
                )}
                onChange={handlePluginStoreSourcesChange}
              />
            </BlockSetting>
          </SettingList>

          <SettingList
            title={t('config_management.visual.sections.system.plugin_store_auth')}
            // 凭据处理：只填环境变量名、不填真实 token——常驻在组标题下。
            description={t('config_management.visual.sections.system.plugin_store_auth_hint')}
            keepDescriptionVisible
          >
            <SettingCell fieldId="pluginStoreAuth">
              <PluginStoreAuthEditor
                value={values.pluginStoreAuth}
                disabled={disabled}
                onChange={handlePluginStoreAuthChange}
              />
            </SettingCell>
          </SettingList>
        </FieldStack>
      </Collapsible>

      <Collapsible label={t('config_management.visual.sections.quota.claude_warmup.title')} defaultOpen={false}>
        <FieldStack>
          <FieldHint>{t('config_management.visual.sections.quota.claude_warmup.description')}</FieldHint>
          <SettingList>
            <ToggleSetting
              fieldId="claudeWarmupEnabled"
              label={t('config_management.visual.sections.quota.claude_warmup.enabled')}
              description={t('config_management.visual.sections.quota.claude_warmup.enabled_desc')}
              checked={values.claudeWarmupEnabled}
              disabled={disabled}
              onChange={(claudeWarmupEnabled) => onChange({ claudeWarmupEnabled })}
            />
            <TextSetting
              fieldId="claudeWarmupSchedule"
              label={t('config_management.visual.sections.quota.claude_warmup.schedule')}
              description={t('config_management.visual.sections.quota.claude_warmup.schedule_hint')}
              placeholder="50 7 * * 1-5"
              value={values.claudeWarmupSchedule}
              disabled={disabled}
              onChange={(claudeWarmupSchedule) => onChange({ claudeWarmupSchedule })}
            />
            <TextSetting
              fieldId="claudeWarmupTimezone"
              label={t('config_management.visual.sections.quota.claude_warmup.timezone')}
              placeholder="Asia/Seoul"
              value={values.claudeWarmupTimezone}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeWarmupTimezone)}
              onChange={(claudeWarmupTimezone) => onChange({ claudeWarmupTimezone })}
            />
            <TextSetting
              fieldId="claudeWarmupModel"
              label={t('config_management.visual.sections.quota.claude_warmup.model')}
              placeholder="claude-haiku-4-5-20251001"
              size="lg"
              value={values.claudeWarmupModel}
              disabled={disabled}
              onChange={(claudeWarmupModel) => onChange({ claudeWarmupModel })}
            />
            <TextSetting
              fieldId="claudeWarmupMaxTokens"
              label={t('config_management.visual.sections.quota.claude_warmup.max_tokens')}
              type="number"
              size="sm"
              placeholder="25"
              value={values.claudeWarmupMaxTokens}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeWarmupMaxTokens)}
              onChange={(claudeWarmupMaxTokens) => onChange({ claudeWarmupMaxTokens })}
            />
            <TextSetting
              fieldId="claudeWarmupJitter"
              label={t('config_management.visual.sections.quota.claude_warmup.jitter')}
              description={t('config_management.visual.sections.quota.claude_warmup.jitter_hint')}
              size="sm"
              placeholder="60s"
              value={values.claudeWarmupJitter}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeWarmupJitter)}
              onChange={(claudeWarmupJitter) => onChange({ claudeWarmupJitter })}
            />
          </SettingList>
          <ClaudeWarmupRunPanel disabled={disabled} />
        </FieldStack>
      </Collapsible>

      <Collapsible
        label={t('config_management.visual.sections.quota.reset_credit_auto_use.title')}
        defaultOpen={false}
      >
        <FieldStack>
          <FieldHint>
            {t('config_management.visual.sections.quota.reset_credit_auto_use.description')}
          </FieldHint>
          <SettingList>
            <ToggleSetting
              fieldId="resetCreditAutoUseClaude"
              label={t('config_management.visual.sections.quota.reset_credit_auto_use.claude')}
              checked={values.resetCreditAutoUseClaude}
              disabled={disabled}
              onChange={(resetCreditAutoUseClaude) => onChange({ resetCreditAutoUseClaude })}
            />
            <ToggleSetting
              fieldId="resetCreditAutoUseCodex"
              label={t('config_management.visual.sections.quota.reset_credit_auto_use.codex')}
              checked={values.resetCreditAutoUseCodex}
              disabled={disabled}
              onChange={(resetCreditAutoUseCodex) => onChange({ resetCreditAutoUseCodex })}
            />
            <TextSetting
              fieldId="resetCreditAutoUseBeforeExpiry"
              label={t('config_management.visual.sections.quota.reset_credit_auto_use.before_expiry')}
              description={t(
                'config_management.visual.sections.quota.reset_credit_auto_use.before_expiry_hint'
              )}
              placeholder="30m"
              value={values.resetCreditAutoUseBeforeExpiry}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.resetCreditAutoUseBeforeExpiry)}
              onChange={(resetCreditAutoUseBeforeExpiry) =>
                onChange({ resetCreditAutoUseBeforeExpiry })
              }
            />
          </SettingList>
        </FieldStack>
      </Collapsible>

      <Collapsible
        label={t('config_management.visual.sections.quota.claude_guard.title')}
        defaultOpen={false}
      >
        <FieldStack>
          <FieldHint>
            {t('config_management.visual.sections.quota.claude_guard.description')}
          </FieldHint>
          <SettingList>
            <ToggleSetting
              fieldId="claudeGuardEnabled"
              label={t('config_management.visual.sections.quota.claude_guard.enabled')}
              description={t(
                'config_management.visual.sections.quota.claude_guard.enabled_desc'
              )}
              wide
              checked={values.claudeGuardEnabled}
              disabled={disabled}
              onChange={(claudeGuardEnabled) => onChange({ claudeGuardEnabled })}
            />
            <SelectSetting
              fieldId="claudeGuardMode"
              label={t('config_management.visual.sections.quota.claude_guard.mode')}
              description={t('config_management.visual.sections.quota.claude_guard.mode_hint')}
              value={values.claudeGuardMode}
              options={[
                {
                  value: 'observe',
                  label: t('config_management.visual.sections.quota.claude_guard.mode_observe'),
                },
                {
                  value: 'enforce',
                  label: t('config_management.visual.sections.quota.claude_guard.mode_enforce'),
                },
              ]}
              disabled={disabled}
              onChange={(claudeGuardMode) => onChange({ claudeGuardMode })}
            />
            <SelectSetting
              fieldId="claudeGuardOnExceed"
              label={t('config_management.visual.sections.quota.claude_guard.on_exceed')}
              description={t(
                'config_management.visual.sections.quota.claude_guard.on_exceed_hint'
              )}
              value={values.claudeGuardOnExceed}
              options={[
                {
                  value: 'reject',
                  label: t(
                    'config_management.visual.sections.quota.claude_guard.on_exceed_reject'
                  ),
                },
                {
                  value: 'fallback',
                  label: t(
                    'config_management.visual.sections.quota.claude_guard.on_exceed_fallback'
                  ),
                },
              ]}
              disabled={disabled}
              onChange={(claudeGuardOnExceed) => onChange({ claudeGuardOnExceed })}
            />
            <TextSetting
              fieldId="claudeGuardQueueTimeoutSeconds"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t(
                'config_management.visual.sections.quota.claude_guard.queue_timeout_seconds'
              )}
              description={t(
                'config_management.visual.sections.quota.claude_guard.queue_timeout_seconds_hint'
              )}
              value={values.claudeGuardQueueTimeoutSeconds}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeGuardQueueTimeoutSeconds)}
              onChange={(claudeGuardQueueTimeoutSeconds) =>
                onChange({ claudeGuardQueueTimeoutSeconds })
              }
            />
          </SettingList>
          <SettingList
            title={t('config_management.visual.sections.quota.claude_guard.organization_title')}
          >
            <TextSetting
              fieldId="claudeGuardOrgMaxConcurrency"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t(
                'config_management.visual.sections.quota.claude_guard.org_max_concurrency'
              )}
              description={t(
                'config_management.visual.sections.quota.claude_guard.org_max_concurrency_hint'
              )}
              value={values.claudeGuardOrgMaxConcurrency}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeGuardOrgMaxConcurrency)}
              onChange={(claudeGuardOrgMaxConcurrency) =>
                onChange({ claudeGuardOrgMaxConcurrency })
              }
            />
            <TextSetting
              fieldId="claudeGuardOrgMaxRequestsPerMinute"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t('config_management.visual.sections.quota.claude_guard.org_max_rpm')}
              description={t(
                'config_management.visual.sections.quota.claude_guard.org_max_rpm_hint'
              )}
              value={values.claudeGuardOrgMaxRequestsPerMinute}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeGuardOrgMaxRequestsPerMinute)}
              onChange={(claudeGuardOrgMaxRequestsPerMinute) =>
                onChange({ claudeGuardOrgMaxRequestsPerMinute })
              }
            />
            <TextSetting
              fieldId="claudeGuardOrgMaxTokensPerMinute"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t('config_management.visual.sections.quota.claude_guard.org_max_tpm')}
              description={t(
                'config_management.visual.sections.quota.claude_guard.org_max_tpm_hint'
              )}
              value={values.claudeGuardOrgMaxTokensPerMinute}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeGuardOrgMaxTokensPerMinute)}
              onChange={(claudeGuardOrgMaxTokensPerMinute) =>
                onChange({ claudeGuardOrgMaxTokensPerMinute })
              }
            />
          </SettingList>
          <SettingList
            title={t('config_management.visual.sections.quota.claude_guard.api_key_title')}
          >
            <TextSetting
              fieldId="claudeGuardApiKeyMaxConcurrency"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t(
                'config_management.visual.sections.quota.claude_guard.api_key_max_concurrency'
              )}
              description={t(
                'config_management.visual.sections.quota.claude_guard.api_key_max_concurrency_hint'
              )}
              value={values.claudeGuardApiKeyMaxConcurrency}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeGuardApiKeyMaxConcurrency)}
              onChange={(claudeGuardApiKeyMaxConcurrency) =>
                onChange({ claudeGuardApiKeyMaxConcurrency })
              }
            />
            <TextSetting
              fieldId="claudeGuardApiKeyMaxRequestsPerMinute"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t('config_management.visual.sections.quota.claude_guard.api_key_max_rpm')}
              description={t(
                'config_management.visual.sections.quota.claude_guard.api_key_max_rpm_hint'
              )}
              value={values.claudeGuardApiKeyMaxRequestsPerMinute}
              disabled={disabled}
              error={getValidationMessage(
                t,
                validationErrors?.claudeGuardApiKeyMaxRequestsPerMinute
              )}
              onChange={(claudeGuardApiKeyMaxRequestsPerMinute) =>
                onChange({ claudeGuardApiKeyMaxRequestsPerMinute })
              }
            />
            <TextSetting
              fieldId="claudeGuardApiKeyMaxTokensPerMinute"
              size="sm"
              type="number"
              min={0}
              placeholder="0"
              label={t('config_management.visual.sections.quota.claude_guard.api_key_max_tpm')}
              description={t(
                'config_management.visual.sections.quota.claude_guard.api_key_max_tpm_hint'
              )}
              value={values.claudeGuardApiKeyMaxTokensPerMinute}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeGuardApiKeyMaxTokensPerMinute)}
              onChange={(claudeGuardApiKeyMaxTokensPerMinute) =>
                onChange({ claudeGuardApiKeyMaxTokensPerMinute })
              }
            />
          </SettingList>
        </FieldStack>
      </Collapsible>

      <Collapsible
        label={t('config_management.visual.sections.advanced.antigravity_title')}
        defaultOpen={false}
      >
        <FieldStack>
          <SettingList>
            <ToggleSetting
              fieldId="quotaAntigravityCredits"
              label={t('config_management.visual.sections.advanced.antigravity_credits')}
              checked={values.quotaAntigravityCredits}
              disabled={disabled}
              onChange={(quotaAntigravityCredits) => onChange({ quotaAntigravityCredits })}
            />
          </SettingList>
          <SettingList
            title={t('config_management.visual.sections.system.antigravity_sensitive_words')}
          >
            {/* 组里只有这一行：「做什么」与「怎么填」合进同一个 InfoTip，不在组标题和行标题上各挂一个。 */}
            <BlockSetting
              fieldId="antigravitySensitiveWords"
              label={t(
                'config_management.visual.sections.system.antigravity_sensitive_words_label'
              )}
              description={
                <>
                  {t('config_management.visual.sections.system.antigravity_sensitive_words_desc')}
                  <br />
                  {t('config_management.visual.sections.system.antigravity_sensitive_words_hint')}
                </>
              }
            >
              <StringListEditor
                value={values.antigravitySensitiveWords}
                disabled={disabled}
                placeholder={t(
                  'config_management.visual.sections.system.antigravity_sensitive_words_placeholder'
                )}
                inputAriaLabel={t(
                  'config_management.visual.sections.system.antigravity_sensitive_words_label'
                )}
                onChange={handleAntigravitySensitiveWordsChange}
              />
            </BlockSetting>
          </SettingList>

          <SettingList title={t('sensitive_replacements.group_title')}>
            <BlockSetting
              fieldId="antigravitySensitiveWordsReplace"
              label={t('sensitive_replacements.literal_title')}
              description={t('sensitive_replacements.literal_hint')}
            >
              {({ describedBy }) => (
                <LiteralReplacementEditor
                  value={values.antigravitySensitiveWordsReplace}
                  onChange={(antigravitySensitiveWordsReplace) =>
                    onChange({ antigravitySensitiveWordsReplace })
                  }
                  disabled={disabled}
                  describedBy={describedBy}
                />
              )}
            </BlockSetting>
            {/* 规则按序执行、无效模式被后端静默丢弃：不读就会配错，常驻可见。 */}
            <BlockSetting
              fieldId="antigravitySensitivePatternsReplace"
              label={t('sensitive_replacements.pattern_title')}
              description={t('sensitive_replacements.pattern_hint')}
              keepDescriptionVisible
            >
              {({ describedBy }) => (
                <PatternReplacementEditor
                  value={values.antigravitySensitivePatternsReplace}
                  onChange={(antigravitySensitivePatternsReplace) =>
                    onChange({ antigravitySensitivePatternsReplace })
                  }
                  disabled={disabled}
                  describedBy={describedBy}
                />
              )}
            </BlockSetting>
          </SettingList>

          <SettingList title={t('config_management.visual.sections.advanced.signature_title')}>
            <ToggleSetting
              fieldId="antigravitySignatureCacheEnabled"
              label={t('config_management.visual.sections.system.antigravity_signature_cache')}
              description={t(
                'config_management.visual.sections.system.antigravity_signature_cache_desc'
              )}
              checked={values.antigravitySignatureCacheEnabled}
              disabled={disabled}
              onChange={(antigravitySignatureCacheEnabled) =>
                onChange({ antigravitySignatureCacheEnabled })
              }
            />
            <ToggleSetting
              fieldId="antigravitySignatureBypassStrict"
              label={t('config_management.visual.sections.system.antigravity_signature_strict')}
              description={t(
                'config_management.visual.sections.system.antigravity_signature_strict_desc'
              )}
              checked={values.antigravitySignatureBypassStrict}
              disabled={disabled}
              onChange={(antigravitySignatureBypassStrict) =>
                onChange({ antigravitySignatureBypassStrict })
              }
            />
          </SettingList>
        </FieldStack>
      </Collapsible>

      <Collapsible
        label={t('config_management.visual.sections.advanced.devin_title')}
        defaultOpen={false}
      >
        <FieldStack>
          <SettingList
            title={t('config_management.visual.sections.system.devin_sensitive_words')}
            description={t('config_management.visual.sections.system.devin_sensitive_words_desc')}
          >
            <BlockSetting
              fieldId="devinSensitiveWords"
              label={t('config_management.visual.sections.system.devin_sensitive_words_label')}
              description={t('config_management.visual.sections.system.devin_sensitive_words_hint')}
              // 命中即整行删除系统提示词：破坏性后果，常驻可见。
              keepDescriptionVisible
            >
              <StringListEditor
                value={values.devinSensitiveWords}
                disabled={disabled}
                placeholder={t(
                  'config_management.visual.sections.system.devin_sensitive_words_placeholder'
                )}
                inputAriaLabel={t(
                  'config_management.visual.sections.system.devin_sensitive_words_label'
                )}
                onChange={handleDevinSensitiveWordsChange}
              />
            </BlockSetting>
          </SettingList>

          <SettingList title={t('sensitive_replacements.group_title')}>
            <BlockSetting
              fieldId="devinSensitiveWordsReplace"
              label={t('sensitive_replacements.literal_title')}
              description={t('sensitive_replacements.literal_hint')}
            >
              {({ describedBy }) => (
                <LiteralReplacementEditor
                  value={values.devinSensitiveWordsReplace}
                  onChange={(devinSensitiveWordsReplace) =>
                    onChange({ devinSensitiveWordsReplace })
                  }
                  disabled={disabled}
                  describedBy={describedBy}
                />
              )}
            </BlockSetting>
            {/* 规则按序执行、无效模式被后端静默丢弃：不读就会配错，常驻可见。 */}
            <BlockSetting
              fieldId="devinSensitivePatternsReplace"
              label={t('sensitive_replacements.pattern_title')}
              description={t('sensitive_replacements.pattern_hint')}
              keepDescriptionVisible
            >
              {({ describedBy }) => (
                <PatternReplacementEditor
                  value={values.devinSensitivePatternsReplace}
                  onChange={(devinSensitivePatternsReplace) =>
                    onChange({ devinSensitivePatternsReplace })
                  }
                  disabled={disabled}
                  describedBy={describedBy}
                />
              )}
            </BlockSetting>
          </SettingList>
        </FieldStack>
      </Collapsible>

      <Collapsible label={t('config_management.visual.sections.headers.title')} defaultOpen={false}>
        <FieldStack>
          <SettingList title={t('config_management.visual.sections.headers.claude_title')}>
            <TextSetting
              fieldId="claudeHeaderUserAgent"
              size="lg"
              label={t('config_management.visual.sections.headers.user_agent')}
              placeholder="claude-cli/2.1.44 (external, sdk-cli)"
              value={values.claudeHeaderUserAgent}
              onChange={(claudeHeaderUserAgent) => onChange({ claudeHeaderUserAgent })}
              disabled={disabled}
            />
            <TextSetting
              fieldId="claudeHeaderPackageVersion"
              size="sm"
              label={t('config_management.visual.sections.headers.package_version')}
              placeholder="0.74.0"
              value={values.claudeHeaderPackageVersion}
              onChange={(claudeHeaderPackageVersion) => onChange({ claudeHeaderPackageVersion })}
              disabled={disabled}
            />
            <TextSetting
              fieldId="claudeHeaderRuntimeVersion"
              size="sm"
              label={t('config_management.visual.sections.headers.runtime_version')}
              placeholder="v24.3.0"
              value={values.claudeHeaderRuntimeVersion}
              onChange={(claudeHeaderRuntimeVersion) => onChange({ claudeHeaderRuntimeVersion })}
              disabled={disabled}
            />
            <TextSetting
              fieldId="claudeHeaderOs"
              size="sm"
              label={t('config_management.visual.sections.headers.os')}
              placeholder="MacOS"
              value={values.claudeHeaderOs}
              onChange={(claudeHeaderOs) => onChange({ claudeHeaderOs })}
              disabled={disabled}
            />
            <TextSetting
              fieldId="claudeHeaderArch"
              size="sm"
              label={t('config_management.visual.sections.headers.arch')}
              placeholder="arm64"
              value={values.claudeHeaderArch}
              onChange={(claudeHeaderArch) => onChange({ claudeHeaderArch })}
              disabled={disabled}
            />
            <TextSetting
              fieldId="claudeHeaderTimezone"
              label={t('config_management.visual.additions.claudeHeaderTimezone.label')}
              description={t('config_management.visual.additions.claudeHeaderTimezone.hint')}
              value={values.claudeHeaderTimezone}
              onChange={(claudeHeaderTimezone) => onChange({ claudeHeaderTimezone })}
              disabled={disabled}
              error={getValidationMessage(t, validationErrors?.claudeHeaderTimezone)}
            />
            <TextSetting
              fieldId="claudeHeaderTimeout"
              size="sm"
              label={t('config_management.visual.sections.headers.timeout')}
              placeholder="600"
              value={values.claudeHeaderTimeout}
              onChange={(claudeHeaderTimeout) => onChange({ claudeHeaderTimeout })}
              disabled={disabled}
            />
            <ToggleSetting
              fieldId="claudeHeaderStabilizeDeviceProfile"
              label={t('config_management.visual.sections.headers.stabilize_device')}
              description={t('config_management.visual.sections.headers.stabilize_device_desc')}
              checked={values.claudeHeaderStabilizeDeviceProfile}
              disabled={disabled}
              onChange={(claudeHeaderStabilizeDeviceProfile) =>
                onChange({ claudeHeaderStabilizeDeviceProfile })
              }
            />
          </SettingList>

          <SettingList title={t('config_management.visual.sections.headers.codex_title')}>
            <TextSetting
              fieldId="codexHeaderUserAgent"
              size="lg"
              label={t('config_management.visual.sections.headers.user_agent')}
              placeholder="codex_cli_rs/0.114.0 (Mac OS 14.2.0; x86_64) vscode/1.111.0"
              value={values.codexHeaderUserAgent}
              onChange={(codexHeaderUserAgent) => onChange({ codexHeaderUserAgent })}
              disabled={disabled}
            />
            <TextSetting
              fieldId="codexHeaderBetaFeatures"
              label={t('config_management.visual.sections.headers.beta_features')}
              placeholder="multi_agent"
              value={values.codexHeaderBetaFeatures}
              onChange={(codexHeaderBetaFeatures) => onChange({ codexHeaderBetaFeatures })}
              disabled={disabled}
            />
          </SettingList>
        </FieldStack>
      </Collapsible>
    </SectionCard>
  );
}
