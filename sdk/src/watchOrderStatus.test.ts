import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Keypair } from '@stellar/stellar-sdk';
import { CropSupplyClient, Order, OrderStatus } from './client';

function makeOrder(status: OrderStatus, id = '1'): Order {
  return {
    id,
    contractId: '10',
    buyer: Keypair.random().publicKey(),
    amount: '10000000',
    orderedAt: '1700000000',
    status,
    deliveredAt: null,
    refundedAt: null,
  };
}

function makeClient(): CropSupplyClient {
  return new CropSupplyClient({
    rpcUrl: 'https://soroban-testnet.stellar.org',
    networkPassphrase: 'Test SDF Network ; September 2015',
    contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
    signer: Keypair.random(),
  });
}

describe('CropSupplyClient.watchOrderStatus', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('polls at the default 5-second interval and notifies on status changes', async () => {
    const client = makeClient();
    const getOrderSpy = vi
      .spyOn(client, 'getOrder')
      .mockResolvedValueOnce(makeOrder(OrderStatus.Pending))
      .mockResolvedValueOnce(makeOrder(OrderStatus.Pending))
      .mockResolvedValueOnce(makeOrder(OrderStatus.Shipped))
      .mockResolvedValueOnce(makeOrder(OrderStatus.Delivered));

    const seen: OrderStatus[] = [];
    const stop = client.watchOrderStatus('42', (status) => {
      seen.push(status);
    });

    // Initial poll resolves Pending (no change callback by default)
    await vi.advanceTimersByTimeAsync(0);
    expect(getOrderSpy).toHaveBeenCalledTimes(1);
    expect(getOrderSpy).toHaveBeenCalledWith('42');
    expect(seen).toEqual([]);

    // After 5s: still Pending -> no callback
    await vi.advanceTimersByTimeAsync(5_000);
    expect(getOrderSpy).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([]);

    // After 10s: Shipped -> callback invoked
    await vi.advanceTimersByTimeAsync(5_000);
    expect(getOrderSpy).toHaveBeenCalledTimes(3);
    expect(seen).toEqual([OrderStatus.Shipped]);

    // After 15s: Delivered -> callback invoked
    await vi.advanceTimersByTimeAsync(5_000);
    expect(getOrderSpy).toHaveBeenCalledTimes(4);
    expect(seen).toEqual([OrderStatus.Shipped, OrderStatus.Delivered]);

    stop();
  });

  it('supports a custom polling interval and stops polling when cleanup is called', async () => {
    const client = makeClient();
    const getOrderSpy = vi
      .spyOn(client, 'getOrder')
      .mockResolvedValueOnce(makeOrder(OrderStatus.Pending))
      .mockResolvedValueOnce(makeOrder(OrderStatus.Shipped))
      .mockResolvedValue(makeOrder(OrderStatus.Delivered));

    const seen: OrderStatus[] = [];
    const stop = client.watchOrderStatus('7', (s) => seen.push(s), {
      intervalMs: 1_000,
    });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(seen).toEqual([OrderStatus.Shipped]);

    stop();

    await vi.advanceTimersByTimeAsync(5_000);
    expect(getOrderSpy).toHaveBeenCalledTimes(2);
    expect(seen).toEqual([OrderStatus.Shipped]);
  });

  it('accepts numeric interval shorthand and emitInitial option', async () => {
    const client = makeClient();
    vi.spyOn(client, 'getOrder')
      .mockResolvedValueOnce(makeOrder(OrderStatus.Pending))
      .mockResolvedValueOnce(makeOrder(OrderStatus.Refunded));

    const seen: OrderStatus[] = [];
    const stop = client.watchOrderStatus('9', (s) => seen.push(s), {
      intervalMs: 2_000,
      emitInitial: true,
    });

    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toEqual([OrderStatus.Pending]);

    await vi.advanceTimersByTimeAsync(2_000);
    expect(seen).toEqual([OrderStatus.Pending, OrderStatus.Refunded]);

    stop();
  });

  it('forwards polling errors to onError and recovers on subsequent polls', async () => {
    const client = makeClient();
    const pollErr = new Error('transient RPC error');
    vi.spyOn(client, 'getOrder')
      .mockResolvedValueOnce(makeOrder(OrderStatus.Pending))
      .mockRejectedValueOnce(pollErr)
      .mockResolvedValueOnce(makeOrder(OrderStatus.Shipped));

    const seen: OrderStatus[] = [];
    const errors: unknown[] = [];
    const stop = client.watchOrderStatus('11', (s) => seen.push(s), {
      intervalMs: 1_000,
      onError: (e) => errors.push(e),
    });

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(errors).toEqual([pollErr]);
    expect(seen).toEqual([]);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(seen).toEqual([OrderStatus.Shipped]);

    stop();
  });

  it('rejects non-positive polling intervals', () => {
    const client = makeClient();
    expect(() => client.watchOrderStatus('1', () => {}, 0)).toThrow(RangeError);
    expect(() =>
      client.watchOrderStatus('1', () => {}, { intervalMs: -100 })
    ).toThrow(RangeError);
  });
});
