import { describe, it, expect } from 'vitest';
import {
  calculateWeights,
  calculateAggregateRate,
  decompose,
  SegmentData,
  PeriodData,
} from './decomposition';

// Helper to create segment data
function segment(id: string, name: string, volume: number, rate: number): SegmentData {
  return { id, name, volume, rate };
}

describe('calculateWeights', () => {
  it('calculates correct weights for simple case', () => {
    const segments = [
      segment('a', 'A', 100, 0.1),
      segment('b', 'B', 300, 0.2),
      segment('c', 'C', 100, 0.3),
    ];
    const weights = calculateWeights(segments);

    expect(weights.get('a')).toBeCloseTo(0.2);
    expect(weights.get('b')).toBeCloseTo(0.6);
    expect(weights.get('c')).toBeCloseTo(0.2);
  });

  it('handles empty segments', () => {
    const weights = calculateWeights([]);
    expect(weights.size).toBe(0);
  });

  it('handles zero total volume', () => {
    const segments = [
      segment('a', 'A', 0, 0.1),
      segment('b', 'B', 0, 0.2),
    ];
    const weights = calculateWeights(segments);
    expect(weights.get('a')).toBe(0);
    expect(weights.get('b')).toBe(0);
  });
});

describe('calculateAggregateRate', () => {
  it('calculates correct weighted average rate', () => {
    const segments = [
      segment('a', 'A', 100, 0.1), // 20% weight, 10% rate
      segment('b', 'B', 300, 0.2), // 60% weight, 20% rate
      segment('c', 'C', 100, 0.3), // 20% weight, 30% rate
    ];
    // Expected: 0.2*0.1 + 0.6*0.2 + 0.2*0.3 = 0.02 + 0.12 + 0.06 = 0.20
    expect(calculateAggregateRate(segments)).toBeCloseTo(0.2);
  });

  it('handles single segment', () => {
    const segments = [segment('a', 'A', 500, 0.15)];
    expect(calculateAggregateRate(segments)).toBeCloseTo(0.15);
  });

  it('returns zero for empty segments', () => {
    expect(calculateAggregateRate([])).toBe(0);
  });
});

describe('decompose', () => {
  // Test data: Two periods with clear mix and rate changes
  const period0: PeriodData = {
    segments: [
      segment('high', 'High Margin', 400, 0.40), // 40% weight, 40% rate
      segment('low', 'Low Margin', 600, 0.20),   // 60% weight, 20% rate
    ],
  };
  // Period 0 aggregate rate: 0.4*0.4 + 0.6*0.2 = 0.16 + 0.12 = 0.28

  const period1: PeriodData = {
    segments: [
      segment('high', 'High Margin', 600, 0.45), // 60% weight, 45% rate
      segment('low', 'Low Margin', 400, 0.15),   // 40% weight, 15% rate
    ],
  };
  // Period 1 aggregate rate: 0.6*0.45 + 0.4*0.15 = 0.27 + 0.06 = 0.33

  it('calculates correct aggregate rates', () => {
    const result = decompose(period0, period1, 'paasche');

    expect(result.aggregateRate0).toBeCloseTo(0.28);
    expect(result.aggregateRate1).toBeCloseTo(0.33);
    expect(result.totalChange).toBeCloseTo(0.05);
  });

  it('Paasche: mix + rate effects sum to total change', () => {
    const result = decompose(period0, period1, 'paasche');

    expect(result.totalMixEffect + result.totalRateEffect).toBeCloseTo(result.totalChange);

    // Segment effects also sum correctly
    const segmentTotalMix = result.segmentAttributions.reduce((sum, s) => sum + s.mixEffect, 0);
    const segmentTotalRate = result.segmentAttributions.reduce((sum, s) => sum + s.rateEffect, 0);

    expect(segmentTotalMix).toBeCloseTo(result.totalMixEffect);
    expect(segmentTotalRate).toBeCloseTo(result.totalRateEffect);
  });

  it('Laspeyres: mix + rate effects sum to total change', () => {
    const result = decompose(period0, period1, 'laspeyres');

    expect(result.totalMixEffect + result.totalRateEffect).toBeCloseTo(result.totalChange);

    const segmentTotalMix = result.segmentAttributions.reduce((sum, s) => sum + s.mixEffect, 0);
    const segmentTotalRate = result.segmentAttributions.reduce((sum, s) => sum + s.rateEffect, 0);

    expect(segmentTotalMix).toBeCloseTo(result.totalMixEffect);
    expect(segmentTotalRate).toBeCloseTo(result.totalRateEffect);
  });

  it('Shapley: mix + rate effects sum to total change', () => {
    const result = decompose(period0, period1, 'shapley');

    expect(result.totalMixEffect + result.totalRateEffect).toBeCloseTo(result.totalChange);
  });

  it('Volume-weighted: mix + rate effects sum to total change', () => {
    const result = decompose(period0, period1, 'volume-weighted');

    expect(result.totalMixEffect + result.totalRateEffect).toBeCloseTo(result.totalChange);
  });

  it('Shapley is average of Paasche and Laspeyres', () => {
    const paasche = decompose(period0, period1, 'paasche');
    const laspeyres = decompose(period0, period1, 'laspeyres');
    const shapley = decompose(period0, period1, 'shapley');

    expect(shapley.totalMixEffect).toBeCloseTo(
      (paasche.totalMixEffect + laspeyres.totalMixEffect) / 2
    );
    expect(shapley.totalRateEffect).toBeCloseTo(
      (paasche.totalRateEffect + laspeyres.totalRateEffect) / 2
    );
  });

  it('volume-weighted uses correct period weights', () => {
    const vw = decompose(period0, period1, 'volume-weighted');

    // Period 0 volume = 1000, Period 1 volume = 1000
    // So weights should be 0.5 each, same as Shapley in this case
    const shapley = decompose(period0, period1, 'shapley');

    expect(vw.totalMixEffect).toBeCloseTo(shapley.totalMixEffect);
    expect(vw.totalRateEffect).toBeCloseTo(shapley.totalRateEffect);
  });

  it('volume-weighted differs from Shapley when volumes differ', () => {
    const period0Unequal: PeriodData = {
      segments: [
        segment('high', 'High Margin', 200, 0.40),
        segment('low', 'Low Margin', 300, 0.20),
      ],
    };
    // Total volume = 500

    const period1Unequal: PeriodData = {
      segments: [
        segment('high', 'High Margin', 900, 0.45),
        segment('low', 'Low Margin', 600, 0.15),
      ],
    };
    // Total volume = 1500

    const paasche = decompose(period0Unequal, period1Unequal, 'paasche');
    const laspeyres = decompose(period0Unequal, period1Unequal, 'laspeyres');
    const shapley = decompose(period0Unequal, period1Unequal, 'shapley');
    const vw = decompose(period0Unequal, period1Unequal, 'volume-weighted');

    // Shapley: 50/50 average
    expect(shapley.totalMixEffect).toBeCloseTo(
      (paasche.totalMixEffect + laspeyres.totalMixEffect) / 2
    );

    // Volume-weighted: 25% Laspeyres (period 0), 75% Paasche (period 1)
    const expectedMix = 0.75 * paasche.totalMixEffect + 0.25 * laspeyres.totalMixEffect;
    expect(vw.totalMixEffect).toBeCloseTo(expectedMix);

    // They should not be equal
    expect(Math.abs(vw.totalMixEffect - shapley.totalMixEffect)).toBeGreaterThan(0.001);
  });

  it('handles segments appearing in only one period', () => {
    const p0: PeriodData = {
      segments: [
        segment('existing', 'Existing', 500, 0.30),
        segment('removed', 'Removed', 500, 0.20),
      ],
    };

    const p1: PeriodData = {
      segments: [
        segment('existing', 'Existing', 800, 0.35),
        segment('new', 'New', 200, 0.25),
      ],
    };

    const result = decompose(p0, p1, 'paasche');

    // Should have 3 segments in attributions
    expect(result.segmentAttributions.length).toBe(3);

    // Effects should still sum to total change
    expect(result.totalMixEffect + result.totalRateEffect).toBeCloseTo(result.totalChange);
  });

  it('Paasche mix effect formula is correct', () => {
    // For 'high' segment:
    // w0 = 0.4, w1 = 0.6, r0 = 0.4, R0 = 0.28
    // Mix effect = (0.6 - 0.4) * (0.4 - 0.28) = 0.2 * 0.12 = 0.024
    const result = decompose(period0, period1, 'paasche');
    const highSegment = result.segmentAttributions.find(s => s.segmentId === 'high');

    expect(highSegment?.mixEffect).toBeCloseTo(0.024);
  });

  it('Paasche rate effect formula is correct', () => {
    // For 'high' segment:
    // w1 = 0.6, r0 = 0.4, r1 = 0.45
    // Rate effect = 0.6 * (0.45 - 0.4) = 0.6 * 0.05 = 0.03
    const result = decompose(period0, period1, 'paasche');
    const highSegment = result.segmentAttributions.find(s => s.segmentId === 'high');

    expect(highSegment?.rateEffect).toBeCloseTo(0.03);
  });

  it('Laspeyres mix effect formula is correct', () => {
    // For 'high' segment:
    // w0 = 0.4, w1 = 0.6, r1 = 0.45, R1 = 0.33
    // Mix effect = (0.6 - 0.4) * (0.45 - 0.33) = 0.2 * 0.12 = 0.024
    const result = decompose(period0, period1, 'laspeyres');
    const highSegment = result.segmentAttributions.find(s => s.segmentId === 'high');

    expect(highSegment?.mixEffect).toBeCloseTo(0.024);
  });

  it('Laspeyres rate effect formula is correct', () => {
    // For 'high' segment:
    // w0 = 0.4, r0 = 0.4, r1 = 0.45
    // Rate effect = 0.4 * (0.45 - 0.4) = 0.4 * 0.05 = 0.02
    const result = decompose(period0, period1, 'laspeyres');
    const highSegment = result.segmentAttributions.find(s => s.segmentId === 'high');

    expect(highSegment?.rateEffect).toBeCloseTo(0.02);
  });
});

describe('edge cases', () => {
  it('handles identical periods (no change)', () => {
    const period: PeriodData = {
      segments: [
        segment('a', 'A', 500, 0.25),
        segment('b', 'B', 500, 0.35),
      ],
    };

    const result = decompose(period, period, 'paasche');

    expect(result.totalChange).toBeCloseTo(0);
    expect(result.totalMixEffect).toBeCloseTo(0);
    expect(result.totalRateEffect).toBeCloseTo(0);
  });

  it('handles pure rate change (no mix change)', () => {
    const p0: PeriodData = {
      segments: [
        segment('a', 'A', 500, 0.20),
        segment('b', 'B', 500, 0.30),
      ],
    };

    const p1: PeriodData = {
      segments: [
        segment('a', 'A', 500, 0.25), // Rate increased
        segment('b', 'B', 500, 0.35), // Rate increased
      ],
    };

    const result = decompose(p0, p1, 'paasche');

    // Mix should be zero (weights unchanged)
    expect(result.totalMixEffect).toBeCloseTo(0);
    // Rate should equal total change
    expect(result.totalRateEffect).toBeCloseTo(result.totalChange);
  });

  it('handles pure mix change (no rate change)', () => {
    const p0: PeriodData = {
      segments: [
        segment('high', 'High', 400, 0.40),
        segment('low', 'Low', 600, 0.20),
      ],
    };

    const p1: PeriodData = {
      segments: [
        segment('high', 'High', 600, 0.40), // Volume changed, rate same
        segment('low', 'Low', 400, 0.20),   // Volume changed, rate same
      ],
    };

    const result = decompose(p0, p1, 'paasche');

    // Rate effect should be zero
    expect(result.totalRateEffect).toBeCloseTo(0);
    // Mix should equal total change
    expect(result.totalMixEffect).toBeCloseTo(result.totalChange);
  });
});
