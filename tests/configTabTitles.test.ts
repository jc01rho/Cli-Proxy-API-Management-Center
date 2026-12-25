import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { ConfigTabs } from '@/features/config/components/ConfigTabs';

const LOCALES = ['en', 'ko', 'ru', 'tr', 'vi', 'zh-CN', 'zh-TW'] as const;

describe('config tab titles', () => {
  test.each(LOCALES)('every tab label is translated in %s', (lng) => {
    const translations = i18n.cloneInstance({ lng, fallbackLng: false });
    const markup = renderToStaticMarkup(
      createElement(
        I18nextProvider,
        { i18n: translations },
        createElement(ConfigTabs, {
          active: 'common',
          errorCounts: {},
          dirtyTabs: new Set(),
          onChange: () => {},
        })
      )
    );

    expect(markup).not.toContain('config_management.');
  });
});
