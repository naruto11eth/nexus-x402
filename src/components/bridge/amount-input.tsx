'use client';

import { useId } from 'react';

interface AmountInputProps {
  value: string;
  onChange: (value: string) => void;
  token: string;
  maxAmount?: string;
  onMax?: () => void;
  disabled?: boolean;
  error?: string;
}

export function AmountInput({
  value,
  onChange,
  token,
  maxAmount,
  onMax,
  disabled = false,
  error,
}: AmountInputProps) {
  const inputId = useId();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    // Allow only valid decimal numbers
    if (val === '' || /^\d*\.?\d*$/.test(val)) {
      onChange(val);
    }
  };

  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium text-gray-400 mb-2">
        Amount
      </label>
      <div
        className={`flex items-center gap-2 p-3 bg-gray-800 rounded-lg border transition-colors ${
          error ? 'border-red-500' : 'border-gray-600 focus-within:border-green-500'
        }`}
      >
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={handleChange}
          disabled={disabled}
          placeholder="0.00"
          className="flex-1 bg-transparent text-xl font-medium text-white placeholder-gray-500 outline-none disabled:opacity-50"
        />
        <div className="flex items-center gap-2">
          {onMax && (
            <button
              type="button"
              onClick={onMax}
              disabled={disabled}
              className="px-2 py-1 text-xs font-medium text-green-400 hover:text-green-300 bg-green-400/10 rounded transition-colors disabled:opacity-50"
            >
              MAX
            </button>
          )}
          <div className="flex items-center gap-1 px-2 py-1 bg-gray-700 rounded">
            <div className="w-5 h-5 rounded-full bg-gray-600 flex items-center justify-center text-xs font-bold">
              {token.slice(0, 1)}
            </div>
            <span className="text-sm font-medium text-white">{token}</span>
          </div>
        </div>
      </div>
      {maxAmount && (
        <p className="mt-1 text-xs text-gray-500">
          Available: {parseFloat(maxAmount).toFixed(4)} {token}
        </p>
      )}
      {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}
