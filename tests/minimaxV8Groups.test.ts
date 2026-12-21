// MiniMax is served only by the v8 management API (`/config` + `/config/api-keys/minimax`
// with If-Match). It has the native group shape (one connection with several keys,
// group defaults, member overrides), so the workbench must build connections, not
// flat rows, and every edit must keep the rest of the group byte-identical.

import { afterEach, expect, test } from 'bun:test';
import { apiClient } from '@/services/api/client';
import { providersApi } from '@/services/api/providers';
import { normalizeConfigResponse } from '@/services/api/transformers';
import { readMemberForm } from '@/features/providers/nativeConnectionForm';
import {
  buildSharedSettings,
  buildSubmittedMember,
  readSharedForm,
} from '@/features/providers/nativeConnectionForm';
import {
  buildNativeConnectionMembers,
  buildProviderGroups,
} from '@/features/providers/useProviderWorkbench';
import type { ProviderEntryFormInput } from '@/features/providers/types';
import type { ProviderKeyConfig } from '@/types';

const { get, getRaw, put, captureConnection } = apiClient;
afterEach(() => Object.assign(apiClient, { get, getRaw, put, captureConnection }));

type Group = Record<string, unknown>;
function backend(initial: Group[] = []) {
  apiClient.captureConnection = () => apiClient;
  let groups = structuredClone(initial);
  let version = 1;
  const urls: string[] = [];
  const data = () => ({ 'api-keys': { minimax: structuredClone(groups) } });
  apiClient.get = (async (url: string) => {
    urls.push(url);
    expect(url).toBe('/config');
    return data();
  }) as typeof get;
  apiClient.getRaw = (async (url: string) => {
    urls.push(url);
    expect(url).toBe('/config');
    return { data: data(), headers: { etag: `"v${version}"` } };
  }) as typeof getRaw;
  apiClient.put = (async (
    url: string,
    value: unknown,
    options?: { headers?: Record<string, string> }
  ) => {
    urls.push(url);
    expect(url).toBe('/config/api-keys/minimax');
    expect(options?.headers).toEqual({ 'If-Match': `"v${version}"` });
    groups = structuredClone(value as Group[]);
    version++;
  }) as unknown as typeof put;
  return {
    groups: () => groups,
    urls,
    writes: () => version - 1,
    source: (index = 0) => ({ groupIndex: index, groups, group: groups[index] }),
  };
}

const group = {
  name: 'team-minimax',
  'base-url': 'https://api.minimax.io/anthropic',
  priority: 6,
  'disable-cooling': true,
  headers: { 'X-Team': 'a' },
  models: [{ name: 'MiniMax-M2.1', alias: 'team-default' }],
  unknownGroup: { keep: true },
  keys: [
    {
      'api-key': 'mm-primary',
      weight: 3,
      models: [{ name: 'MiniMax-M2.1', alias: 'fast', 'force-mapping': true, future: 'keep' }],
    },
    {
      'api-key': 'mm-backup',
      'proxy-url': 'http://proxy.invalid',
      weight: 1,
      unknownKey: [1],
    },
  ],
};

const blank: ProviderEntryFormInput = {
  apiKey: '',
  name: '',
  baseUrl: '',
  prefix: '',
  priority: undefined,
  proxyUrl: '',
  models: [],
  headers: [],
  excludedModelsText: '',
  disabled: false,
  comment: '',
};

const minimaxSection = (groups: Group[]) => {
  const config = normalizeConfigResponse({ 'api-keys': { minimax: groups } });
  return buildProviderGroups(config).find((entry) => entry.id === 'minimax')!.nativeSections![0];
};

test('reads MiniMax only from api-keys.minimax groups and renders one native connection', () => {
  const config = normalizeConfigResponse({
    'api-keys': { minimax: [group] },
    'minimax-api-key': [{ 'api-key': 'legacy-must-not-be-read' }],
  });
  expect(config.minimaxApiKeys?.map((row) => row.apiKey)).toEqual(['mm-primary', 'mm-backup']);
  expect(config.minimaxApiKeys?.[0].weight).toBe(3);
  expect(config.minimaxApiKeys?.[0].models?.[0]).toMatchObject({
    alias: 'fast',
    forceMapping: true,
  });
  expect(config.minimaxApiKeys?.[0].source).toMatchObject({
    groupIndex: 0,
    keyIndex: 0,
    group,
  });
  expect(config.providerGroups?.minimax).toEqual([group]);

  const brand = buildProviderGroups(config).find((entry) => entry.id === 'minimax')!;
  expect(brand.nativeSections).toHaveLength(1);
  expect(brand.nativeSections?.[0]).toMatchObject({
    name: 'team-minimax',
    baseUrl: 'https://api.minimax.io/anthropic',
    keyCount: 2,
  });
  expect(brand.nativeSections?.[0].source.group).toEqual(group);
  expect(brand.nativeSections?.[0].members.map((member) => member.apiKey)).toEqual([
    'mm-primary',
    'mm-backup',
  ]);

  expect(normalizeConfigResponse({ 'minimax-api-key': [{ 'api-key': 'legacy' }] }).minimaxApiKeys).toEqual(
    []
  );
});

test('editing one MiniMax key keeps the group, sibling key, aliases and unknown fields', async () => {
  const b = backend([group]);
  const section = minimaxSection(b.groups());
  const saved = section.members[0];
  const key = saved.raw as ProviderKeyConfig;
  const initial = readMemberForm(
    {
      ...blank,
      prefix: key.prefix ?? '',
      proxyUrl: key.proxyUrl ?? '',
      priority: key.priority,
      models: key.models ?? [],
      excludedModelsText: key.excludedModels?.join('\n') ?? '',
    },
    saved
  );
  const input: ProviderEntryFormInput = {
    ...initial,
    weight: 5,
    models: [{ ...initial.models[0], alias: 'turbo' }],
  };
  await providersApi.saveNativeConnection(
    'minimax',
    section.source,
    b.source().group,
    buildNativeConnectionMembers('minimax', section, [
      buildSubmittedMember({ resource: saved, initial, input }, false, false),
      { resource: section.members[1], input: blank, unchanged: true },
    ])
  );
  expect(b.urls.every((url) => !url.includes('minimax-api-key'))).toBe(true);
  expect(b.groups()).toHaveLength(1);
  expect(b.groups()[0]).toMatchObject({
    name: 'team-minimax',
    'base-url': 'https://api.minimax.io/anthropic',
    priority: 6,
    'disable-cooling': true,
    headers: { 'X-Team': 'a' },
    models: [{ name: 'MiniMax-M2.1', alias: 'team-default' }],
    unknownGroup: { keep: true },
  });
  const keys = b.groups()[0].keys as Group[];
  expect(keys).toHaveLength(2);
  expect(keys[0]).toEqual({
    'api-key': 'mm-primary',
    weight: 5,
    models: [{ name: 'MiniMax-M2.1', alias: 'turbo', 'force-mapping': true, future: 'keep' }],
  });
  expect(keys[1]).toEqual(group.keys[1]);
});

test('removing one MiniMax member keeps the connection, its sibling and a stale snapshot is refused', async () => {
  const b = backend([group]);
  const section = minimaxSection(b.groups());
  await providersApi.saveNativeConnection(
    'minimax',
    section.source,
    b.source().group,
    buildNativeConnectionMembers('minimax', section, [
      { resource: section.members[1], input: blank, unchanged: true },
    ])
  );
  expect((b.groups()[0].keys as Group[]).map((key) => key['api-key'])).toEqual(['mm-backup']);
  expect(b.groups()[0]).toMatchObject({ name: 'team-minimax', unknownGroup: { keep: true } });

  const stale = backend([group]);
  const staleSection = minimaxSection(stale.groups());
  const staleSource = {
    ...staleSection.source,
    group: { ...staleSection.source.group, keys: [{ 'api-key': 'removed' }] },
  };
  await expect(
    providersApi.saveNativeConnection(
      'minimax',
      staleSource,
      stale.source().group,
      buildNativeConnectionMembers('minimax', staleSection, [
        { resource: staleSection.members[1], input: blank, unchanged: true },
      ])
    )
  ).rejects.toThrow();
  expect(b.writes()).toBe(1);
  expect(stale.writes()).toBe(0);
  expect(stale.groups()).toEqual([group]);
});

test('a 412 from a concurrent MiniMax save is surfaced instead of retried', async () => {
  const b = backend([group]);
  const section = minimaxSection(b.groups());
  let writes = 0;
  const error = Object.assign(new Error('precondition failed'), { status: 412 });
  apiClient.put = (async (url: string, _value: unknown, options?: unknown) => {
    writes++;
    expect(url).toBe('/config/api-keys/minimax');
    expect(options).toEqual({ headers: { 'If-Match': '"v1"' } });
    throw error;
  }) as unknown as typeof put;
  await expect(
    providersApi.saveNativeConnection(
      'minimax',
      section.source,
      b.source().group,
      buildNativeConnectionMembers('minimax', section, [
        { resource: section.members[0], input: blank, unchanged: true },
      ])
    )
  ).rejects.toBe(error);
  expect(writes).toBe(1);
});

const memberInitial = (available: ReturnType<typeof minimaxSection>, index: number) => {
  const saved = available.members[index];
  const key = saved.raw as ProviderKeyConfig;
  return readMemberForm(
    {
      ...blank,
      comment: key.comment ?? '',
      prefix: key.prefix ?? '',
      proxyUrl: key.proxyUrl ?? '',
      priority: key.priority,
      models: key.models ?? [],
      excludedModelsText: key.excludedModels?.join('\n') ?? '',
    },
    saved
  );
};

test('saving a MiniMax connection preserves model metadata in other connections', async () => {
  const other = {
    name: 'unrelated',
    models: [{ name: 'model-a', 'test-model': 'group-probe' }],
    keys: [{
      'api-key': 'fixture-other',
      models: [{ name: 'model-b', 'test-model': 'member-probe' }],
    }],
  };
  const b = backend([group, other]);
  const section = minimaxSection(b.groups());
  await providersApi.saveNativeConnection(
    'minimax',
    section.source,
    { ...b.source().group, name: 'renamed' },
    buildNativeConnectionMembers('minimax', section, [
      { resource: section.members[0], input: blank, unchanged: true },
      { resource: section.members[1], input: blank, unchanged: true },
    ])
  );
  expect(b.groups()[1]).toEqual(other);
});

test('editing MiniMax group and member comments persists both v8 layers', async () => {
  const commented = {
    ...group,
    comment: 'group note',
    keys: [
      { ...(group.keys[0] as Group), comment: 'primary note' },
      group.keys[1],
    ],
  };
  const b = backend([commented]);
  const section = minimaxSection(b.groups());
  const shared = readSharedForm(b.source().group, blank);
  expect(shared.comment).toBe('group note');
  const settings = buildSharedSettings('minimax', b.source().group, shared, {
    ...shared,
    comment: 'group edited',
  });
  const initial = memberInitial(section, 0);
  expect(initial.comment).toBe('primary note');
  await providersApi.saveNativeConnection(
    'minimax',
    section.source,
    settings,
    buildNativeConnectionMembers('minimax', section, [
      buildSubmittedMember(
        {
          resource: section.members[0],
          initial,
          input: { ...initial, comment: 'primary edited' },
        },
        false,
        false
      ),
      { resource: section.members[1], input: blank, unchanged: true },
    ])
  );
  expect(b.groups()[0]).toMatchObject({
    name: 'team-minimax',
    comment: 'group edited',
    headers: { 'X-Team': 'a' },
    unknownGroup: { keep: true },
  });
  const keys = b.groups()[0].keys as Group[];
  expect(keys[0]).toEqual({
    ...(commented.keys[0] as Group),
    comment: 'primary edited',
  });
  expect(keys[1]).toEqual(commented.keys[1] as Group);
});

test('unchanged MiniMax group and inherited member comments are preserved without materializing overrides', async () => {
  const inherited = {
    ...group,
    comment: 'group note',
    keys: [
      { 'api-key': 'mm-primary', weight: 3 },
      { 'api-key': 'mm-backup', weight: 1, comment: 'sibling note' },
    ],
  };
  const b = backend([inherited]);
  const section = minimaxSection(b.groups());
  const shared = readSharedForm(b.source().group, blank);
  const settings = buildSharedSettings('minimax', b.source().group, shared, shared);
  const initial = memberInitial(section, 0);
  expect(initial.comment).toBe('group note');
  await providersApi.saveNativeConnection(
    'minimax',
    section.source,
    settings,
    buildNativeConnectionMembers('minimax', section, [
      buildSubmittedMember(
        { resource: section.members[0], initial, input: { ...initial, weight: 5 } },
        false,
        false
      ),
      { resource: section.members[1], input: blank, unchanged: true },
    ])
  );
  expect(b.groups()[0].comment).toBe('group note');
  const keys = b.groups()[0].keys as Group[];
  expect(keys[0]).toEqual({ 'api-key': 'mm-primary', weight: 5 });
  expect(keys[0]).not.toHaveProperty('comment');
  expect(keys[1]).toEqual({
    'api-key': 'mm-backup',
    weight: 1,
    comment: 'sibling note',
  });
});

test('clearing the MiniMax group comment removes only the group field', async () => {
  const commented = {
    ...group,
    comment: 'group note',
    keys: [{ ...(group.keys[0] as Group), comment: 'primary note' }],
  };
  const b = backend([commented]);
  const section = minimaxSection(b.groups());
  const shared = readSharedForm(b.source().group, blank);
  const settings = buildSharedSettings('minimax', b.source().group, shared, {
    ...shared,
    comment: '',
  });
  await providersApi.saveNativeConnection(
    'minimax',
    section.source,
    settings,
    buildNativeConnectionMembers('minimax', section, [
      { resource: section.members[0], input: blank, unchanged: true },
    ])
  );
  expect(b.groups()[0]).not.toHaveProperty('comment');
  expect((b.groups()[0].keys as Group[])[0].comment).toBe('primary note');
});
