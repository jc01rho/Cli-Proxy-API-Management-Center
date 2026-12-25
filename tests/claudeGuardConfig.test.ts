import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { parseDocument } from 'yaml';
import i18n from '@/i18n';
import { SectionAdvanced } from '@/features/config/components/sections/SectionAdvanced';
import { findConfigFieldById, searchConfigFields } from '@/features/config/searchIndex';
import {
  CONFIG_FIELD_SEARCH_INDEX as LEGACY_SEARCH_INDEX,
  searchConfigFields as searchLegacyConfigFields,
} from '@/components/config/configSearchIndex';
import { parseClaudeGuardMode, parseClaudeGuardOnExceed } from '@/hooks/useVisualConfig';
import { runVisualConfig } from './helpers/visualConfig';

await i18n.changeLanguage('en');

const sampleYaml = `config-version: 8
claude-guard:
  enabled: true
  mode: enforce
  on-exceed: fallback
  queue-timeout-seconds: 20
  organization:
    max-concurrency: 12
    max-requests-per-minute: 75
    max-tokens-per-minute: 14000000
  api-key:
    max-concurrency: 10
    max-requests-per-minute: 60
    max-tokens-per-minute: 12000000
future: retained # keep
`;

describe('claude-guard visual config', () => {
  test('loads all claude-guard settings and leaves untouched YAML unchanged', () => {
    const loaded = runVisualConfig(sampleYaml);
    expect(loaded.visualValues.claudeGuardEnabled).toBe(true);
    expect(loaded.visualValues.claudeGuardMode).toBe('enforce');
    expect(loaded.visualValues.claudeGuardOnExceed).toBe('fallback');
    expect(loaded.visualValues.claudeGuardQueueTimeoutSeconds).toBe('20');
    expect(loaded.visualValues.claudeGuardOrgMaxConcurrency).toBe('12');
    expect(loaded.visualValues.claudeGuardOrgMaxRequestsPerMinute).toBe('75');
    expect(loaded.visualValues.claudeGuardOrgMaxTokensPerMinute).toBe('14000000');
    expect(loaded.visualValues.claudeGuardApiKeyMaxConcurrency).toBe('10');
    expect(loaded.visualValues.claudeGuardApiKeyMaxRequestsPerMinute).toBe('60');
    expect(loaded.visualValues.claudeGuardApiKeyMaxTokensPerMinute).toBe('12000000');
    expect(loaded.applyVisualChangesToYaml(sampleYaml)).toBe(sampleYaml);
  });

  test('saves edited claude-guard fields with numeric YAML scalars and preserves comments', () => {
    const changed = runVisualConfig(sampleYaml, [
      {
        claudeGuardMode: 'observe',
        claudeGuardOnExceed: 'reject',
        claudeGuardQueueTimeoutSeconds: '15',
        claudeGuardOrgMaxConcurrency: '8',
        claudeGuardApiKeyMaxRequestsPerMinute: '45',
      },
    ]);
    const output = changed.applyVisualChangesToYaml(sampleYaml);
    const doc = parseDocument(output);
    expect(doc.getIn(['claude-guard', 'enabled'])).toBe(true);
    expect(doc.getIn(['claude-guard', 'mode'])).toBe('observe');
    expect(doc.getIn(['claude-guard', 'on-exceed'])).toBe('reject');
    expect(doc.getIn(['claude-guard', 'queue-timeout-seconds'])).toBe(15);
    expect(doc.getIn(['claude-guard', 'organization', 'max-concurrency'])).toBe(8);
    expect(doc.getIn(['claude-guard', 'organization', 'max-requests-per-minute'])).toBe(75);
    expect(doc.getIn(['claude-guard', 'api-key', 'max-requests-per-minute'])).toBe(45);
    expect(output).toContain('future: retained # keep');
  });

  test('prunes cleared numeric fields and empty maps cleanly', () => {
    const partialYaml = `claude-guard:
  organization:
    max-concurrency: 4
  api-key:
    max-tokens-per-minute: 500000
`;
    const cleared = runVisualConfig(partialYaml, [
      {
        claudeGuardOrgMaxConcurrency: '',
        claudeGuardApiKeyMaxTokensPerMinute: '',
      },
    ]).applyVisualChangesToYaml(partialYaml);
    const doc = parseDocument(cleared);
    expect(doc.has('claude-guard')).toBe(false);
  });

  test('creates claude-guard map on an empty document and normalizes enum values', () => {
    const created = runVisualConfig('{}', [
      {
        claudeGuardEnabled: true,
        claudeGuardOrgMaxConcurrency: '6',
      },
    ]).applyVisualChangesToYaml('{}');
    const doc = parseDocument(created);
    expect(doc.getIn(['claude-guard', 'enabled'])).toBe(true);
    expect(doc.getIn(['claude-guard', 'organization', 'max-concurrency'])).toBe(6);
    expect(doc.hasIn(['claude-guard', 'mode'])).toBe(false);
    expect(doc.hasIn(['claude-guard', 'api-key'])).toBe(false);

    expect(parseClaudeGuardMode(' ENFORCE ')).toBe('enforce');
    expect(parseClaudeGuardMode('unknown')).toBe('observe');
    expect(parseClaudeGuardOnExceed('Fallback')).toBe('fallback');
    expect(parseClaudeGuardOnExceed(undefined)).toBe('reject');
  });

  test('validates all numeric claude-guard fields as non-negative integers', () => {
    const invalid = runVisualConfig('{}', [
      {
        claudeGuardQueueTimeoutSeconds: '-1',
        claudeGuardOrgMaxConcurrency: '1.5',
        claudeGuardOrgMaxRequestsPerMinute: 'abc',
        claudeGuardOrgMaxTokensPerMinute: '-10',
        claudeGuardApiKeyMaxConcurrency: '-2',
        claudeGuardApiKeyMaxRequestsPerMinute: 'NaN',
        claudeGuardApiKeyMaxTokensPerMinute: '-100',
      },
    ]);
    expect(invalid.visualValidationErrors.claudeGuardQueueTimeoutSeconds).toBe(
      'non_negative_integer'
    );
    expect(invalid.visualValidationErrors.claudeGuardOrgMaxConcurrency).toBe('non_negative_integer');
    expect(invalid.visualValidationErrors.claudeGuardOrgMaxRequestsPerMinute).toBe(
      'non_negative_integer'
    );
    expect(invalid.visualValidationErrors.claudeGuardOrgMaxTokensPerMinute).toBe(
      'non_negative_integer'
    );
    expect(invalid.visualValidationErrors.claudeGuardApiKeyMaxConcurrency).toBe(
      'non_negative_integer'
    );
    expect(invalid.visualValidationErrors.claudeGuardApiKeyMaxRequestsPerMinute).toBe(
      'non_negative_integer'
    );
    expect(invalid.visualValidationErrors.claudeGuardApiKeyMaxTokensPerMinute).toBe(
      'non_negative_integer'
    );

    const zeroValid = runVisualConfig('{}', [
      {
        claudeGuardQueueTimeoutSeconds: '0',
        claudeGuardOrgMaxConcurrency: '0',
        claudeGuardApiKeyMaxTokensPerMinute: '0',
      },
    ]);
    expect(zeroValid.visualValidationErrors.claudeGuardQueueTimeoutSeconds).toBeUndefined();
    expect(zeroValid.visualValidationErrors.claudeGuardOrgMaxConcurrency).toBeUndefined();
    expect(zeroValid.visualValidationErrors.claudeGuardApiKeyMaxTokensPerMinute).toBeUndefined();
  });

  test('renders claude-guard controls and validation in SectionAdvanced and indexes all fields', () => {
    const invalid = runVisualConfig(sampleYaml, [{ claudeGuardQueueTimeoutSeconds: '-5' }]);
    const html = renderToStaticMarkup(
      createElement(
        I18nextProvider,
        { i18n },
        createElement(SectionAdvanced, {
          values: invalid.visualValues,
          validationErrors: invalid.visualValidationErrors,
          disabled: false,
          onChange: () => {},
        })
      )
    );
    expect(html).toContain('Claude guard');
    expect(html).toContain('cfg-field-claudeGuardEnabled');
    expect(html).toContain('cfg-field-claudeGuardQueueTimeoutSeconds');
    expect(html).toContain('cfg-field-claudeGuardOrgMaxTokensPerMinute');
    expect(html).toContain('cfg-field-claudeGuardApiKeyMaxTokensPerMinute');
    expect(html).toContain('Enter a non-negative whole number');

    const t = (k: string) => i18n.t(k);
    const expectedIds = [
      'claudeGuardEnabled',
      'claudeGuardMode',
      'claudeGuardOnExceed',
      'claudeGuardQueueTimeoutSeconds',
      'claudeGuardOrgMaxConcurrency',
      'claudeGuardOrgMaxRequestsPerMinute',
      'claudeGuardOrgMaxTokensPerMinute',
      'claudeGuardApiKeyMaxConcurrency',
      'claudeGuardApiKeyMaxRequestsPerMinute',
      'claudeGuardApiKeyMaxTokensPerMinute',
    ];
    for (const id of expectedIds) {
      expect(findConfigFieldById(id)?.sectionId).toBe('advanced');
    }
    expect(searchConfigFields('claude guard', t).length).toBe(8);
    expect(searchConfigFields('claude-guard.api-key.max-tokens-per-minute', t)[0]?.fieldId).toBe(
      'claudeGuardApiKeyMaxTokensPerMinute'
    );
    for (const id of expectedIds) {
      expect(LEGACY_SEARCH_INDEX.some((e) => e.fieldId === id && e.sectionId === 'quota')).toBe(
        true
      );
    }
    expect(searchLegacyConfigFields('claude guard', t).length).toBe(8);
    expect(
      searchLegacyConfigFields('claude-guard api-key max-tokens-per-minute', t)[0]?.fieldId
    ).toBe('claudeGuardApiKeyMaxTokensPerMinute');
  });
});