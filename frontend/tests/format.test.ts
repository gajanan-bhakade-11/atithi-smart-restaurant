import { describe, expect, it } from 'vitest';
import { formatInr, ORDER_STATUS_META } from '../src/lib/format';
import { ALLOWED_ORDER_TRANSITIONS, OrderStatus } from '@atithi/shared';

describe('Frontend formatters and shared order workflow', () => {
  it('formats INR currency properly', () => {
    expect(formatInr(260)).toContain('260');
    expect(formatInr(1299.5)).toContain('1,299.50');
  });

  it('defines display metadata for every order status', () => {
    for (const status of Object.values(OrderStatus)) {
      expect(ORDER_STATUS_META[status]).toBeTruthy();
      expect(ALLOWED_ORDER_TRANSITIONS[status]).toBeDefined();
    }
  });
});
