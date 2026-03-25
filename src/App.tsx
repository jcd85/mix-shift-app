import { useState, useMemo } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { DecompositionMethod, DisplayMode, decompose, formatMetric, formatChange } from './utils/decomposition';
import {
  UnifiedDataEntry,
  SegmentRow,
  segmentRowsToPeriods,
} from './components/UnifiedDataEntry';
import { MethodSelector } from './components/MethodSelector';
import { ResultsTable } from './components/ResultsTable';

// Sample data from Mix Shift Definition and Methodology.xlsx (top 5 segments)
// Volume = Revenue, Metric = Gross Margin %
const sampleSegments: SegmentRow[] = [
  {
    id: 'segment-1',
    name: 'Segment 1',
    volumeA: 2466990,
    rateA: 0.461,
    volumeB: 2594874,
    rateB: 0.433,
  },
  {
    id: 'segment-2',
    name: 'Segment 2',
    volumeA: 1082450,
    rateA: 0.419,
    volumeB: 1657990,
    rateB: 0.399,
  },
  {
    id: 'segment-3',
    name: 'Segment 3',
    volumeA: 917093,
    rateA: 0.391,
    volumeB: 1099197,
    rateB: 0.375,
  },
  {
    id: 'segment-4',
    name: 'Segment 4',
    volumeA: 683101,
    rateA: 0.446,
    volumeB: 701143,
    rateB: 0.430,
  },
  {
    id: 'segment-5',
    name: 'Segment 5',
    volumeA: 224344,
    rateA: 0.502,
    volumeB: 486534,
    rateB: 0.404,
  },
];

function App() {
  const [segments, setSegments] = useState<SegmentRow[]>(sampleSegments);
  const [method, setMethod] = useState<DecompositionMethod>('volume-weighted');
  const [showResults, setShowResults] = useState(true);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('bps');

  const { period0, period1 } = useMemo(
    () => segmentRowsToPeriods(segments),
    [segments]
  );

  const result = useMemo(() => {
    if (!showResults) return null;
    if (
      segments.length === 0 ||
      segments.every((s) => s.volumeA === 0) ||
      segments.every((s) => s.volumeB === 0)
    ) {
      return null;
    }
    return decompose({ segments: period0 }, { segments: period1 }, method);
  }, [period0, period1, method, showResults, segments]);

  const handleReset = () => {
    setSegments(sampleSegments);
    setShowResults(true);
  };

  return (
    <>
    <Analytics />
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Mix Shift Deconfounding Tool
          </h1>
          <p className="mt-2 text-gray-600">
            Decompose changes in aggregate rates into mix and rate effects using
            Kitagawa-Oaxaca-Blinder attribution.
          </p>
        </div>

        {/* Method Selector */}
        <div className="mb-6">
          <MethodSelector method={method} onMethodChange={setMethod} />
        </div>

        {/* Summary Stats */}
        {result && (
          <div className="mb-6 bg-white rounded-lg shadow p-4">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-sm font-medium text-gray-700">Results Summary</h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-500">Display changes as:</span>
                <select
                  value={displayMode}
                  onChange={(e) => setDisplayMode(e.target.value as DisplayMode)}
                  className="text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="bps">Basis Points</option>
                  <option value="units">Base Units</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div>
                <div className="text-xs text-gray-500 uppercase tracking-wider">
                  Period A Metric
                </div>
                <div className="text-2xl font-semibold text-gray-800">
                  {formatMetric(result.aggregateRate0)}
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase tracking-wider">
                  Period B Metric
                </div>
                <div className="text-2xl font-semibold text-gray-800">
                  {formatMetric(result.aggregateRate1)}
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase tracking-wider">
                  Total Change
                </div>
                <div
                  className={`text-2xl font-semibold ${
                    result.totalChange >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {result.totalChange >= 0 ? '+' : ''}
                  {formatChange(result.totalChange, displayMode)}
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase tracking-wider">
                  Mix Effect
                </div>
                <div
                  className={`text-2xl font-semibold ${
                    result.totalMixEffect >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {result.totalMixEffect >= 0 ? '+' : ''}
                  {formatChange(result.totalMixEffect, displayMode)}
                </div>
              </div>
              <div>
                <div className="text-xs text-gray-500 uppercase tracking-wider">
                  Rate Effect
                </div>
                <div
                  className={`text-2xl font-semibold ${
                    result.totalRateEffect >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {result.totalRateEffect >= 0 ? '+' : ''}
                  {formatChange(result.totalRateEffect, displayMode)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Unified Data Entry */}
        <div className="mb-6">
          <UnifiedDataEntry
            segments={segments}
            onSegmentsChange={setSegments}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-4 mb-8">
          <button
            onClick={handleReset}
            className="px-6 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-medium"
          >
            Reset to Sample Data
          </button>
        </div>

        {/* Results */}
        {result && (
          <div className="space-y-6">
            <ResultsTable result={result} displayMode={displayMode} />
          </div>
        )}

        {/* Footer */}
        <div className="mt-12 text-center text-sm text-gray-500">
          <p>
            Mix shift decomposition using{' '}
            <a
              href="https://en.wikipedia.org/wiki/Blinder%E2%80%93Oaxaca_decomposition"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              Kitagawa-Oaxaca-Blinder
            </a>{' '}
            attribution methodology.
          </p>
        </div>
      </div>
    </div>
    </>
  );
}

export default App;
