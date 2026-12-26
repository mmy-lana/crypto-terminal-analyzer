// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { describeExecutionError } from '../errorCopy';
import {
  MAKER_FEE_RATE,
  TAKER_FEE_RATE,
  applySlippage,
  availableCash,
  executeMarketOrder,
  placeLimitOrder,
  reservedCash,
} from '../engine';
import { CryptoAsset, OrderRecord, StorageSchema } from '../../types/terminal';

/**
 * The insufficient-funds sentence tells the operator a concrete size to reduce
 * to. That sentence is only useful if the engine accepts the size it names:
 * following the advice must not produce the same rejection again.
 *
 * These tests drive the real engine rather than re-deriving the arithmetic, so
 * a change to slippage, the fee rates or the escrow breaks them immediately.
 */

const ASSET: CryptoAsset = {
  id: 'bitcoin',
  symbol: 'BTC',
  name: 'Bitcoin',
  currentPrice: 100,
  change24h: 0,
  high24h: 110,
  low24h: 90,
  volume24h: 1_000_000,
  sparkline: [100],
  marketCap: 1_000_000_000,
  lastUpdated: '2026-01-01T00:00:00.000Z',
};

function makeSchema(overrides: Partial<StorageSchema> = {}): StorageSchema {
  return {
    version: 1,
    cashBalance: 1000,
    initialDeposit: 1000,
    holdings: {},
    orders: [],
    transactions: [],
    watchlist: ['BTC'],
    logs: [],
    lastCheckpoint: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

/** The size the operator is told to reduce to, parsed back out of the copy. */
function advisedAmount(message: string): number {
  const match = /reduce the amount to ([\d.]+) BTC/i.exec(message);
  expect(match, `no size in: ${message}`).not.toBeNull();
  return Number(match![1]);
}

const marketBuyContext = (schema: StorageSchema) => ({
  symbol: 'BTC',
  cash: availableCash(schema),
  position: 0,
  markPrice: ASSET.currentPrice,
  price: applySlippage(ASSET.currentPrice, 'BUY' as const),
  feeRate: TAKER_FEE_RATE,
});

const limitBuyContext = (schema: StorageSchema, limitPrice: number) => ({
  symbol: 'BTC',
  cash: availableCash(schema),
  position: 0,
  markPrice: ASSET.currentPrice,
  price: limitPrice,
  feeRate: MAKER_FEE_RATE,
});

describe('insufficient-funds advice is actionable', () => {
  it('names a market-buy size the engine accepts', () => {
    const schema = makeSchema();

    const refused = executeMarketOrder(schema, ASSET, 'BUY', 500);
    expect(refused.success).toBe(false);
    expect(refused.error).toBe('INSUFFICIENT_FUNDS');

    const amount = advisedAmount(
      describeExecutionError('INSUFFICIENT_FUNDS', marketBuyContext(schema))
    );
    const accepted = executeMarketOrder(schema, ASSET, 'BUY', amount);
    expect(accepted.success, `advised ${amount} BTC was still refused`).toBe(true);
  });

  it('names a size that works when resting buy limits have escrowed cash', () => {
    const placed = placeLimitOrder(makeSchema(), ASSET, 'BUY', 5, 100);
    expect(placed.success).toBe(true);
    const schemaAfterLimit = placed.updatedSchema;
    expect(reservedCash(schemaAfterLimit)).toBeGreaterThan(0);

    const refused = executeMarketOrder(schemaAfterLimit, ASSET, 'BUY', 500);
    expect(refused.success).toBe(false);

    const amount = advisedAmount(
      describeExecutionError('INSUFFICIENT_FUNDS', marketBuyContext(schemaAfterLimit))
    );
    const accepted = executeMarketOrder(schemaAfterLimit, ASSET, 'BUY', amount);
    expect(accepted.success, `advised ${amount} BTC was still refused`).toBe(true);
  });

  it('names a limit-buy size the engine accepts at the limit price and maker rate', () => {
    const schema = makeSchema();

    const refused = placeLimitOrder(schema, ASSET, 'BUY', 500, 100);
    expect(refused.success).toBe(false);
    expect(refused.error).toBe('INSUFFICIENT_FUNDS');

    const amount = advisedAmount(
      describeExecutionError('INSUFFICIENT_FUNDS', limitBuyContext(schema, 100))
    );
    const accepted = placeLimitOrder(schema, ASSET, 'BUY', amount, 100);
    expect(accepted.success, `advised ${amount} BTC was still refused`).toBe(true);
  });

  it('never advises more than the balance can cover, even at float precision', () => {
    // 0.07 / (1.00005 * 1.0004) is not exactly representable; rounding the copy
    // up would name a size the engine then refuses.
    const schema = makeSchema({ cashBalance: 0.07, initialDeposit: 0.07 });

    for (const amount of [1, 0.7, 0.01]) {
      const message = describeExecutionError('INSUFFICIENT_FUNDS', marketBuyContext(schema));
      const advised = advisedAmount(message);
      const cost = applySlippage(ASSET.currentPrice, 'BUY') * advised * (1 + TAKER_FEE_RATE);
      expect(cost, `advised ${advised} costs ${cost} of ${availableCash(schema)}`).toBeLessThanOrEqual(
        availableCash(schema) + Number.EPSILON
      );
      void amount;
    }
  });

  it('falls back to a reset hint when the cash cannot buy any size', () => {
    const schema = makeSchema({ cashBalance: 0, initialDeposit: 0, orders: [] as OrderRecord[] });

    const message = describeExecutionError('INSUFFICIENT_FUNDS', marketBuyContext(schema));
    expect(message).toMatch(/cannot buy any size/i);
  });
});
