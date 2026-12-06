// 6 个高频字段的唯一渲染源：SectionCommon（常用 tab）与各正典分区共用这些组件，
// 两处渲染结构性不可能漂移（旧简单模式靠共享 JSX 常量达成同一目的）。
// 注意：只挂载激活 tab，所以设置行的 DOM id 不会重复。

import { useTranslation } from 'react-i18next';
import {
  FallbackModelsEditor,
  ModelTimeGatesEditor,
  OauthEndpointOverridesEditor,
  StringListEditor,
  TokenThresholdRulesEditor,
} from '@/components/config/VisualConfigEditorBlocks';
import { Input } from '@/components/ui/Input';
import type { VisualConfigValidationErrors, VisualConfigValues } from '@/types/visualConfig';
import { SPONSORS } from '../../sponsors';
import { ApiKeysCardEditor } from '../blocks/ApiKeysCardEditor';
import { getValidationMessage } from '../blocks/shared';
import {
  BlockSetting,
  SelectSetting,
  SettingCell,
  SettingList,
  TextSetting,
  ToggleSetting,
} from './FieldPrimitives';
import fieldStyles from './Field.module.scss';

export type SharedFieldProps = {
  values: VisualConfigValues;
  disabled: boolean;
  onChange: (patch: Partial<VisualConfigValues>) => void;
  /**
   * 原样转给设置行。SettingList 只看直接子元素的 props 排布两列，
   * 所以「占整行」必须写在调用处（或由 SettingList 给落单行注入），不能藏在组件内部。
   */
  wide?: boolean;
};

export function HostField({ values, disabled, onChange, wide }: SharedFieldProps) {
  const { t } = useTranslation();
  return (
    <TextSetting
      fieldId="host"
      wide={wide}
      label={t('config_management.visual.sections.server.host')}
      placeholder="0.0.0.0"
      value={values.host}
      onChange={(host) => onChange({ host })}
      disabled={disabled}
    />
  );
}

export function PortField({
  values,
  disabled,
  onChange,
  error,
  wide,
}: SharedFieldProps & { error?: string }) {
  const { t } = useTranslation();
  return (
    <TextSetting
      fieldId="port"
      wide={wide}
      label={t('config_management.visual.sections.server.port')}
      type="number"
      size="sm"
      placeholder="8317"
      value={values.port}
      onChange={(port) => onChange({ port })}
      disabled={disabled}
      error={error}
    />
  );
}

export function ProxyUrlField({ values, disabled, onChange, wide }: SharedFieldProps) {
  const { t } = useTranslation();
  // 代理 URL 较长，调用处传 wide 独占整行。赞助跳转（数据见 sponsors.ts，空则不渲染）含链接，
  // 不能进 InfoTip（键盘够不到提示里的链接），也不是对输入框的说明：走 aside 常驻可见。
  const sponsor = SPONSORS[0];
  return (
    <TextSetting
      fieldId="proxyUrl"
      wide={wide}
      size="lg"
      label={t('config_management.visual.sections.network.proxy_url')}
      aside={
        sponsor ? (
          <>
            {t('config_management.visual.sections.network.proxy_url_sponsor_hint')}{' '}
            <a
              className={fieldStyles.fieldSponsorLink}
              href={sponsor.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
            >
              {sponsor.logo ? (
                <img className={fieldStyles.fieldSponsorLogo} src={sponsor.logo} alt="" />
              ) : null}
              {sponsor.name}
            </a>
          </>
        ) : undefined
      }
      placeholder="socks5://user:pass@127.0.0.1:1080/"
      value={values.proxyUrl}
      onChange={(proxyUrl) => onChange({ proxyUrl })}
      disabled={disabled}
    />
  );
}

export function ApiKeysField({ values, disabled, onChange }: SharedFieldProps) {
  return (
    <SettingList>
      <SettingCell fieldId="apiKeys">
        <ApiKeysCardEditor
          value={values.apiKeysText}
          modelWhitelists={values.apiKeyModelWhitelists}
          disabled={disabled}
          onChange={(apiKeysText) => onChange({ apiKeysText })}
          onModelWhitelistsChange={(apiKeyModelWhitelists) => onChange({ apiKeyModelWhitelists })}
        />
      </SettingCell>
    </SettingList>
  );
}

export function DebugToggle({ values, disabled, onChange, wide }: SharedFieldProps) {
  const { t } = useTranslation();
  return (
    <ToggleSetting
      fieldId="debug"
      wide={wide}
      label={t('config_management.visual.sections.system.debug')}
      checked={values.debug}
      disabled={disabled}
      onChange={(debug) => onChange({ debug })}
    />
  );
}

export function LoggingToFileToggle({ values, disabled, onChange, wide }: SharedFieldProps) {
  const { t } = useTranslation();
  return (
    <ToggleSetting
      fieldId="loggingToFile"
      wide={wide}
      label={t('config_management.visual.sections.system.logging_to_file')}
      checked={values.loggingToFile}
      disabled={disabled}
      onChange={(loggingToFile) => onChange({ loggingToFile })}
    />
  );
}

export function ForkOnlyFields({
  values,
  disabled,
  onChange,
  validationErrors,
}: SharedFieldProps & { validationErrors?: VisualConfigValidationErrors }) {
  const { t } = useTranslation();
  const additions = (key: string) => `config_management.visual.additions.${key}`;

  return (
    <SettingList>
      <SelectSetting
        fieldId="routingMode"
        label={t('config_management.visual.sections.network.routing_mode')}
        description={t('config_management.visual.sections.network.routing_mode_hint')}
        value={values.routingMode}
        options={[
          {
            value: 'provider-based',
            label: t('config_management.visual.sections.network.mode_provider_based'),
          },
          {
            value: 'key-based',
            label: t('config_management.visual.sections.network.mode_key_based'),
          },
        ]}
        disabled={disabled}
        onChange={(routingMode) =>
          onChange({ routingMode: routingMode as VisualConfigValues['routingMode'] })
        }
      />

      <BlockSetting
        fieldId="tokenThresholdRules"
        label={t('config_management.visual.sections.network.token_threshold_rules_title')}
        description={t('config_management.visual.sections.network.token_threshold_rules_desc')}
      >
        <TokenThresholdRulesEditor
          value={values.tokenThresholdRules}
          disabled={disabled}
          onChange={(tokenThresholdRules) => onChange({ tokenThresholdRules })}
        />
      </BlockSetting>

      <BlockSetting
        fieldId="modelTimeGates"
        label={t('config_management.visual.sections.network.model_time_gates_title')}
        description={t('config_management.visual.sections.network.model_time_gates_desc')}
      >
        <ModelTimeGatesEditor
          value={values.modelTimeGates}
          disabled={disabled}
          onChange={(modelTimeGates) => onChange({ modelTimeGates })}
        />
      </BlockSetting>

      <BlockSetting
        fieldId="fallbackModels"
        label={t('config_management.visual.sections.fallback.models_title')}
      >
        <FallbackModelsEditor
          value={values.fallbackModels}
          disabled={disabled}
          onChange={(fallbackModels) => onChange({ fallbackModels })}
        />
      </BlockSetting>

      <BlockSetting
        fieldId="fallbackChain"
        label={t('config_management.visual.sections.fallback.chain_title')}
      >
        <StringListEditor
          value={values.fallbackChain}
          disabled={disabled}
          onChange={(fallbackChain) => onChange({ fallbackChain })}
        />
      </BlockSetting>

      <TextSetting
        fieldId="fallbackMaxDepth"
        label={t('config_management.visual.sections.fallback.max_depth_title')}
        type="number"
        min={0}
        value={values.fallbackMaxDepth}
        disabled={disabled}
        onChange={(fallbackMaxDepth) => onChange({ fallbackMaxDepth })}
      />

      <BlockSetting
        fieldId="fallbackAllowedModels"
        label={t(additions('fallbackAllowedModels.label'))}
        description={t(additions('fallbackAllowedModels.hint'))}
      >
        <StringListEditor
          value={values.fallbackAllowedModels}
          disabled={disabled}
          inputAriaLabel={t(additions('fallbackAllowedModels.label'))}
          onChange={(fallbackAllowedModels) => onChange({ fallbackAllowedModels })}
        />
      </BlockSetting>

      <ToggleSetting
        fieldId="routingSessionAffinityPromotePriority"
        label={t(additions('routingSessionAffinityPromotePriority.label'))}
        description={t(additions('routingSessionAffinityPromotePriority.hint'))}
        checked={values.routingSessionAffinityPromotePriority}
        disabled={disabled}
        onChange={(routingSessionAffinityPromotePriority) =>
          onChange({ routingSessionAffinityPromotePriority })
        }
      />

      <ToggleSetting
        fieldId="antigravityPrimaryHandoff"
        label={t(additions('antigravityPrimaryHandoff.label'))}
        description={t(additions('antigravityPrimaryHandoff.hint'))}
        checked={values.antigravityPrimaryHandoff}
        disabled={disabled}
        onChange={(antigravityPrimaryHandoff) => onChange({ antigravityPrimaryHandoff })}
      />

      <ToggleSetting
        fieldId="incognitoBrowser"
        label={t(additions('incognitoBrowser.label'))}
        description={t(additions('incognitoBrowser.hint'))}
        checked={values.incognitoBrowser}
        disabled={disabled}
        onChange={(incognitoBrowser) => onChange({ incognitoBrowser })}
      />

      <ToggleSetting
        fieldId="clineFreeModelsOnly"
        label={t(additions('clineFreeModelsOnly.label'))}
        description={t(additions('clineFreeModelsOnly.hint'))}
        checked={values.clineFreeModelsOnly}
        disabled={disabled}
        onChange={(clineFreeModelsOnly) => onChange({ clineFreeModelsOnly })}
      />

      <TextSetting
        fieldId="kiroPreferredEndpoint"
        label={t(additions('kiroPreferredEndpoint.label'))}
        description={t(additions('kiroPreferredEndpoint.hint'))}
        placeholder="codewhisperer"
        value={values.kiroPreferredEndpoint}
        disabled={disabled}
        onChange={(kiroPreferredEndpoint) => onChange({ kiroPreferredEndpoint })}
      />

      <BlockSetting
        fieldId="kiroProxyUrls"
        label={t(additions('kiroProxyUrls.label'))}
        description={t(additions('kiroProxyUrls.hint'))}
      >
        <StringListEditor
          value={values.kiroProxyUrls}
          disabled={disabled}
          inputAriaLabel={t(additions('kiroProxyUrls.label'))}
          onChange={(kiroProxyUrls) => onChange({ kiroProxyUrls })}
        />
      </BlockSetting>

      <TextSetting
        fieldId="kiroMaxInflight"
        size="sm"
        type="number"
        min={0}
        placeholder="4"
        label={t(additions('kiroMaxInflight.label'))}
        description={t(additions('kiroMaxInflight.hint'))}
        value={values.kiroMaxInflight}
        disabled={disabled}
        onChange={(kiroMaxInflight) => onChange({ kiroMaxInflight })}
        error={getValidationMessage(t, validationErrors?.kiroMaxInflight)}
      />

      <TextSetting
        fieldId="responseHeaderTimeoutSeconds"
        size="sm"
        type="number"
        min={0}
        placeholder="0"
        label={t(additions('responseHeaderTimeoutSeconds.label'))}
        description={t(additions('responseHeaderTimeoutSeconds.hint'))}
        value={values.responseHeaderTimeoutSeconds}
        disabled={disabled}
        onChange={(responseHeaderTimeoutSeconds) => onChange({ responseHeaderTimeoutSeconds })}
        error={getValidationMessage(t, validationErrors?.responseHeaderTimeoutSeconds)}
      />

      <SelectSetting
        fieldId="detailedApiErrorBodyLogFormat"
        label={t(additions('detailedApiErrorBodyLogFormat.label'))}
        description={t(additions('detailedApiErrorBodyLogFormat.hint'))}
        value={values.detailedApiErrorBodyLogFormat === 'summary' ? 'summary' : 'full'}
        options={[
          { value: 'full', label: t(additions('detailedApiErrorBodyLogFormat.full')) },
          { value: 'summary', label: t(additions('detailedApiErrorBodyLogFormat.summary')) },
        ]}
        disabled={disabled}
        onChange={(detailedApiErrorBodyLogFormat) => onChange({ detailedApiErrorBodyLogFormat })}
      />

      <BlockSetting
        fieldId="oauthEndpointOverrides"
        label={t('config_management.visual.sections.advanced.title')}
      >
        <OauthEndpointOverridesEditor
          value={values.oauthEndpointOverrides}
          disabled={disabled}
          onChange={(oauthEndpointOverrides) => onChange({ oauthEndpointOverrides })}
        />
      </BlockSetting>

      <BlockSetting
        fieldId="apiKeyIpBlacklist"
        label={t('config_management.visual.sections.auth.ip_blacklist_blocked_title')}
      >
        <Input
          label="Failure threshold"
          type="number"
          min={0}
          value={values.apiKeyIpBlacklistFailureThreshold}
          disabled={disabled}
          onChange={(event) => onChange({ apiKeyIpBlacklistFailureThreshold: event.target.value })}
        />
        <Input
          label="Failure window"
          value={values.apiKeyIpBlacklistFailureWindow}
          disabled={disabled}
          onChange={(event) => onChange({ apiKeyIpBlacklistFailureWindow: event.target.value })}
        />
        <Input
          label="Block duration"
          value={values.apiKeyIpBlacklistBlockDuration}
          disabled={disabled}
          onChange={(event) => onChange({ apiKeyIpBlacklistBlockDuration: event.target.value })}
        />
      </BlockSetting>
    </SettingList>
  );
}
