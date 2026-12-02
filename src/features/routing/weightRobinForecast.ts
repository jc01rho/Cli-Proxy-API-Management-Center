/**
 * Weight-robin forecast: how requests for one model would be split under CPA's `weight-robin`
 * strategy, computed from the stored configuration alone.
 *
 * Unlike the tier-scoped strategies, weight-robin ignores tiers: every available credential that
 * can serve the model joins one shuffled cycle, and a credential's configured priority is its
 * weight (0 counts as 1). Within a cycle each credential appears exactly weight/gcd times, so
 * the long-run split is weight over total weight. Runtime state CPA does not expose (session
 * pinning, WebSocket preference, API-key cooldowns) is not reflected.
 */

import type {
  RouteMemberState,
  RoutingBoard,
  RoutingMember,
  RoutingModelCatalog,
} from '@/types/routing';
import { activeCooldownSeconds, memberModels, memberServesModel } from './logic';

export interface ForecastRow {
  member: RoutingMember;
  state: RouteMemberState;
  /** Cycle weight of one key: the configured priority, 0 counting as 1. */
  weight: number;
  /** Keys the member schedules; each key is its own entry in the cycle. */
  keys: number;
  /** Weight the member adds to the cycle: weight times keys (0 unless serving). */
  units: number;
  /** Share of all requests in percent, one decimal; null unless serving. */
  share: number | null;
  /** Expected requests out of the forecast total; null unless serving. */
  requests: number | null;
  /** Seconds left of a blocking cooldown, for the cooling state. */
  cooldownSeconds: number;
}

export interface WeightRobinForecast {
  /** Serving members first (largest share first), then the rest by name. */
  rows: ForecastRow[];
  totalWeight: number;
  /** Greatest common divisor of the serving weights; the cycle is normalized by it. */
  gcd: number;
  /** Selections after which the cycle repeats: total weight divided by gcd. */
  cycleLength: number;
  serving: number;
}

const gcdOf = (left: number, right: number): number =>
  right === 0 ? left : gcdOf(right, left % right);

export const weightRobinWeight = (priority: number): number => (priority > 0 ? priority : 1);

/** Splits `total` over `units` so the parts are whole numbers that add up to `total`. */
export function apportion(units: readonly number[], total: number): number[] {
  const sum = units.reduce((acc, value) => acc + value, 0);
  if (sum <= 0 || total <= 0) return units.map(() => 0);
  const exact = units.map((value) => (value / sum) * total);
  const parts = exact.map(Math.floor);
  let rest = total - parts.reduce((acc, value) => acc + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);
  for (const { index } of order) {
    if (rest <= 0) break;
    parts[index] += 1;
    rest -= 1;
  }
  return parts;
}

export function forecastWeightRobin(
  board: RoutingBoard,
  catalog: RoutingModelCatalog,
  model: string | null,
  requests: number,
  nowMs: number
): WeightRobinForecast {
  const rows: ForecastRow[] = board.members.map((member) => {
    const weight = weightRobinWeight(member.priority);
    const models = model ? memberModels(member, catalog) : [];
    const cooldownSeconds = activeCooldownSeconds(member, model, nowMs);
    let state: RouteMemberState = 'serving';
    if (member.disabled) state = 'disabled';
    else if (model && models === null) state = 'unknown';
    else if (model && !memberServesModel(member, models ?? [], model, board.forceModelPrefix)) {
      state = 'ineligible';
    } else if (cooldownSeconds > 0) state = 'cooling';
    else if (member.unavailable && !member.cooldowns?.records) state = 'blocked';
    const units = state === 'serving' ? weight * member.keyCount : 0;
    return {
      member,
      state,
      weight,
      keys: member.keyCount,
      units,
      share: null,
      requests: null,
      cooldownSeconds,
    };
  });

  const serving = rows.filter((row) => row.units > 0);
  const totalWeight = serving.reduce((acc, row) => acc + row.units, 0);
  const gcd = serving.reduce((acc, row) => gcdOf(acc, row.weight), 0) || 1;
  const counts = apportion(
    serving.map((row) => row.units),
    requests
  );
  serving.forEach((row, index) => {
    row.share = Math.round((row.units / totalWeight) * 1000) / 10;
    row.requests = counts[index];
  });

  const rank = (row: ForecastRow) => (row.units > 0 ? 0 : 1);
  rows.sort(
    (left, right) =>
      rank(left) - rank(right) ||
      right.units - left.units ||
      left.member.name.localeCompare(right.member.name)
  );
  return {
    rows,
    totalWeight,
    gcd,
    cycleLength: totalWeight > 0 ? totalWeight / gcd : 0,
    serving: serving.length,
  };
}
