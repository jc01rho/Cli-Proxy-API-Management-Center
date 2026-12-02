/**
 * Weight-robin forecast: the routing board's look, answering "if N requests for this model
 * arrived under the weight-robin strategy, how many would each credential take?".
 *
 * Read-only. It reads the stored configuration and credential list exactly as the routing board
 * does and never writes anything.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ProviderArtwork } from '@/components/common/ProviderArtwork';
import { AutocompleteInput } from '@/components/ui/AutocompleteInput';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { InfoTip } from '@/components/ui/Tooltip';
import { useHeaderRefresh } from '@/hooks/useHeaderRefresh';
import { useRevealGroup } from '@/hooks/motion';
import { buildRoutingBoard, routingApi } from '@/services/api/routing';
import { useAuthStore, useConfigStore, useThemeStore } from '@/stores';
import type { ResolvedTheme } from '@/types';
import type { RouteMemberState, RoutingBoard, RoutingModelCatalog } from '@/types/routing';
import { getErrorMessage } from '@/utils/helpers';
import { createSharedClock } from '@/utils/time/sharedClock';
import { collectModelOptions, neededChannels, neededCredentialModels } from './logic';
import { formatRoutingDuration } from './format';
import { memberIcon } from './memberIcon';
import { forecastWeightRobin, type ForecastRow } from './weightRobinForecast';
import styles from './WeightRobinForecastPage.module.scss';

const cooldownClock = createSharedClock({ intervalMs: 5_000 });

const EMPTY_CATALOG: RoutingModelCatalog = { channels: {}, credentials: {} };
const DEFAULT_REQUESTS = 100;
const MAX_REQUESTS = 1_000_000;

const readStrategyText = (raw: unknown): string => {
  const routing = (raw as { routing?: { strategy?: unknown } } | null)?.routing;
  return typeof routing?.strategy === 'string' ? routing.strategy.trim() : '';
};

const isWeightRobin = (text: string): boolean =>
  ['weight-robin', 'weightrobin', 'wr'].includes(text.toLowerCase().replace(/[\s_]+/g, '-'));

export function WeightRobinForecastPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const connectionStatus = useAuthStore((state) => state.connectionStatus);
  const fetchConfig = useConfigStore((state) => state.fetchConfig);
  const resolvedTheme: ResolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const nowMs = useSyncExternalStore(
    cooldownClock.subscribe,
    cooldownClock.getSnapshot,
    cooldownClock.getSnapshot
  );
  const revealRef = useRevealGroup<HTMLDivElement>();

  const [board, setBoard] = useState<RoutingBoard | null>(null);
  const [strategyText, setStrategyText] = useState('');
  const [catalog, setCatalog] = useState<RoutingModelCatalog>(EMPTY_CATALOG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState('');
  const [requestsText, setRequestsText] = useState(String(DEFAULT_REQUESTS));
  const requestRef = useRef(0);
  const catalogRef = useRef<RoutingModelCatalog>(EMPTY_CATALOG);

  const connected = connectionStatus === 'connected';

  const loadModels = useCallback((next: RoutingBoard, requestId: number) => {
    const isCurrent = () => requestId === requestRef.current;
    const known = catalogRef.current;
    const channels = neededChannels(next).filter((channel) => known.channels[channel] == null);
    const credentials = neededCredentialModels(next).filter(
      (name) => known.credentials[name] == null
    );
    const record = (kind: 'channels' | 'credentials', id: string, models: string[] | null) => {
      if (!isCurrent()) return;
      catalogRef.current = {
        ...catalogRef.current,
        [kind]: { ...catalogRef.current[kind], [id]: models },
      };
      setCatalog(catalogRef.current);
    };
    void routingApi.loadChannelModels(channels, (id, models) => record('channels', id, models));
    void routingApi.loadCredentialModels(credentials, (id, models) =>
      record('credentials', id, models)
    );
  }, []);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    const isCurrent = () => requestId === requestRef.current;
    if (!connected) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [config, files] = await Promise.all([fetchConfig(true), routingApi.listCredentials()]);
      if (!isCurrent()) return;
      const next = buildRoutingBoard(config.raw ?? {}, files);
      setBoard(next);
      setStrategyText(readStrategyText(config.raw));
      loadModels(next, requestId);
    } catch (err) {
      if (!isCurrent()) return;
      setError(getErrorMessage(err));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [connected, fetchConfig, loadModels]);

  useEffect(() => {
    void load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  useEffect(() => {
    // A new connection is a new backend: model lists are not shared across it.
    catalogRef.current = EMPTY_CATALOG;
    setCatalog(EMPTY_CATALOG);
  }, [connectionStatus]);

  useHeaderRefresh(load);

  const requests = useMemo(() => {
    const parsed = Math.floor(Number(requestsText));
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(MAX_REQUESTS, parsed);
  }, [requestsText]);
  const selectedModel = model.trim() || null;
  const forecast = useMemo(
    () => (board ? forecastWeightRobin(board, catalog, selectedModel, requests, nowMs) : null),
    [board, catalog, selectedModel, requests, nowMs]
  );
  const modelOptions = useMemo(
    () => (board ? collectModelOptions(board, catalog) : []),
    [board, catalog]
  );

  const stateChip = (row: ForecastRow): string | null => {
    const state: RouteMemberState = row.state;
    if (state === 'disabled') return t('routing.state_disabled');
    if (state === 'cooling') {
      return t('routing.state_cooling', { time: formatRoutingDuration(t, row.cooldownSeconds) });
    }
    if (state === 'blocked') return t('routing.state_blocked');
    if (state === 'unknown') return t('routing.state_unknown');
    if (state === 'ineligible') return t('routing.state_ineligible');
    return null;
  };

  const renderRow = (row: ForecastRow) => {
    const { member } = row;
    const icon = memberIcon(member, resolvedTheme);
    const chip = stateChip(row);
    const serving = row.share !== null;
    const width = row.share === null ? 0 : Math.max(1, row.share);
    return (
      <li
        key={member.key}
        className={serving ? styles.row : styles.rowIdle}
        data-member-key={member.key}
        data-state={row.state}
        title={[member.name, member.detail].filter(Boolean).join('\n')}
      >
        <span className={styles.icon} aria-hidden="true">
          <ProviderArtwork
            provider={member.kind === 'credential' ? member.family : undefined}
            src={icon}
          >
            <span>{member.name.charAt(0).toUpperCase()}</span>
          </ProviderArtwork>
        </span>
        <span className={styles.body}>
          <span className={styles.name}>{member.name}</span>
          <span className={styles.meta}>
            {[
              member.detail,
              t('weight_robin_forecast.weight_meta', { weight: row.weight, keys: row.keys }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
        {serving ? (
          <span className={styles.barCell}>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={styles.barFill} style={{ width: `${width}%` }} />
            </span>
            <span className={styles.share}>{t('routing.share', { share: row.share })}</span>
            <span className={styles.count}>
              {t('weight_robin_forecast.requests_count', { count: row.requests ?? 0 })}
            </span>
          </span>
        ) : chip ? (
          <span className={styles.chip}>{chip}</span>
        ) : null}
      </li>
    );
  };

  const renderBody = () => {
    if (loading && !board) {
      return (
        <div className={styles.skeletons} aria-busy="true" aria-label={t('routing.loading')}>
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} height={64} />
          ))}
        </div>
      );
    }
    if (error !== null && !board) {
      return (
        <EmptyState
          title={t('routing.load_failed', { message: error || t('common.unknown_error') })}
          action={
            <Button variant="secondary" onClick={() => void load()}>
              {t('routing.retry')}
            </Button>
          }
        />
      );
    }
    if (!board || !forecast) return null;
    if (board.members.length === 0) {
      return <EmptyState title={t('routing.empty_title')} description={t('routing.empty_desc')} />;
    }
    const showMismatch = strategyText !== '' && !isWeightRobin(strategyText);
    return (
      <div className={styles.layout}>
        {showMismatch ? (
          <p className={styles.notice} role="note">
            {t('weight_robin_forecast.strategy_mismatch', { strategy: strategyText })}
          </p>
        ) : null}

        <section className={styles.controls} aria-label={t('weight_robin_forecast.title')}>
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="wr-forecast-model">
              {t('weight_robin_forecast.model_label')}
              <InfoTip
                content={t('weight_robin_forecast.footnote')}
                label={t('weight_robin_forecast.model_label')}
              />
            </label>
            <AutocompleteInput
              value={model}
              onChange={setModel}
              options={modelOptions}
              placeholder={t('routing.model_placeholder')}
              wrapperClassName={styles.modelInput}
              className={styles.modelField}
              id="wr-forecast-model"
            />
          </div>
          <div className={styles.field}>
            <label className={styles.fieldLabel} htmlFor="wr-forecast-requests">
              {t('weight_robin_forecast.requests_label')}
            </label>
            <input
              id="wr-forecast-requests"
              className={styles.requestsInput}
              type="number"
              inputMode="numeric"
              min={0}
              max={MAX_REQUESTS}
              step={1}
              value={requestsText}
              onChange={(event) => setRequestsText(event.target.value)}
            />
          </div>
        </section>

        <section className={styles.summary} aria-label={t('weight_robin_forecast.summary')}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{forecast.serving}</span>
            <span className={styles.statLabel}>{t('weight_robin_forecast.stat_serving')}</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{forecast.totalWeight}</span>
            <span className={styles.statLabel}>{t('weight_robin_forecast.stat_total_weight')}</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{forecast.gcd}</span>
            <span className={styles.statLabel}>{t('weight_robin_forecast.stat_gcd')}</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{forecast.cycleLength}</span>
            <span className={styles.statLabel}>{t('weight_robin_forecast.stat_cycle')}</span>
          </div>
        </section>

        {forecast.serving === 0 ? (
          <EmptyState
            title={t('weight_robin_forecast.none_title')}
            description={t('weight_robin_forecast.none_desc')}
          />
        ) : null}

        <ul className={styles.list}>{forecast.rows.map(renderRow)}</ul>
      </div>
    );
  };

  return (
    <div className={styles.page} ref={revealRef}>
      <header className={styles.header}>
        <h1 className={styles.title} data-reveal>
          {t('weight_robin_forecast.title')}
        </h1>
        <p className={styles.subtitle}>{t('weight_robin_forecast.subtitle')}</p>
        <div className={styles.headerActions}>
          <Button variant="secondary" size="sm" onClick={() => navigate('/weight-robin-queue')}>
            {t('weight_robin_forecast.open_queue')}
          </Button>
        </div>
      </header>
      {renderBody()}
    </div>
  );
}
