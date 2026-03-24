import { DecompositionMethod } from '../utils/decomposition';

interface MethodSelectorProps {
  method: DecompositionMethod;
  onMethodChange: (method: DecompositionMethod) => void;
}

const methods: { value: DecompositionMethod; label: string; subLabel?: string; description: string }[] = [
  {
    value: 'volume-weighted',
    label: 'Volume-Weighted Average',
    subLabel: '(Backdoor Criterion)',
    description: 'Weighted average of Paasche/Laspeyres by period volume share. This is consistent with a causal inference backdoor criterion adjustment methodology.',
  },
  {
    value: 'shapley',
    label: 'Simple Average',
    subLabel: '(Shapley/Fisher)',
    description: 'Simple average of Paasche and Laspeyres methods.',
  },
  {
    value: 'paasche',
    label: 'Control for Period A Mix',
    subLabel: '(Paasche)',
    description: 'Applies Period B Mix to Period A volume.',
  },
  {
    value: 'laspeyres',
    label: 'Control for Period B Mix',
    subLabel: '(Laspeyres)',
    description: 'Applies Period A Mix to Period B volume.',
  },
];

export function MethodSelector({ method, onMethodChange }: MethodSelectorProps) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <h3 className="text-sm font-medium text-gray-700 mb-3">Decomposition Method</h3>
      <div className="flex flex-wrap gap-2">
        {methods.map((m) => (
          <button
            key={m.value}
            onClick={() => onMethodChange(m.value)}
            className={`px-3 py-2 text-sm rounded-lg border transition-colors ${
              method === m.value
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-700 border-gray-300 hover:border-blue-400 hover:bg-blue-50'
            }`}
            title={m.description}
          >
            <span>{m.label}</span>
            {m.subLabel && (
              <span className={`block text-xs italic ${
                method === m.value ? 'text-blue-200' : 'text-gray-400'
              }`}>
                {m.subLabel}
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-500">
        {methods.find((m) => m.value === method)?.description}
      </p>
    </div>
  );
}
