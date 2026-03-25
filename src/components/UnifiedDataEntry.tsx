import { useState, useRef, useEffect } from 'react';
import { SegmentData } from '../utils/decomposition';

// Format a number with commas for display
function formatWithCommas(value: number | string): string {
  if (value === '' || value === 0) return '';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '';
  // For decimals, preserve precision; for integers, just add commas
  const parts = num.toString().split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

// Parse a formatted string back to a number
function parseFormattedNumber(value: string): number {
  const cleaned = value.replace(/,/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

interface SegmentRow {
  id: string;
  name: string;
  volumeA: number;
  rateA: number;
  volumeB: number;
  rateB: number;
}

interface UnifiedDataEntryProps {
  segments: SegmentRow[];
  onSegmentsChange: (segments: SegmentRow[]) => void;
}

export type { SegmentRow };

export function segmentRowsToPeriods(rows: SegmentRow[]): {
  period0: SegmentData[];
  period1: SegmentData[];
} {
  return {
    period0: rows.map((r) => ({
      id: r.id,
      name: r.name,
      volume: r.volumeA,
      rate: r.rateA,
    })),
    period1: rows.map((r) => ({
      id: r.id,
      name: r.name,
      volume: r.volumeB,
      rate: r.rateB,
    })),
  };
}

interface PasteRow {
  segment: string;
  volumeA: string;
  rateA: string;
  volumeB: string;
  rateB: string;
}

const emptyPasteRows: PasteRow[] = Array(8).fill(null).map(() => ({
  segment: '',
  volumeA: '',
  rateA: '',
  volumeB: '',
  rateB: '',
}));

type PasteField = keyof PasteRow;
const PASTE_FIELDS: PasteField[] = ['segment', 'volumeA', 'rateA', 'volumeB', 'rateB'];

export function UnifiedDataEntry({
  segments,
  onSegmentsChange,
}: UnifiedDataEntryProps) {
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [pasteRows, setPasteRows] = useState<PasteRow[]>(emptyPasteRows);
  const [focusedCell, setFocusedCell] = useState<{ row: number; field: PasteField } | null>(null);
  const pasteAreaRef = useRef<HTMLDivElement>(null);

  const handleChange = (
    index: number,
    field: keyof SegmentRow,
    value: string
  ) => {
    const newSegments = [...segments];
    if (field === 'name' || field === 'id') {
      newSegments[index] = { ...newSegments[index], [field]: value };
    } else {
      const numValue = parseFormattedNumber(value);
      newSegments[index] = {
        ...newSegments[index],
        [field]: numValue,
      };
    }
    onSegmentsChange(newSegments);
  };

  const handleMetricChange = (
    index: number,
    field: 'rateA' | 'rateB',
    value: string
  ) => {
    // Store metric values as-is (no conversion)
    handleChange(index, field, value);
  };

  const addSegment = () => {
    const newId = `segment-${Date.now()}`;
    onSegmentsChange([
      ...segments,
      { id: newId, name: '', volumeA: 0, rateA: 0, volumeB: 0, rateB: 0 },
    ]);
  };

  const removeSegment = (index: number) => {
    if (segments.length > 1) {
      onSegmentsChange(segments.filter((_, i) => i !== index));
    }
  };

  const parseCsvToPasteRows = (csv: string): PasteRow[] => {
    const lines = csv
      .trim()
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const rows: PasteRow[] = [];

    for (const line of lines) {
      // Only split on tabs to preserve commas in currency values like "$1,234,567.89"
      // Spreadsheets use tabs to separate cells when copying
      let parts: string[];
      if (line.includes('\t')) {
        parts = line.split('\t').map((p) => p.trim());
      } else {
        // No tabs - treat as single value
        parts = [line.trim()];
      }

      if (parts.length >= 5) {
        rows.push({
          segment: parts[0],
          volumeA: parts[1],
          rateA: parts[2],
          volumeB: parts[3],
          rateB: parts[4],
        });
      } else if (parts.length >= 1 && parts[0]) {
        // Partial row - fill what we can
        rows.push({
          segment: parts[0] || '',
          volumeA: parts[1] || '',
          rateA: parts[2] || '',
          volumeB: parts[3] || '',
          rateB: parts[4] || '',
        });
      }
    }

    // Pad with empty rows to maintain minimum grid size
    while (rows.length < 8) {
      rows.push({ segment: '', volumeA: '', rateA: '', volumeB: '', rateB: '' });
    }

    return rows;
  };

  const pasteRowsToSegments = (rows: PasteRow[]): SegmentRow[] => {
    return rows
      .filter((row) => row.segment.trim() !== '')
      .map((row) => {
        const volumeA = parseFloat(row.volumeA.replace(/[,$]/g, '')) || 0;
        let rateA = parseFloat(row.rateA.replace(/[%$,]/g, '')) || 0;
        const volumeB = parseFloat(row.volumeB.replace(/[,$]/g, '')) || 0;
        let rateB = parseFloat(row.rateB.replace(/[%$,]/g, '')) || 0;

        // Store metrics as-is (no automatic conversion)

        return {
          id: `segment-${row.segment.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}-${Math.random()}`,
          name: row.segment,
          volumeA,
          rateA,
          volumeB,
          rateB,
        };
      });
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text');

    const lines = text.trim().split('\n').map(line => line.trim()).filter(line => line.length > 0);

    if (lines.length === 0) return;

    // Parse each line into columns - ONLY split on tabs to preserve commas in currency values
    // Spreadsheets (Excel, Google Sheets) use tabs to separate cells when copying
    const pastedData = lines.map(line => {
      // If line contains tabs, split by tabs only
      if (line.includes('\t')) {
        return line.split('\t').map(cell => cell.trim());
      }
      // If no tabs, treat the entire line as a single cell value
      return [line.trim()];
    });

    // If we have a focused cell, paste starting from there
    if (focusedCell) {
      const startRow = focusedCell.row;
      const startColIndex = PASTE_FIELDS.indexOf(focusedCell.field);

      const newRows = [...pasteRows];

      for (let i = 0; i < pastedData.length; i++) {
        const targetRow = startRow + i;

        // Add more rows if needed
        while (targetRow >= newRows.length) {
          newRows.push({ segment: '', volumeA: '', rateA: '', volumeB: '', rateB: '' });
        }

        for (let j = 0; j < pastedData[i].length; j++) {
          const targetColIndex = startColIndex + j;
          if (targetColIndex < PASTE_FIELDS.length) {
            const field = PASTE_FIELDS[targetColIndex];
            newRows[targetRow] = { ...newRows[targetRow], [field]: pastedData[i][j] };
          }
        }
      }

      setPasteRows(newRows);
    } else {
      // No focused cell - use the old behavior (full table paste)
      const parsed = parseCsvToPasteRows(text);
      setPasteRows(parsed);
    }
  };

  const handlePasteRowChange = (
    index: number,
    field: keyof PasteRow,
    value: string
  ) => {
    const newRows = [...pasteRows];
    newRows[index] = { ...newRows[index], [field]: value };
    setPasteRows(newRows);
  };

  const handleCsvImport = () => {
    const rows = pasteRowsToSegments(pasteRows);
    if (rows.length > 0) {
      onSegmentsChange(rows);
    }
    setShowCsvModal(false);
    setPasteRows(emptyPasteRows);
  };

  const handleOpenModal = () => {
    setPasteRows(emptyPasteRows);
    setShowCsvModal(true);
  };

  const handleCloseModal = () => {
    setShowCsvModal(false);
    setPasteRows(emptyPasteRows);
  };

  // Focus the paste area when modal opens
  useEffect(() => {
    if (showCsvModal && pasteAreaRef.current) {
      pasteAreaRef.current.focus();
    }
  }, [showCsvModal]);

  const validRowCount = pasteRows.filter((r) => r.segment.trim() !== '').length;

  // Calculate totals and aggregate rates
  const totalVolumeA = segments.reduce((sum, s) => sum + s.volumeA, 0);
  const totalVolumeB = segments.reduce((sum, s) => sum + s.volumeB, 0);
  const aggregateRateA =
    totalVolumeA > 0
      ? segments.reduce((sum, s) => sum + s.volumeA * s.rateA, 0) / totalVolumeA
      : 0;
  const aggregateRateB =
    totalVolumeB > 0
      ? segments.reduce((sum, s) => sum + s.volumeB * s.rateB, 0) / totalVolumeB
      : 0;

  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold text-gray-800">Segment Data</h3>
        <button
          onClick={handleOpenModal}
          className="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          Paste from Spreadsheet
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[750px]">
          <thead>
            <tr className="border-b-2 border-gray-200">
              <th
                rowSpan={2}
                className="text-left py-2 px-2 font-medium text-gray-600 align-bottom"
              >
                Segment
              </th>
              <th
                colSpan={3}
                className="text-center py-1 px-2 font-medium text-gray-600 border-b border-gray-200 bg-blue-50"
              >
                Period A (Base)
              </th>
              <th
                colSpan={3}
                className="text-center py-1 px-2 font-medium text-gray-600 border-b border-gray-200 bg-green-50"
              >
                Period B (Comparison)
              </th>
              <th rowSpan={2} className="w-10"></th>
            </tr>
            <tr className="border-b border-gray-200">
              <th className="text-right py-1 px-2 font-medium text-gray-500 bg-blue-50">
                Volume
              </th>
              <th className="text-right py-1 px-2 font-medium text-gray-500 bg-blue-50">
                Metric
              </th>
              <th className="text-right py-1 px-2 font-medium text-gray-500 bg-blue-50">
                Weight
              </th>
              <th className="text-right py-1 px-2 font-medium text-gray-500 bg-green-50">
                Volume
              </th>
              <th className="text-right py-1 px-2 font-medium text-gray-500 bg-green-50">
                Metric
              </th>
              <th className="text-right py-1 px-2 font-medium text-gray-500 bg-green-50">
                Weight
              </th>
            </tr>
          </thead>
          <tbody>
            {segments.map((segment, index) => {
              const weightA =
                totalVolumeA > 0 ? segment.volumeA / totalVolumeA : 0;
              const weightB =
                totalVolumeB > 0 ? segment.volumeB / totalVolumeB : 0;
              return (
                <tr key={segment.id} className="border-b border-gray-100">
                  <td className="py-2 px-2">
                    <input
                      type="text"
                      value={segment.name}
                      onChange={(e) =>
                        handleChange(index, 'name', e.target.value)
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="Segment name"
                    />
                  </td>
                  <td className="py-2 px-2 bg-blue-50/30">
                    <input
                      type="text"
                      value={formatWithCommas(segment.volumeA)}
                      onChange={(e) =>
                        handleChange(index, 'volumeA', e.target.value)
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </td>
                  <td className="py-2 px-2 bg-blue-50/30">
                    <input
                      type="text"
                      value={formatWithCommas(segment.rateA)}
                      onChange={(e) =>
                        handleMetricChange(index, 'rateA', e.target.value)
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </td>
                  <td className="py-2 px-2 text-right text-gray-500 bg-blue-50/30">
                    {(weightA * 100).toFixed(1)}%
                  </td>
                  <td className="py-2 px-2 bg-green-50/30">
                    <input
                      type="text"
                      value={formatWithCommas(segment.volumeB)}
                      onChange={(e) =>
                        handleChange(index, 'volumeB', e.target.value)
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </td>
                  <td className="py-2 px-2 bg-green-50/30">
                    <input
                      type="text"
                      value={formatWithCommas(segment.rateB)}
                      onChange={(e) =>
                        handleMetricChange(index, 'rateB', e.target.value)
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded text-right focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="0"
                    />
                  </td>
                  <td className="py-2 px-2 text-right text-gray-500 bg-green-50/30">
                    {(weightB * 100).toFixed(1)}%
                  </td>
                  <td className="py-2 px-1">
                    <button
                      onClick={() => removeSegment(index)}
                      disabled={segments.length <= 1}
                      className="text-red-500 hover:text-red-700 disabled:text-gray-300 disabled:cursor-not-allowed p-1"
                      title="Remove segment"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-300 font-medium">
              <td className="py-2 px-2 text-gray-700">Total / Aggregate</td>
              <td className="py-2 px-2 text-right text-gray-700 bg-blue-50/30">
                {totalVolumeA.toLocaleString()}
              </td>
              <td className="py-2 px-2 text-right text-gray-700 bg-blue-50/30">
                {aggregateRateA.toFixed(2)}
              </td>
              <td className="py-2 px-2 text-right text-gray-500 bg-blue-50/30">
                100.0%
              </td>
              <td className="py-2 px-2 text-right text-gray-700 bg-green-50/30">
                {totalVolumeB.toLocaleString()}
              </td>
              <td className="py-2 px-2 text-right text-gray-700 bg-green-50/30">
                {aggregateRateB.toFixed(2)}
              </td>
              <td className="py-2 px-2 text-right text-gray-500 bg-green-50/30">
                100.0%
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <button
        onClick={addSegment}
        className="mt-3 text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 4v16m8-8H4"
          />
        </svg>
        Add Segment
      </button>

      {/* CSV Paste Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-4xl mx-4">
            <h3 className="text-lg font-semibold mb-2">
              Paste Data from Spreadsheet
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Select the cells below and paste (Ctrl+V) your data from Excel or Google Sheets.
            </p>

            {/* Spreadsheet-like table — thead/tbody share column widths natively */}
            <div
              ref={pasteAreaRef}
              tabIndex={0}
              onPaste={handlePaste}
              className="border-2 border-gray-300 rounded-lg overflow-hidden focus:border-blue-500 focus:outline-none"
            >
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-sm border-collapse">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-gray-100 border-b-2 border-gray-300">
                      <th className="px-3 py-2 font-semibold text-left text-gray-700 border-r border-gray-300">
                        Segment
                      </th>
                      <th className="px-3 py-2 font-semibold text-right text-gray-700 border-r border-gray-300 bg-blue-50">
                        Volume A
                      </th>
                      <th className="px-3 py-2 font-semibold text-right text-gray-700 border-r border-gray-300 bg-blue-50">
                        Metric A
                      </th>
                      <th className="px-3 py-2 font-semibold text-right text-gray-700 border-r border-gray-300 bg-green-50">
                        Volume B
                      </th>
                      <th className="px-3 py-2 font-semibold text-right text-gray-700 bg-green-50">
                        Metric B
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pasteRows.map((row, index) => (
                      <tr
                        key={index}
                        className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                      >
                        <td className="border-r border-b border-gray-200 p-0">
                          <input
                            type="text"
                            value={row.segment}
                            onChange={(e) =>
                              handlePasteRowChange(index, 'segment', e.target.value)
                            }
                            onFocus={() => setFocusedCell({ row: index, field: 'segment' })}
                            onPaste={handlePaste}
                            className="w-full px-3 py-2 text-sm bg-transparent focus:outline-none focus:bg-blue-50"
                            placeholder={index === 0 ? 'e.g. Premium' : ''}
                          />
                        </td>
                        <td className="border-r border-b border-gray-200 p-0 bg-blue-50/30">
                          <input
                            type="text"
                            value={row.volumeA}
                            onChange={(e) =>
                              handlePasteRowChange(index, 'volumeA', e.target.value)
                            }
                            onFocus={() => setFocusedCell({ row: index, field: 'volumeA' })}
                            onPaste={handlePaste}
                            className="w-full px-3 py-2 text-sm text-right bg-transparent focus:outline-none focus:bg-blue-100"
                            placeholder={index === 0 ? '1000000' : ''}
                          />
                        </td>
                        <td className="border-r border-b border-gray-200 p-0 bg-blue-50/30">
                          <input
                            type="text"
                            value={row.rateA}
                            onChange={(e) =>
                              handlePasteRowChange(index, 'rateA', e.target.value)
                            }
                            onFocus={() => setFocusedCell({ row: index, field: 'rateA' })}
                            onPaste={handlePaste}
                            className="w-full px-3 py-2 text-sm text-right bg-transparent focus:outline-none focus:bg-blue-100"
                            placeholder={index === 0 ? '25' : ''}
                          />
                        </td>
                        <td className="border-r border-b border-gray-200 p-0 bg-green-50/30">
                          <input
                            type="text"
                            value={row.volumeB}
                            onChange={(e) =>
                              handlePasteRowChange(index, 'volumeB', e.target.value)
                            }
                            onFocus={() => setFocusedCell({ row: index, field: 'volumeB' })}
                            onPaste={handlePaste}
                            className="w-full px-3 py-2 text-sm text-right bg-transparent focus:outline-none focus:bg-green-100"
                            placeholder={index === 0 ? '1200000' : ''}
                          />
                        </td>
                        <td className="border-b border-gray-200 p-0 bg-green-50/30">
                          <input
                            type="text"
                            value={row.rateB}
                            onChange={(e) =>
                              handlePasteRowChange(index, 'rateB', e.target.value)
                            }
                            onFocus={() => setFocusedCell({ row: index, field: 'rateB' })}
                            onPaste={handlePaste}
                            className="w-full px-3 py-2 text-sm text-right bg-transparent focus:outline-none focus:bg-green-100"
                            placeholder={index === 0 ? '28' : ''}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-between items-center mt-4">
              <span className="text-sm text-gray-500">
                {validRowCount > 0
                  ? `${validRowCount} segment${validRowCount !== 1 ? 's' : ''} ready to import`
                  : 'Paste or type your data above'}
              </span>
              <div className="flex gap-3">
                <button
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCsvImport}
                  disabled={validRowCount === 0}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Import {validRowCount > 0 ? `(${validRowCount})` : ''}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
