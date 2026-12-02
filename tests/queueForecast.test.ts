import { describe, expect, test } from 'bun:test';
import {
  MAX_QUEUE_REQUESTS,
  forecastQueueGroup,
  parseQueueRequests,
} from '../src/features/routing/queueForecast';
import type { WeightRobinQueueEntry } from '../src/services/api/config';

const entry = (authId: string, weight: number, available = true): WeightRobinQueueEntry => ({
  authId,
  name: authId,
  provider: 'codex',
  weight,
  position: -1,
  inCycle: false,
  available,
  pickedCount: 0,
});

describe('queue forecast', () => {
  test('splits the request count by weight and keeps the total exact', () => {
    const split = forecastQueueGroup([entry('a', 6), entry('b', 3), entry('c', 1)], 100);
    expect(split.get('a')).toEqual({ share: 60, requests: 60 });
    expect(split.get('b')).toEqual({ share: 30, requests: 30 });
    expect(split.get('c')).toEqual({ share: 10, requests: 10 });

    const uneven = forecastQueueGroup([entry('a', 1), entry('b', 1), entry('c', 1)], 100);
    const sum = [...uneven.values()].reduce((acc, item) => acc + item.requests, 0);
    expect(sum).toBe(100);
  });

  test('unavailable entries take no traffic and do not dilute the others', () => {
    const split = forecastQueueGroup([entry('a', 4), entry('b', 4, false), entry('c', 4)], 10);
    expect(split.has('b')).toBe(false);
    expect(split.get('a')).toEqual({ share: 50, requests: 5 });
  });

  test('a zero weight counts as one, like the selector', () => {
    const split = forecastQueueGroup([entry('a', 0), entry('b', 1)], 10);
    expect(split.get('a')?.requests).toBe(5);
  });

  test('a group with nothing available yields an empty split', () => {
    expect(forecastQueueGroup([entry('a', 2, false)], 10).size).toBe(0);
  });

  test('request text is clamped to a sane whole number', () => {
    expect(parseQueueRequests('12.9')).toBe(12);
    expect(parseQueueRequests('-4')).toBe(0);
    expect(parseQueueRequests('abc')).toBe(0);
    expect(parseQueueRequests('999999999')).toBe(MAX_QUEUE_REQUESTS);
  });
});
