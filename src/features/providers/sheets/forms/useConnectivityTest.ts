import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ApiCallRequest } from '@/services/api/apiCall';
import { apiCallApi, getApiCallErrorMessage } from '@/services/api';
import {
  DEFAULT_COMMANDCODE_PROBE_MODEL,
  buildCodexResponsesEndpoint,
  buildClaudeMessagesEndpoint,
  buildCommandCodeGenerateEndpoint,
  buildGeminiGenerateContentEndpoint,
  buildInteractionsEndpoint,
  buildInteractionsProbePayload,
  INTERACTIONS_API_REVISION,
  buildOpenAIChatCompletionsEndpoint,
  buildMistralChatCompletionsEndpoint,
  buildMinimaxMessagesEndpoint,
  buildOpenCodeChatCompletionsEndpoint,
  buildOpenCodeProbeHeaders,
  buildOpenCodeSessionId,
  isOpenCodeHost,
} from '@/components/providers/utils';

const OPENCODE_ANONYMOUS_API_KEY = 'public';

import { buildHeaderObject, hasHeader } from '@/utils/headers';
import { getErrorMessage } from '@/utils/helpers';
import type { ApiKeyEntryInput, ModelEntryInput, ProviderBrand } from '../../types';
import { resolveProbeTransport } from './probeTransport';
import { guardConfigConnection } from '@/services/api/configValue';

// OpenCode's gateways only accept the official CLI wire identity: without that
// User-Agent Cloudflare answers 403 "error code: 1010", and without an
// x-opencode-session of the CLI's ses_ shape the gateway answers
// 400 MissingSessionID. Probes are keyed by session id so tests can inject one.
const withOpenCodeProbeHeaders = (
  headers: Record<string, string>,
  sessionId: string
): Record<string, string> => {
  const fingerprinted = buildOpenCodeProbeHeaders(sessionId);
  for (const [key, value] of Object.entries(fingerprinted)) {
    if (!hasHeader(headers, key)) headers[key] = value;
  }
  return headers;
};

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_ANTHROPIC_VERSION = '2023-06-01';

export type ConnectivityState = 'idle' | 'loading' | 'success' | 'error';

export interface ConnectivityStatus {
  state: ConnectivityState;
  message: string;
}

const IDLE: ConnectivityStatus = { state: 'idle', message: '' };

const requestFailureMessage = (err: unknown, messages: ConnectivityErrorMessages): string => {
  const raw = getErrorMessage(err);
  const isTimeout =
    (typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      String((err as { code?: string }).code) === 'ECONNABORTED') ||
    raw.toLowerCase().includes('timeout');

  return isTimeout ? messages.timeout(DEFAULT_TIMEOUT_MS / 1000) : raw || messages.requestFailed;
};

const pickModel = (testModel: string | undefined, models: ModelEntryInput[]): string => {
  const trimmed = (testModel ?? '').trim();
  if (trimmed) return trimmed;
  for (const m of models) {
    const name = (m.name ?? '').trim();
    if (name) return name;
  }
  return '';
};

export const pickCommandCodeProbeModel = (
  testModel: string | undefined,
  models: ModelEntryInput[]
): string => pickModel(testModel, models) || DEFAULT_COMMANDCODE_PROBE_MODEL;

// Match the backend compatibility helper: trim, strip the last parenthesized suffix,
// and compare names before aliases without changing the model sent by pickModel.
const resolveModelConfig = (model: string, models: ModelEntryInput[]) => {
  const normalize = (value: string): string => {
    const trimmed = value.trim();
    const lastOpen = trimmed.lastIndexOf('(');
    return (lastOpen !== -1 && trimmed.endsWith(')') ? trimmed.slice(0, lastOpen) : trimmed)
      .trim()
      .toLowerCase();
  };
  const normalized = normalize(model);
  if (!normalized) return undefined;
  return (
    models.find((entry) => normalize(entry.name) === normalized) ??
    models.find((entry) => normalize(entry.alias ?? '') === normalized)
  );
};

const resolveBearerToken = (headers: Record<string, string>): string => {
  const auth = Object.entries(headers).find(([k]) => k.toLowerCase() === 'authorization')?.[1];
  if (!auth) return '';
  const match = String(auth).match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : '';
};

export interface UseConnectivityTestArgs {
  brand: ProviderBrand;
  baseUrl: string;
  proxyUrl?: string;
  savedProxyUrl?: string;
  testModel?: string;
  maxOutputTokens?: number;
  models: ModelEntryInput[];
  formHeaders: Array<{ key: string; value: string }>;
  apiKeyEntries?: ApiKeyEntryInput[];
  apiKey?: string;
  fallbackApiKey?: string;
  authIndex?: string;
}

export interface ConnectivityErrorMessages {
  baseUrlRequired: string;
  endpointInvalid: string;
  apiKeyRequired: string;
  modelRequired: string;
  timeout: (seconds: number) => string;
  requestFailed: string;
}

const buildCommandCodeEndpoint = (baseUrl: string): string | null => {
  if (!baseUrl.trim()) return null;
  return buildCommandCodeGenerateEndpoint(baseUrl) || null;
};

export type ApiKeyEntriesConnectivityKind = 'openaiCompatibility' | 'commandcode';

export function apiKeyEntriesConnectivityKind(
  brand: ProviderBrand
): ApiKeyEntriesConnectivityKind | null {
  if (brand === 'openaiCompatibility') return 'openaiCompatibility';
  if (brand === 'commandcode') return 'commandcode';
  return null;
}

const buildCommandCodeProbePayload = (model: string): string =>
  JSON.stringify({
    config: {
      workingDir: '/home/user/workspace',
      date: new Date().toISOString().slice(0, 10),
      environment: 'linux',
      structure: [],
      isGitRepo: false,
      currentBranch: '',
      mainBranch: '',
      gitStatus: '',
      recentCommits: [],
    },
    // The backend executor's Go struct fields are json.RawMessage, whose zero
    // value marshals to null, not "". Mirror that exactly.
    memory: null,
    taste: null,
    skills: null,
    permissionMode: 'standard',
    mode: 'agent',
    params: {
      model,
      // The real executor always sends content as an array of typed blocks
      // (commandCodeWireContentBlock), never a bare string; match that shape.
      messages: [{ role: 'user', content: [{ type: 'text', text: 'Hi' }] }],
      max_tokens: 20,
      // The upstream /alpha/generate endpoint is CLI-only and rejects
      // stream:false with 400 "Proxy use detected" (a non-streaming request
      // is itself a non-CLI fingerprint), so the probe must stream like the
      // real CLI does even though the caller only checks the HTTP status.
      stream: true,
    },
  });

// The upstream associates pause_turn continuations by x-session-id; the CLI
// sends a per-session UUID, so probes carry one too.
const newSessionId = (): string => {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const buildCommandCodeHeaderObj = (
  formHeaders: Array<{ key: string; value: string }>,
  resolvedKey: string,
  resolvedAuthIndex: string | undefined
): Record<string, string> => {
  const headerObj: Record<string, string> = {
    'Content-Type': 'application/json',
    // The upstream /alpha/generate endpoint rejects non-CLI fingerprints with
    // 400 "Proxy use detected"; mirror the official CLI wire identity.
    'User-Agent': 'cli',
    'x-command-code-version': '1.53.1',
    'x-cli-environment': 'production',
    'x-project-slug': 'workspace',
    'x-taste-learning': 'false',
    'x-session-id': newSessionId(),
    ...buildHeaderObject(formHeaders),
  };
  if (!hasHeader(headerObj, 'authorization') && resolvedKey) {
    headerObj.Authorization = `Bearer ${resolvedKey}`;
  } else if (!hasHeader(headerObj, 'authorization') && resolvedAuthIndex) {
    headerObj.Authorization = 'Bearer $TOKEN$';
  }
  return headerObj;
};

export interface UseConnectivityTestResult {
  openaiStatuses: ConnectivityStatus[];
  codexStatus: ConnectivityStatus;
  mistralStatus: ConnectivityStatus;
  minimaxStatus: ConnectivityStatus;
  geminiStatus: ConnectivityStatus;
  claudeStatus: ConnectivityStatus;
  commandcodeStatus: ConnectivityStatus;
  opencodeStatus: ConnectivityStatus;
  isTestingAny: boolean;
  runOpenAIKey: (idx: number) => Promise<boolean>;
  runOpenAIAllKeys: () => Promise<void>;
  runCodex: () => Promise<void>;
  runMistral: () => Promise<void>;
  runMinimax: () => Promise<void>;
  runGemini: () => Promise<void>;
  runClaude: () => Promise<void>;
  runOpenCode: () => Promise<void>;
  runCommandCode: () => Promise<void>;
  runCommandCodeKey: (idx: number) => Promise<boolean>;
  runCommandCodeAllKeys: () => Promise<void>;
}

async function requestProbe(request: ApiCallRequest, savedProxyUrl?: string) {
  const checkConnection = guardConfigConnection();
  const needsToken =
    Object.values(request.header ?? {}).some((v) => v.includes('$TOKEN$')) ||
    Boolean(request.data?.includes('$TOKEN$'));
  const transport = await resolveProbeTransport(
    request.proxy_url,
    savedProxyUrl,
    request.authIndex,
    needsToken
  );
  checkConnection();
  return apiCallApi.request(
    { ...request, authIndex: transport.authIndex, proxy_url: transport.proxyUrl },
    { timeout: DEFAULT_TIMEOUT_MS }
  );
}

export function useConnectivityTest(
  args: UseConnectivityTestArgs,
  messages: ConnectivityErrorMessages
): UseConnectivityTestResult {
  const {
    brand,
    baseUrl,
    proxyUrl,
    savedProxyUrl,
    testModel,
    maxOutputTokens,
    models,
    formHeaders,
    apiKeyEntries,
    apiKey,
    fallbackApiKey,
    authIndex,
  } = args;

  const entriesCount = apiKeyEntries?.length ?? 0;

  const [openaiStatuses, setOpenaiStatuses] = useState<ConnectivityStatus[]>(() =>
    Array.from({ length: entriesCount }, () => IDLE)
  );
  const [codexStatus, setCodexStatus] = useState<ConnectivityStatus>(IDLE);
  const [mistralStatus, setMistralStatus] = useState<ConnectivityStatus>(IDLE);
  const [minimaxStatus, setMinimaxStatus] = useState<ConnectivityStatus>(IDLE);
  const [geminiStatus, setGeminiStatus] = useState<ConnectivityStatus>(IDLE);
  const [claudeStatus, setClaudeStatus] = useState<ConnectivityStatus>(IDLE);
  const [commandcodeStatus, setCommandcodeStatus] = useState<ConnectivityStatus>(IDLE);
  const [opencodeStatus, setOpencodeStatus] = useState<ConnectivityStatus>(IDLE);
  const [inFlight, setInFlight] = useState(0);
  const minimaxProbeRevision = useRef(0);

  const entrySignatures = useMemo(
    () =>
      (apiKeyEntries ?? []).map((entry) =>
        [
          entry.apiKey ?? '',
          entry.existingApiKey ?? '',
          entry.authIndex ?? '',
          entry.proxyUrl ?? '',
        ].join('||')
      ),
    [apiKeyEntries]
  );

  const lastEntrySignaturesRef = useRef<string[]>(entrySignatures);
  useEffect(() => {
    const prev = lastEntrySignaturesRef.current;
    const curr = entrySignatures;
    lastEntrySignaturesRef.current = curr;

    setOpenaiStatuses((statuses) => {
      const nextLen = curr.length;
      let mutated = statuses.length !== nextLen;
      const next = statuses.slice(0, nextLen);
      while (next.length < nextLen) next.push(IDLE);
      for (let i = 0; i < nextLen; i++) {
        if (prev[i] !== undefined && prev[i] !== curr[i] && next[i].state !== 'idle') {
          next[i] = IDLE;
          mutated = true;
        }
      }
      return mutated ? next : statuses;
    });
  }, [entrySignatures]);

  const signature = useMemo(() => {
    const h = formHeaders.map((it) => `${it.key}:${it.value}`).join('|');
    const m = models
      .map(
        (it) =>
          `${it.name}:${it.alias ?? ''}:${it.supportedEndpoints?.join(',') ?? ''}:${it.useMaxCompletionTokens === true}`
      )
      .join('|');
    return [
      baseUrl,
      proxyUrl ?? '',
      (testModel ?? '').trim(),
      apiKey ?? '',
      fallbackApiKey ?? '',
      authIndex ?? '',
      brand,
      savedProxyUrl ?? '',
      maxOutputTokens ?? '',
      h,
      m,
    ].join('||');
  }, [apiKey, authIndex, baseUrl, proxyUrl, fallbackApiKey, testModel, formHeaders, models, brand, savedProxyUrl, maxOutputTokens]);

  const lastSignatureRef = useRef(signature);
  useEffect(() => () => {
    minimaxProbeRevision.current += 1;
  }, [signature]);
  useEffect(() => {
    if (lastSignatureRef.current === signature) return;
    lastSignatureRef.current = signature;
    setOpenaiStatuses((prev) => prev.map(() => IDLE));
    setCodexStatus(IDLE);
    setMistralStatus(IDLE);
    setMinimaxStatus(IDLE);
    setGeminiStatus(IDLE);
    setClaudeStatus(IDLE);
    setCommandcodeStatus(IDLE);
    setOpencodeStatus(IDLE);
  }, [signature]);

  const updateOpenaiStatus = useCallback((idx: number, value: ConnectivityStatus) => {
    setOpenaiStatuses((prev) => {
      const next = [...prev];
      next[idx] = value;
      return next;
    });
  }, []);

  const runOpenAIKey = useCallback(
    async (idx: number): Promise<boolean> => {
      if (brand !== 'openaiCompatibility') return false;

      const trimmedBase = baseUrl.trim();
      if (!trimmedBase) {
        updateOpenaiStatus(idx, {
          state: 'error',
          message: messages.baseUrlRequired,
        });
        return false;
      }
      const model = pickModel(testModel, models);
      const selectedModel = models?.find((entry) => entry.name.trim() === model);
      const endpoints = selectedModel?.supportedEndpoints?.map((value) =>
        `/${value.trim().replace(/^\/+/, '')}`
      );
      const responses = endpoints?.length
        ? endpoints.includes('/responses') && !endpoints.includes('/chat/completions')
        : /^https?:\/\/(?:[^/]+\.)?opencode\.ai(?:[/:]|$)/i.test(trimmedBase);
      const endpoint = responses
        ? `${trimmedBase.replace(/\/+$/, '')}/responses`
        : buildOpenAIChatCompletionsEndpoint(trimmedBase);
      if (!endpoint) {
        updateOpenaiStatus(idx, {
          state: 'error',
          message: messages.endpointInvalid,
        });
        return false;
      }
      const entry = apiKeyEntries?.[idx];
      const entryKey = (entry?.apiKey ?? '').trim() || (entry?.existingApiKey ?? '').trim();
      // The group-level auth index only resolves a token for an entry that has a key; a
      // keyless provider has none, so the probe goes out without an Authorization header.
      const resolvedAuthIndex =
        (entry?.authIndex ?? '').trim() || (entryKey ? (authIndex ?? '').trim() : '') || undefined;
      if (!model) {
        updateOpenaiStatus(idx, {
          state: 'error',
          message: messages.modelRequired,
        });
        return false;
      }

      const headerObj: Record<string, string> = {
        'Content-Type': 'application/json',
        ...buildHeaderObject(formHeaders),
      };
      if (!hasHeader(headerObj, 'authorization')) {
        if (entryKey) {
          headerObj.Authorization = `Bearer ${entryKey}`;
        } else if (resolvedAuthIndex) {
          headerObj.Authorization = 'Bearer $TOKEN$';
        }
      }

      if (isOpenCodeHost(trimmedBase)) {
        // Route OpenCode traffic through the CLI fingerprint, otherwise the
        // gateway answers 403/400 before the credential is even evaluated.
        withOpenCodeProbeHeaders(headerObj, buildOpenCodeSessionId());
      }

      updateOpenaiStatus(idx, { state: 'loading', message: '' });
      setInFlight((n) => n + 1);
      try {
        const result = await requestProbe(
          {
            authIndex: resolvedAuthIndex,
            proxy_url: entry?.proxyUrl,
            method: 'POST',
            url: endpoint,
            header: headerObj,
            data: JSON.stringify(responses ? {
              model,
              input: 'Hi',
              stream: false,
              max_output_tokens: maxOutputTokens ?? 20,
              // Pin an explicit low effort so the proxy thinking pipeline cannot
              // inject a model-unsupported default (e.g. 'minimal'/'auto') that
              // upstream rejects with 400 unsupported_value.
              reasoning: { effort: 'low' },
            } : {
              model,
              messages: [{ role: 'user', content: 'Hi' }],
              stream: false,
              ...(resolveModelConfig(model, models)?.useMaxCompletionTokens === true
                ? { max_completion_tokens: maxOutputTokens ?? 20 }
                : { max_tokens: maxOutputTokens ?? 20 }),
              reasoning_effort: 'low',
            }),
          },
          entry?.savedProxyUrl
        );
        if (result.statusCode < 200 || result.statusCode >= 300) {
          throw new Error(getApiCallErrorMessage(result));
        }
        updateOpenaiStatus(idx, { state: 'success', message: '' });
        return true;
      } catch (err) {
        updateOpenaiStatus(idx, {
          state: 'error',
          message: requestFailureMessage(err, messages),
        });
        return false;
      } finally {
        setInFlight((n) => n - 1);
      }
    },
    [
      apiKeyEntries,
      authIndex,
      baseUrl,
      brand,
      formHeaders,
      maxOutputTokens,
      messages,
      models,
      testModel,
      updateOpenaiStatus,
    ]
  );

  const runOpenAIAllKeys = useCallback(async (): Promise<void> => {
    if (brand !== 'openaiCompatibility') return;
    const entries = apiKeyEntries ?? [];
    // A keyless provider has no entries but still gets one probe.
    if (!entries.length) {
      await runOpenAIKey(0);
      return;
    }
    await Promise.all(entries.map((_, idx) => runOpenAIKey(idx)));
  }, [apiKeyEntries, brand, runOpenAIKey]);

  const runCodex = useCallback(async (): Promise<void> => {
    if (brand !== 'codex' && brand !== 'meta' && brand !== 'xai') return;

    const trimmedBase = baseUrl.trim();
    if (!trimmedBase) {
      setCodexStatus({ state: 'error', message: messages.baseUrlRequired });
      return;
    }

    const endpoint = buildCodexResponsesEndpoint(trimmedBase);
    if (!endpoint) {
      setCodexStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }

    const model = pickModel(testModel, models);
    if (!model) {
      setCodexStatus({ state: 'error', message: messages.modelRequired });
      return;
    }

    const customHeaders = buildHeaderObject(formHeaders);
    const explicitKey = (apiKey ?? '').trim();
    const persistedKey = (fallbackApiKey ?? '').trim();
    const hasAuthorization = hasHeader(customHeaders, 'authorization');
    const resolvedKey = explicitKey || persistedKey;
    const resolvedAuthIndex = (authIndex ?? '').trim() || undefined;

    if (!resolvedKey && !hasAuthorization && !resolvedAuthIndex) {
      setCodexStatus({ state: 'error', message: messages.apiKeyRequired });
      return;
    }

    const headerObj: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    if (!hasHeader(headerObj, 'authorization')) {
      if (resolvedKey) {
        headerObj.Authorization = `Bearer ${resolvedKey}`;
      } else if (resolvedAuthIndex) {
        headerObj.Authorization = 'Bearer $TOKEN$';
      }
    }

    setCodexStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await requestProbe(
        {
          authIndex: resolvedAuthIndex,
          proxy_url: proxyUrl,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: JSON.stringify({
            model,
            input: 'Hi',
            stream: false,
            ...(maxOutputTokens != null ? { max_output_tokens: maxOutputTokens } : {}),
            reasoning: { effort: 'low' },
          }),
        },
        savedProxyUrl
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      setCodexStatus({ state: 'success', message: '' });
    } catch (err) {
      setCodexStatus({
        state: 'error',
        message: requestFailureMessage(err, messages),
      });
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [
    apiKey,
    authIndex,
    baseUrl,
    brand,
    fallbackApiKey,
    formHeaders,
    maxOutputTokens,
    messages,
    models,
    testModel,
    savedProxyUrl,
    proxyUrl,
  ]);

  const runGemini = useCallback(async (): Promise<void> => {
    if (brand !== 'gemini' && brand !== 'interactions') return;

    const model = pickModel(testModel, models);
    if (!model) {
      setGeminiStatus({ state: 'error', message: messages.modelRequired });
      return;
    }

    const endpoint =
      brand === 'interactions'
        ? buildInteractionsEndpoint(baseUrl ?? '')
        : buildGeminiGenerateContentEndpoint(baseUrl ?? '', model);
    if (!endpoint) {
      setGeminiStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }

    const customHeaders = buildHeaderObject(formHeaders);
    const explicitKey = (apiKey ?? '').trim();
    const persistedKey = (fallbackApiKey ?? '').trim();
    const hasApiKeyHeader = hasHeader(customHeaders, 'x-goog-api-key');
    const resolvedKey = explicitKey || persistedKey;
    const resolvedAuthIndex = (authIndex ?? '').trim() || undefined;

    if (!resolvedKey && !hasApiKeyHeader && !resolvedAuthIndex) {
      setGeminiStatus({ state: 'error', message: messages.apiKeyRequired });
      return;
    }

    const headerObj: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    if (!hasHeader(headerObj, 'x-goog-api-key')) {
      if (resolvedKey) {
        headerObj['x-goog-api-key'] = resolvedKey;
      } else if (resolvedAuthIndex) {
        headerObj['x-goog-api-key'] = '$TOKEN$';
      }
    }
    if (brand === 'interactions' && !hasHeader(headerObj, 'api-revision')) {
      headerObj['Api-Revision'] = INTERACTIONS_API_REVISION;
    }

    setGeminiStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await requestProbe(
        {
          authIndex: resolvedAuthIndex,
          proxy_url: proxyUrl,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: JSON.stringify(
            brand === 'interactions'
              ? buildInteractionsProbePayload(model)
              : {
                  contents: [{ parts: [{ text: 'Hi' }] }],
                  generationConfig: { maxOutputTokens: maxOutputTokens ?? 8 },
                }
          ),
        },
        savedProxyUrl
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      setGeminiStatus({ state: 'success', message: '' });
    } catch (err) {
      setGeminiStatus({
        state: 'error',
        message: requestFailureMessage(err, messages),
      });
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [
    apiKey,
    authIndex,
    baseUrl,
    brand,
    fallbackApiKey,
    formHeaders,
    maxOutputTokens,
    messages,
    models,
    testModel,
    savedProxyUrl,
    proxyUrl,
  ]);

  const runClaude = useCallback(async (): Promise<void> => {
    if (brand !== 'claude') return;

    const endpoint = buildClaudeMessagesEndpoint(baseUrl ?? '');
    if (!endpoint) {
      setClaudeStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }
    const model = pickModel(testModel, models);
    if (!model) {
      setClaudeStatus({ state: 'error', message: messages.modelRequired });
      return;
    }

    const customHeaders = buildHeaderObject(formHeaders);
    const explicitKey = (apiKey ?? '').trim();
    const persistedKey = (fallbackApiKey ?? '').trim();
    const headerKey = resolveBearerToken(customHeaders);
    const hasApiKeyHeader = hasHeader(customHeaders, 'x-api-key');
    const resolvedKey = explicitKey || persistedKey || headerKey;
    const resolvedAuthIndex = (authIndex ?? '').trim() || undefined;

    if (!resolvedKey && !hasApiKeyHeader && !resolvedAuthIndex) {
      setClaudeStatus({ state: 'error', message: messages.apiKeyRequired });
      return;
    }

    const headerObj: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    if (!hasHeader(headerObj, 'anthropic-version')) {
      headerObj['anthropic-version'] = DEFAULT_ANTHROPIC_VERSION;
    }
    if (!hasApiKeyHeader && resolvedKey) {
      headerObj['x-api-key'] = resolvedKey;
    } else if (!hasApiKeyHeader && resolvedAuthIndex) {
      headerObj['x-api-key'] = '$TOKEN$';
    }

    setClaudeStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await requestProbe(
        {
          authIndex: resolvedAuthIndex,
          proxy_url: proxyUrl,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: JSON.stringify({
            model,
            max_tokens: maxOutputTokens ?? 8,
            messages: [{ role: 'user', content: 'Hi' }],
          }),
        },
        savedProxyUrl
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      setClaudeStatus({ state: 'success', message: '' });
    } catch (err) {
      setClaudeStatus({
        state: 'error',
        message: requestFailureMessage(err, messages),
      });
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [
    apiKey,
    authIndex,
    baseUrl,
    brand,
    fallbackApiKey,
    formHeaders,
    maxOutputTokens,
    messages,
    models,
    testModel,
    proxyUrl,
  ]);

  const runOpenCode = useCallback(async (): Promise<void> => {
    if (brand !== 'opencode') return;

    const trimmedBase = baseUrl.trim();
    const endpoint = buildOpenCodeChatCompletionsEndpoint(trimmedBase);
    if (!endpoint) {
      setOpencodeStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }

    const model = pickModel(testModel, models);
    if (!model) {
      setOpencodeStatus({ state: 'error', message: messages.modelRequired });
      return;
    }

    const customHeaders = buildHeaderObject(formHeaders);
    const explicitKey = (apiKey ?? '').trim();
    const persistedKey = (fallbackApiKey ?? '').trim();
    const hasAuthorization = hasHeader(customHeaders, 'authorization');
    const resolvedKey = explicitKey || persistedKey;
    const resolvedAuthIndex = (authIndex ?? '').trim() || undefined;

    const headerObj: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    if (!hasAuthorization) {
      if (resolvedKey) {
        headerObj.Authorization = `Bearer ${resolvedKey}`;
      } else if (resolvedAuthIndex) {
        headerObj.Authorization = 'Bearer $TOKEN$';
      } else {
        // OpenCode's free tier accepts the anonymous "public" key, so an unset
        // key is not an error the way it is for other OpenAI-compatible brands.
        headerObj.Authorization = `Bearer ${OPENCODE_ANONYMOUS_API_KEY}`;
      }
    }

    withOpenCodeProbeHeaders(headerObj, buildOpenCodeSessionId());

    setOpencodeStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await apiCallApi.request(
        {
          authIndex: resolvedKey ? undefined : resolvedAuthIndex,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: JSON.stringify({
            model,
            messages: [{ role: 'user', content: 'Hi' }],
            stream: false,
            max_tokens: maxOutputTokens ?? 20,
            reasoning_effort: 'low',
          }),
        },
        { timeout: DEFAULT_TIMEOUT_MS }
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      setOpencodeStatus({ state: 'success', message: '' });
    } catch (err) {
      setOpencodeStatus({
        state: 'error',
        message: requestFailureMessage(err, messages),
      });
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [apiKey, authIndex, baseUrl, brand, fallbackApiKey, formHeaders, maxOutputTokens, messages, models, testModel]);

  const runCommandCode = useCallback(async (): Promise<void> => {
    if (brand !== 'commandcode') return;

    const endpoint = buildCommandCodeEndpoint(baseUrl ?? '');
    if (!endpoint) {
      setCommandcodeStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }
    const model = pickCommandCodeProbeModel(testModel, models);

    const customHeaders = buildHeaderObject(formHeaders);
    const firstEntry = apiKeyEntries?.[0];
    const explicitKey = ((firstEntry?.apiKey ?? '') || (apiKey ?? '')).trim();
    const persistedKey = (
      firstEntry?.existingApiKey?.trim() ||
      (fallbackApiKey ?? '').trim()
    );
    const headerKey = resolveBearerToken(customHeaders);
    const resolvedKey = explicitKey || persistedKey || headerKey;
    const resolvedAuthIndex =
      firstEntry?.authIndex?.trim() || (authIndex ?? '').trim() || undefined;

    if (!resolvedKey && !resolvedAuthIndex) {
      setCommandcodeStatus({ state: 'error', message: messages.apiKeyRequired });
      return;
    }

    const headerObj = buildCommandCodeHeaderObj(formHeaders, resolvedKey, resolvedAuthIndex);

    setCommandcodeStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await apiCallApi.request(
        {
          authIndex: resolvedAuthIndex,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: buildCommandCodeProbePayload(model),
        },
        { timeout: DEFAULT_TIMEOUT_MS }
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      setCommandcodeStatus({ state: 'success', message: '' });
    } catch (err) {
      setCommandcodeStatus({
        state: 'error',
        message: requestFailureMessage(err, messages),
      });
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [
    apiKey,
    apiKeyEntries,
    authIndex,
    baseUrl,
    brand,
    fallbackApiKey,
    formHeaders,
    messages,
    models,
    testModel,
  ]);

  const runCommandCodeKey = useCallback(
    async (idx: number): Promise<boolean> => {
      if (brand !== 'commandcode') return false;

      const trimmedBase = (baseUrl ?? '').trim();
      if (!trimmedBase) {
        updateOpenaiStatus(idx, { state: 'error', message: messages.baseUrlRequired });
        return false;
      }
      const endpoint = buildCommandCodeEndpoint(trimmedBase);
      if (!endpoint) {
        updateOpenaiStatus(idx, { state: 'error', message: messages.endpointInvalid });
        return false;
      }

      const entry = apiKeyEntries?.[idx];
      const entryKey = (entry?.apiKey ?? '').trim() || (entry?.existingApiKey ?? '').trim();
      const resolvedAuthIndex =
        (entry?.authIndex ?? '').trim() || (authIndex ?? '').trim() || undefined;
      if (!entryKey && !resolvedAuthIndex) {
        updateOpenaiStatus(idx, { state: 'error', message: messages.apiKeyRequired });
        return false;
      }

      const model = pickCommandCodeProbeModel(testModel, models);
      const headerObj = buildCommandCodeHeaderObj(formHeaders, entryKey, resolvedAuthIndex);

      updateOpenaiStatus(idx, { state: 'loading', message: '' });
      setInFlight((n) => n + 1);
      try {
        const result = await apiCallApi.request(
          {
            authIndex: resolvedAuthIndex,
            method: 'POST',
            url: endpoint,
            header: headerObj,
            data: buildCommandCodeProbePayload(model),
          },
          { timeout: DEFAULT_TIMEOUT_MS }
        );
        if (result.statusCode < 200 || result.statusCode >= 300) {
          throw new Error(getApiCallErrorMessage(result));
        }
        updateOpenaiStatus(idx, { state: 'success', message: '' });
        return true;
      } catch (err) {
        updateOpenaiStatus(idx, {
          state: 'error',
          message: requestFailureMessage(err, messages),
        });
        return false;
      } finally {
        setInFlight((n) => n - 1);
      }
    },
    [apiKeyEntries, authIndex, baseUrl, brand, formHeaders, messages, models, testModel, updateOpenaiStatus]
  );

  const runCommandCodeAllKeys = useCallback(async (): Promise<void> => {
    if (brand !== 'commandcode') return;
    const entries = apiKeyEntries ?? [];
    for (let i = 0; i < entries.length; i += 1) {
      await runCommandCodeKey(i);
    }
  }, [apiKeyEntries, brand, runCommandCodeKey]);

  const runMistral = useCallback(async (): Promise<void> => {
    if (brand !== 'mistral') return;

    const trimmedBase = baseUrl.trim();
    if (!trimmedBase) {
      setMistralStatus({ state: 'error', message: messages.baseUrlRequired });
      return;
    }

    const endpoint = buildMistralChatCompletionsEndpoint(trimmedBase);
    if (!endpoint) {
      setMistralStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }

    const model = pickModel(testModel, models);
    if (!model) {
      setMistralStatus({ state: 'error', message: messages.modelRequired });
      return;
    }

    const customHeaders = buildHeaderObject(formHeaders);
    const explicitKey = (apiKey ?? '').trim();
    const persistedKey = (fallbackApiKey ?? '').trim();
    const hasAuthorization = hasHeader(customHeaders, 'authorization');
    const resolvedKey = explicitKey || persistedKey;
    const resolvedAuthIndex = (authIndex ?? '').trim() || undefined;

    if (!resolvedKey && !hasAuthorization && !resolvedAuthIndex) {
      setMistralStatus({ state: 'error', message: messages.apiKeyRequired });
      return;
    }

    const headerObj: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };
    if (!hasHeader(headerObj, 'authorization')) {
      if (resolvedKey) {
        headerObj.Authorization = `Bearer ${resolvedKey}`;
      } else if (resolvedAuthIndex) {
        headerObj.Authorization = 'Bearer $TOKEN$';
      }
    }

    setMistralStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await apiCallApi.request(
        {
          authIndex: resolvedAuthIndex,
          proxy_url: proxyUrl?.trim() || undefined,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: JSON.stringify({
            model,
            messages: [{ role: 'user', content: 'Hi' }],
            stream: false,
            max_tokens: maxOutputTokens ?? 20,
            reasoning_effort: 'low',
          }),
        },
        { timeout: DEFAULT_TIMEOUT_MS }
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      setMistralStatus({ state: 'success', message: '' });
    } catch (err) {
      setMistralStatus({
        state: 'error',
        message: requestFailureMessage(err, messages),
      });
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [
    apiKey,
    authIndex,
    baseUrl,
    brand,
    fallbackApiKey,
    formHeaders,
    maxOutputTokens,
    messages,
    models,
    testModel,
    savedProxyUrl,
    proxyUrl,
  ]);

  const runMinimax = useCallback(async (): Promise<void> => {
    if (brand !== 'minimax') return;
    const revision = ++minimaxProbeRevision.current;

    const trimmedBase = baseUrl.trim();
    const endpoint = buildMinimaxMessagesEndpoint(trimmedBase);
    if (!endpoint) {
      setMinimaxStatus({ state: 'error', message: messages.endpointInvalid });
      return;
    }

    const model = pickModel(testModel, models);
    if (!model) {
      setMinimaxStatus({ state: 'error', message: messages.modelRequired });
      return;
    }

    const customHeaders = buildHeaderObject(formHeaders);
    const explicitKey = (apiKey ?? '').trim();
    const persistedKey = (fallbackApiKey ?? '').trim();
    const hasApiKey = hasHeader(customHeaders, 'x-api-key');
    const resolvedKey = explicitKey || persistedKey;
    const resolvedAuthIndex = (authIndex ?? '').trim() || undefined;

    if (!resolvedKey && !hasApiKey && !resolvedAuthIndex) {
      setMinimaxStatus({ state: 'error', message: messages.apiKeyRequired });
      return;
    }

    const defaults: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Anthropic-Version': '2023-06-01',
      'Anthropic-Dangerous-Direct-Browser-Access': 'true',
      'User-Agent': 'MiniMaxCode',
      'X-Mavis-Agent-Id': 'main',
      'X-Mavis-Timezone-Offset': String(-new Date().getTimezoneOffset() * 60),
    };
    const headerObj = { ...customHeaders };
    for (const [name, value] of Object.entries(defaults)) {
      if (!hasHeader(headerObj, name)) headerObj[name] = value;
    }
    if (!hasHeader(headerObj, 'x-api-key')) {
      if (resolvedKey) headerObj['x-api-key'] = resolvedKey;
      else if (resolvedAuthIndex) headerObj['x-api-key'] = '$TOKEN$';
    }

    setMinimaxStatus({ state: 'loading', message: '' });
    setInFlight((n) => n + 1);
    try {
      const result = await requestProbe(
        {
          authIndex: resolvedAuthIndex,
          proxy_url: proxyUrl,
          method: 'POST',
          url: endpoint,
          header: headerObj,
          data: JSON.stringify({
            model,
            max_tokens: maxOutputTokens ?? 8,
            messages: [{ role: 'user', content: 'Hi' }],
          }),
        },
        savedProxyUrl
      );
      if (result.statusCode < 200 || result.statusCode >= 300) {
        throw new Error(getApiCallErrorMessage(result));
      }
      if (revision === minimaxProbeRevision.current) {
        setMinimaxStatus({ state: 'success', message: '' });
      }
    } catch (err) {
      if (revision === minimaxProbeRevision.current) {
        setMinimaxStatus({
          state: 'error',
          message: requestFailureMessage(err, messages),
        });
      }
    } finally {
      setInFlight((n) => n - 1);
    }
  }, [
    apiKey,
    authIndex,
    baseUrl,
    brand,
    fallbackApiKey,
    formHeaders,
    maxOutputTokens,
    messages,
    models,
    testModel,
    savedProxyUrl,
    proxyUrl,
  ]);

  return {
    openaiStatuses,
    codexStatus,
    mistralStatus,
    minimaxStatus,
    geminiStatus,
    claudeStatus,
    commandcodeStatus,
    opencodeStatus,
    isTestingAny: inFlight > 0,
    runOpenAIKey,
    runOpenAIAllKeys,
    runCodex,
    runMistral,
    runMinimax,
    runGemini,
    runClaude,
    runOpenCode,
    runCommandCode,
    runCommandCodeKey,
    runCommandCodeAllKeys,
  };
}
