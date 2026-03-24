/**
 * Mix Shift Decomposition Utilities
 *
 * Implements Kitagawa-Oaxaca-Blinder (KOB) decomposition to break down
 * changes in an aggregate rate into mix effects and rate effects.
 *
 * Terminology:
 * - Volume (V): The weighting base (e.g., revenue)
 * - Rate (r): The rate being analyzed (e.g., gross margin %)
 * - Weight (w): Volume share = V_i / ΣV
 * - Aggregate Rate (R): Volume-weighted average rate = Σ(w_i × r_i)
 */

export interface SegmentData {
  id: string;
  name: string;
  volume: number;
  rate: number;
}

export interface PeriodData {
  segments: SegmentData[];
}

export type DecompositionMethod = 'paasche' | 'laspeyres' | 'shapley' | 'volume-weighted';

export interface SegmentAttribution {
  segmentId: string;
  segmentName: string;
  mixEffect: number;
  rateEffect: number;
  totalEffect: number;
  // Additional details for display
  weight0: number;
  weight1: number;
  rate0: number;
  rate1: number;
  weightChange: number;
  rateChange: number;
}

export interface DecompositionResult {
  method: DecompositionMethod;
  // Aggregate metrics
  aggregateRate0: number;
  aggregateRate1: number;
  totalChange: number;
  totalMixEffect: number;
  totalRateEffect: number;
  // Segment-level attributions
  segmentAttributions: SegmentAttribution[];
  // Volume totals for volume-weighted method
  totalVolume0: number;
  totalVolume1: number;
}

/**
 * Calculate volume weights from segment data
 */
export function calculateWeights(segments: SegmentData[]): Map<string, number> {
  const totalVolume = segments.reduce((sum, s) => sum + s.volume, 0);
  const weights = new Map<string, number>();

  for (const segment of segments) {
    weights.set(segment.id, totalVolume > 0 ? segment.volume / totalVolume : 0);
  }

  return weights;
}

/**
 * Calculate aggregate (volume-weighted average) rate
 */
export function calculateAggregateRate(segments: SegmentData[]): number {
  const totalVolume = segments.reduce((sum, s) => sum + s.volume, 0);
  if (totalVolume === 0) return 0;

  const weightedSum = segments.reduce((sum, s) => sum + s.volume * s.rate, 0);
  return weightedSum / totalVolume;
}

/**
 * Paasche decomposition (current period weights for rate effect)
 *
 * Mix effect: (w_i1 - w_i0) × (r_i0 - R_0)
 * Rate effect: w_i1 × (r_i1 - r_i0)
 *
 * Interpretation: What would have happened if only weights changed
 * (using base period rates), plus the rate change weighted by current weights.
 */
function decomposePaasche(
  period0: PeriodData,
  period1: PeriodData,
  segmentMap: Map<string, { s0: SegmentData; s1: SegmentData }>
): DecompositionResult {
  const weights0 = calculateWeights(period0.segments);
  const weights1 = calculateWeights(period1.segments);
  const R0 = calculateAggregateRate(period0.segments);
  const R1 = calculateAggregateRate(period1.segments);
  const totalVolume0 = period0.segments.reduce((sum, s) => sum + s.volume, 0);
  const totalVolume1 = period1.segments.reduce((sum, s) => sum + s.volume, 0);

  const segmentAttributions: SegmentAttribution[] = [];
  let totalMixEffect = 0;
  let totalRateEffect = 0;

  for (const [segmentId, { s0, s1 }] of segmentMap) {
    const w0 = weights0.get(segmentId) ?? 0;
    const w1 = weights1.get(segmentId) ?? 0;
    const r0 = s0.rate;
    const r1 = s1.rate;

    // Paasche formulas
    const mixEffect = (w1 - w0) * (r0 - R0);
    const rateEffect = w1 * (r1 - r0);
    const totalEffect = mixEffect + rateEffect;

    totalMixEffect += mixEffect;
    totalRateEffect += rateEffect;

    segmentAttributions.push({
      segmentId,
      segmentName: s1.name,
      mixEffect,
      rateEffect,
      totalEffect,
      weight0: w0,
      weight1: w1,
      rate0: r0,
      rate1: r1,
      weightChange: w1 - w0,
      rateChange: r1 - r0,
    });
  }

  return {
    method: 'paasche',
    aggregateRate0: R0,
    aggregateRate1: R1,
    totalChange: R1 - R0,
    totalMixEffect,
    totalRateEffect,
    segmentAttributions,
    totalVolume0,
    totalVolume1,
  };
}

/**
 * Laspeyres decomposition (base period weights for rate effect)
 *
 * Mix effect: (w_i1 - w_i0) × (r_i1 - R_1)
 * Rate effect: w_i0 × (r_i1 - r_i0)
 *
 * Interpretation: Rate change weighted by base period weights, plus
 * what would have happened if only weights changed (using current period rates).
 */
function decomposeLaspeyres(
  period0: PeriodData,
  period1: PeriodData,
  segmentMap: Map<string, { s0: SegmentData; s1: SegmentData }>
): DecompositionResult {
  const weights0 = calculateWeights(period0.segments);
  const weights1 = calculateWeights(period1.segments);
  const R0 = calculateAggregateRate(period0.segments);
  const R1 = calculateAggregateRate(period1.segments);
  const totalVolume0 = period0.segments.reduce((sum, s) => sum + s.volume, 0);
  const totalVolume1 = period1.segments.reduce((sum, s) => sum + s.volume, 0);

  const segmentAttributions: SegmentAttribution[] = [];
  let totalMixEffect = 0;
  let totalRateEffect = 0;

  for (const [segmentId, { s0, s1 }] of segmentMap) {
    const w0 = weights0.get(segmentId) ?? 0;
    const w1 = weights1.get(segmentId) ?? 0;
    const r0 = s0.rate;
    const r1 = s1.rate;

    // Laspeyres formulas
    const mixEffect = (w1 - w0) * (r1 - R1);
    const rateEffect = w0 * (r1 - r0);
    const totalEffect = mixEffect + rateEffect;

    totalMixEffect += mixEffect;
    totalRateEffect += rateEffect;

    segmentAttributions.push({
      segmentId,
      segmentName: s1.name,
      mixEffect,
      rateEffect,
      totalEffect,
      weight0: w0,
      weight1: w1,
      rate0: r0,
      rate1: r1,
      weightChange: w1 - w0,
      rateChange: r1 - r0,
    });
  }

  return {
    method: 'laspeyres',
    aggregateRate0: R0,
    aggregateRate1: R1,
    totalChange: R1 - R0,
    totalMixEffect,
    totalRateEffect,
    segmentAttributions,
    totalVolume0,
    totalVolume1,
  };
}

/**
 * Shapley (Fisher) decomposition - simple average of Paasche and Laspeyres
 *
 * This gives each period equal weight in the decomposition, providing
 * a symmetric treatment of the two periods.
 */
function decomposeShapley(
  period0: PeriodData,
  period1: PeriodData,
  segmentMap: Map<string, { s0: SegmentData; s1: SegmentData }>
): DecompositionResult {
  const paasche = decomposePaasche(period0, period1, segmentMap);
  const laspeyres = decomposeLaspeyres(period0, period1, segmentMap);

  const segmentAttributions: SegmentAttribution[] = paasche.segmentAttributions.map((p, i) => {
    const l = laspeyres.segmentAttributions[i];
    return {
      ...p,
      mixEffect: (p.mixEffect + l.mixEffect) / 2,
      rateEffect: (p.rateEffect + l.rateEffect) / 2,
      totalEffect: (p.totalEffect + l.totalEffect) / 2,
    };
  });

  return {
    method: 'shapley',
    aggregateRate0: paasche.aggregateRate0,
    aggregateRate1: paasche.aggregateRate1,
    totalChange: paasche.totalChange,
    totalMixEffect: (paasche.totalMixEffect + laspeyres.totalMixEffect) / 2,
    totalRateEffect: (paasche.totalRateEffect + laspeyres.totalRateEffect) / 2,
    segmentAttributions,
    totalVolume0: paasche.totalVolume0,
    totalVolume1: paasche.totalVolume1,
  };
}

/**
 * Volume-weighted decomposition (Backdoor Criterion)
 *
 * Weighted average of Paasche and Laspeyres where weights are each period's
 * share of total volume across both periods:
 *   w_LY = V0 / (V0 + V1)
 *   w_TY = V1 / (V0 + V1)
 *
 * This weights each decomposition by its period's relative economic importance.
 */
function decomposeVolumeWeighted(
  period0: PeriodData,
  period1: PeriodData,
  segmentMap: Map<string, { s0: SegmentData; s1: SegmentData }>
): DecompositionResult {
  const paasche = decomposePaasche(period0, period1, segmentMap);
  const laspeyres = decomposeLaspeyres(period0, period1, segmentMap);

  const totalVolume0 = period0.segments.reduce((sum, s) => sum + s.volume, 0);
  const totalVolume1 = period1.segments.reduce((sum, s) => sum + s.volume, 0);
  const combinedVolume = totalVolume0 + totalVolume1;

  // Weights for the two methods
  const wLaspeyres = combinedVolume > 0 ? totalVolume0 / combinedVolume : 0.5;
  const wPaasche = combinedVolume > 0 ? totalVolume1 / combinedVolume : 0.5;

  const segmentAttributions: SegmentAttribution[] = paasche.segmentAttributions.map((p, i) => {
    const l = laspeyres.segmentAttributions[i];
    return {
      ...p,
      mixEffect: wPaasche * p.mixEffect + wLaspeyres * l.mixEffect,
      rateEffect: wPaasche * p.rateEffect + wLaspeyres * l.rateEffect,
      totalEffect: wPaasche * p.totalEffect + wLaspeyres * l.totalEffect,
    };
  });

  return {
    method: 'volume-weighted',
    aggregateRate0: paasche.aggregateRate0,
    aggregateRate1: paasche.aggregateRate1,
    totalChange: paasche.totalChange,
    totalMixEffect: wPaasche * paasche.totalMixEffect + wLaspeyres * laspeyres.totalMixEffect,
    totalRateEffect: wPaasche * paasche.totalRateEffect + wLaspeyres * laspeyres.totalRateEffect,
    segmentAttributions,
    totalVolume0,
    totalVolume1,
  };
}

/**
 * Build a map of segments that exist in both periods
 * Segments are matched by ID
 */
function buildSegmentMap(
  period0: PeriodData,
  period1: PeriodData
): Map<string, { s0: SegmentData; s1: SegmentData }> {
  const map0 = new Map(period0.segments.map(s => [s.id, s]));
  const map1 = new Map(period1.segments.map(s => [s.id, s]));

  const result = new Map<string, { s0: SegmentData; s1: SegmentData }>();

  // Get all unique segment IDs
  const allIds = new Set([...map0.keys(), ...map1.keys()]);

  for (const id of allIds) {
    const s0 = map0.get(id);
    const s1 = map1.get(id);

    if (s0 && s1) {
      // Segment exists in both periods
      result.set(id, { s0, s1 });
    } else if (s0) {
      // Segment only in period 0 - treat as zero volume/rate in period 1
      result.set(id, {
        s0,
        s1: { ...s0, volume: 0, rate: 0 },
      });
    } else if (s1) {
      // Segment only in period 1 - treat as zero volume/rate in period 0
      result.set(id, {
        s0: { ...s1, volume: 0, rate: 0 },
        s1,
      });
    }
  }

  return result;
}

/**
 * Main decomposition function
 *
 * Takes two periods of segment data and decomposes the change in aggregate
 * rate into mix and rate effects using the specified method.
 */
export function decompose(
  period0: PeriodData,
  period1: PeriodData,
  method: DecompositionMethod
): DecompositionResult {
  const segmentMap = buildSegmentMap(period0, period1);

  switch (method) {
    case 'paasche':
      return decomposePaasche(period0, period1, segmentMap);
    case 'laspeyres':
      return decomposeLaspeyres(period0, period1, segmentMap);
    case 'shapley':
      return decomposeShapley(period0, period1, segmentMap);
    case 'volume-weighted':
      return decomposeVolumeWeighted(period0, period1, segmentMap);
  }
}

export type DisplayMode = 'bps' | 'units';

/**
 * Format a number as a percentage string
 */
export function formatPercent(value: number, decimals: number = 2): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

/**
 * Format a number as basis points
 */
export function formatBps(value: number, decimals: number = 0): string {
  return `${(value * 10000).toFixed(decimals)} bps`;
}

/**
 * Format a metric value (no conversion, just formatting)
 */
export function formatMetric(value: number, decimals: number = 2): string {
  return value.toFixed(decimals);
}

/**
 * Format a change/effect value based on display mode
 * - 'bps': multiply by 10000 and show as basis points
 * - 'units': show raw value
 */
export function formatChange(value: number, mode: DisplayMode, decimals: number = 2): string {
  if (mode === 'bps') {
    return `${(value * 10000).toFixed(0)} bps`;
  }
  return value.toFixed(decimals);
}
