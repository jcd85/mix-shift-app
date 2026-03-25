import { DecompositionResult, DisplayMode, formatMetric, formatChange } from '../utils/decomposition';

interface ResultsTableProps {
  result: DecompositionResult;
  displayMode: DisplayMode;
}

// Format weight as percentage (weights are always 0-1)
function formatWeight(value: number, decimals: number = 1): string {
  return `${(value * 100).toFixed(decimals)}%`;
}

export function ResultsTable({ result, displayMode }: ResultsTableProps) {
  const {
    aggregateRate0,
    aggregateRate1,
    totalChange,
    totalMixEffect,
    totalRateEffect,
    segmentAttributions,
  } = result;

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-lg font-semibold mb-4 text-gray-800">
        Decomposition Details
      </h3>

      {/* Segment Detail Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[850px]">
          <thead>
            <tr className="border-b-2 border-gray-200">
              <th className="text-left py-2 px-2 font-medium text-gray-600">
                Segment
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600">
                Weight A
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600">
                Weight B
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600">
                Δ Weight
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600">
                Metric A
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600">
                Metric B
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600">
                Δ Metric
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600 bg-blue-50">
                Mix Effect
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600 bg-green-50">
                Rate Effect
              </th>
              <th className="text-right py-2 px-2 font-medium text-gray-600 bg-purple-50">
                Total
              </th>
            </tr>
          </thead>
          <tbody>
            {segmentAttributions.map((seg) => (
              <tr key={seg.segmentId} className="border-b border-gray-100">
                <td className="py-2 px-2 font-medium text-gray-800">
                  {seg.segmentName || seg.segmentId}
                </td>
                <td className="py-2 px-2 text-right text-gray-600">
                  {formatWeight(seg.weight0)}
                </td>
                <td className="py-2 px-2 text-right text-gray-600">
                  {formatWeight(seg.weight1)}
                </td>
                <td
                  className={`py-2 px-2 text-right ${
                    seg.weightChange >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {seg.weightChange >= 0 ? '+' : ''}
                  {formatWeight(seg.weightChange)}
                </td>
                <td className="py-2 px-2 text-right text-gray-600">
                  {formatMetric(seg.rate0)}
                </td>
                <td className="py-2 px-2 text-right text-gray-600">
                  {formatMetric(seg.rate1)}
                </td>
                <td
                  className={`py-2 px-2 text-right ${
                    seg.rateChange >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {seg.rateChange >= 0 ? '+' : ''}
                  {formatChange(seg.rateChange, displayMode)}
                </td>
                <td
                  className={`py-2 px-2 text-right bg-blue-50 font-medium ${
                    seg.mixEffect >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {seg.mixEffect >= 0 ? '+' : ''}
                  {formatChange(seg.mixEffect, displayMode)}
                </td>
                <td
                  className={`py-2 px-2 text-right bg-green-50 font-medium ${
                    seg.rateEffect >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {seg.rateEffect >= 0 ? '+' : ''}
                  {formatChange(seg.rateEffect, displayMode)}
                </td>
                <td
                  className={`py-2 px-2 text-right bg-purple-50 font-medium ${
                    seg.totalEffect >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {seg.totalEffect >= 0 ? '+' : ''}
                  {formatChange(seg.totalEffect, displayMode)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-300 font-semibold">
              <td className="py-2 px-2 text-gray-800">Total</td>
              <td className="py-2 px-2 text-right text-gray-600">100.0%</td>
              <td className="py-2 px-2 text-right text-gray-600">100.0%</td>
              <td className="py-2 px-2 text-right text-gray-500">—</td>
              <td className="py-2 px-2 text-right text-gray-600">
                {formatMetric(aggregateRate0)}
              </td>
              <td className="py-2 px-2 text-right text-gray-600">
                {formatMetric(aggregateRate1)}
              </td>
              <td
                className={`py-2 px-2 text-right ${
                  totalChange >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {totalChange >= 0 ? '+' : ''}
                {formatChange(totalChange, displayMode)}
              </td>
              <td
                className={`py-2 px-2 text-right bg-blue-50 ${
                  totalMixEffect >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {totalMixEffect >= 0 ? '+' : ''}
                {formatChange(totalMixEffect, displayMode)}
              </td>
              <td
                className={`py-2 px-2 text-right bg-green-50 ${
                  totalRateEffect >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {totalRateEffect >= 0 ? '+' : ''}
                {formatChange(totalRateEffect, displayMode)}
              </td>
              <td
                className={`py-2 px-2 text-right bg-purple-50 ${
                  totalChange >= 0 ? 'text-green-600' : 'text-red-600'
                }`}
              >
                {totalChange >= 0 ? '+' : ''}
                {formatChange(totalChange, displayMode)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
