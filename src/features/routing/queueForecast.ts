import type { WeightRobinQueueEntry } from '@/services/api/config';
import { apportion, weightRobinWeight } from './weightRobinForecast';

export const DEFAULT_QUEUE_REQUESTS = 100;
export const MAX_QUEUE_REQUESTS = 1_000_000;

export interface QueueForecastShare {
  share: number;
  requests: number;
}

export function parseQueueRequests(text: string): number {
  const parsed = Math.floor(Number(text));
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.min(MAX_QUEUE_REQUESTS, parsed);
}

/** Expected split of `requests` over the available entries of one model group, keyed by auth id. */
export function forecastQueueGroup(
  entries: readonly WeightRobinQueueEntry[],
  requests: number
): Map<string, QueueForecastShare> {
  const serving = entries.filter((entry) => entry.available);
  const weights = serving.map((entry) => weightRobinWeight(entry.weight));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const counts = apportion(weights, requests);
  const result = new Map<string, QueueForecastShare>();
  serving.forEach((entry, index) => {
    result.set(entry.authId, {
      share: Math.round((weights[index] / total) * 1000) / 10,
      requests: counts[index],
    });
  });
  return result;
}
