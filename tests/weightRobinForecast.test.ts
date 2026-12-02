import { describe, expect, test } from 'bun:test';
import {
  apportion,
  forecastWeightRobin,
  weightRobinWeight,
} from '../src/features/routing/weightRobinForecast';
import { buildRoutingBoard } from '../src/services/api/routing';
import type { AuthFileItem } from '../src/types/authFile';
import type { RoutingModelCatalog } from '../src/types/routing';

const RAW = {
  routing: { strategy: 'weight-robin' },
  'api-keys': {
    codex: [
      {
        name: 'opencode',
        priority: 6,
        models: [{ name: 'gpt-5', alias: 'gpt-5' }],
        keys: [{ 'api-key': 'sk-aaaaaaaa1111' }, { 'api-key': 'sk-bbbbbbbb2222' }],
      },
    ],
  },
};
const FILES: AuthFileItem[] = [
  { name: 'big.json', type: 'codex', email: 'big@example.com', priority: 4 },
  { name: 'zero.json', type: 'codex', email: 'zero@example.com', priority: 0 },
  { name: 'off.json', type: 'codex', email: 'off@example.com', priority: 9, disabled: true },
  { name: 'other.json', type: 'claude', email: 'other@example.com', priority: 5 },
];
const CATALOG: RoutingModelCatalog = {
  channels: {},
  credentials: {
    'big.json': ['gpt-5'],
    'zero.json': ['gpt-5'],
    'off.json': ['gpt-5'],
    'other.json': ['claude-opus'],
  },
};

describe('weight-robin forecast', () => {
  test('a priority of zero weighs one, like the selector', () => {
    expect(weightRobinWeight(0)).toBe(1);
    expect(weightRobinWeight(-3)).toBe(1);
    expect(weightRobinWeight(7)).toBe(7);
  });

  test('apportion keeps whole requests and the exact total', () => {
    expect(apportion([1, 1, 1], 100)).toEqual([34, 33, 33]);
    expect(apportion([6, 4, 1], 11)).toEqual([6, 4, 1]);
    expect(apportion([5, 5], 0)).toEqual([0, 0]);
    expect(apportion([0, 0], 10)).toEqual([0, 0]);
  });

  test('every serving credential joins one cycle regardless of tier', () => {
    const board = buildRoutingBoard(RAW, FILES);
    const forecast = forecastWeightRobin(board, CATALOG, 'gpt-5', 100, 0);
    const byName = new Map(forecast.rows.map((row) => [row.member.name, row]));

    expect(
      forecast.rows.filter((row) => row.member.name === 'opencode').map((row) => row.units)
    ).toEqual([6, 6]);
    expect(byName.get('big@example.com')?.units).toBe(4);
    expect(byName.get('zero@example.com')?.units).toBe(1);
    expect(forecast.totalWeight).toBe(17);
    expect(forecast.gcd).toBe(1);
    expect(forecast.cycleLength).toBe(17);
    expect(forecast.serving).toBe(4);

    const shares = forecast.rows.flatMap((row) => (row.share === null ? [] : [row.share]));
    expect(shares.reduce((sum, share) => sum + share, 0)).toBeCloseTo(100, 0);
    const requests = forecast.rows.flatMap((row) => (row.requests === null ? [] : [row.requests]));
    expect(requests.reduce((sum, count) => sum + count, 0)).toBe(100);
  });

  test('disabled and non-serving credentials take no traffic', () => {
    const board = buildRoutingBoard(RAW, FILES);
    const forecast = forecastWeightRobin(board, CATALOG, 'gpt-5', 100, 0);
    const byName = new Map(forecast.rows.map((row) => [row.member.name, row]));

    expect(byName.get('off@example.com')?.state).toBe('disabled');
    expect(byName.get('off@example.com')?.share).toBeNull();
    expect(byName.get('other@example.com')?.state).toBe('ineligible');
    expect(byName.get('other@example.com')?.requests).toBeNull();
    expect(forecast.rows.slice(0, 3).every((row) => row.share !== null)).toBe(true);
  });

  test('without a model every enabled credential counts', () => {
    const board = buildRoutingBoard(RAW, FILES);
    const forecast = forecastWeightRobin(board, CATALOG, null, 10, 0);
    expect(forecast.serving).toBe(5);
    expect(forecast.totalWeight).toBe(6 + 6 + 4 + 1 + 5);
  });

  test('a common factor shortens the cycle', () => {
    const board = buildRoutingBoard({ routing: { strategy: 'weight-robin' } }, [
      { name: 'a.json', type: 'codex', email: 'a@example.com', priority: 4 },
      { name: 'b.json', type: 'codex', email: 'b@example.com', priority: 6 },
    ]);
    const forecast = forecastWeightRobin(board, { channels: {}, credentials: {} }, null, 10, 0);
    expect(forecast.totalWeight).toBe(10);
    expect(forecast.gcd).toBe(2);
    expect(forecast.cycleLength).toBe(5);
    expect(forecast.rows.map((row) => row.requests)).toEqual([6, 4]);
  });

  test('no serving credential yields an empty forecast', () => {
    const board = buildRoutingBoard({}, [
      { name: 'a.json', type: 'codex', email: 'a@example.com', disabled: true },
    ]);
    const forecast = forecastWeightRobin(board, { channels: {}, credentials: {} }, null, 10, 0);
    expect(forecast.serving).toBe(0);
    expect(forecast.totalWeight).toBe(0);
    expect(forecast.cycleLength).toBe(0);
  });
});
