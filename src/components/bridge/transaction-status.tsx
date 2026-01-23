'use client';

import type { BridgeStep, BridgeStatus } from '@/types/nexus';

interface TransactionStatusProps {
  status: BridgeStatus;
  steps: BridgeStep[];
  error: string | null;
  explorerUrl: string | null;
}

function StepIndicator({ step, index }: { step: BridgeStep; index: number }) {
  const getStatusIcon = () => {
    switch (step.status) {
      case 'complete':
        return (
          <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        );
      case 'active':
        return (
          <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center animate-pulse">
            <div className="w-3 h-3 rounded-full bg-white" />
          </div>
        );
      case 'error':
        return (
          <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
            <svg className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        );
      default:
        return (
          <div className="w-6 h-6 rounded-full bg-gray-600 flex items-center justify-center text-xs text-gray-400">
            {index + 1}
          </div>
        );
    }
  };

  return (
    <div className="flex items-center gap-3">
      {getStatusIcon()}
      <span
        className={`text-sm ${
          step.status === 'complete'
            ? 'text-green-400'
            : step.status === 'active'
              ? 'text-white'
              : step.status === 'error'
                ? 'text-red-400'
                : 'text-gray-500'
        }`}
      >
        {step.description}
      </span>
    </div>
  );
}

export function TransactionStatus({ status, steps, error, explorerUrl }: TransactionStatusProps) {
  if (status === 'idle' && steps.length === 0) {
    return (
      <div className="bg-gray-900 rounded-xl p-6 border border-gray-700">
        <h3 className="text-lg font-semibold text-white mb-4">Transaction Status</h3>
        <p className="text-gray-500 text-sm text-center py-8">
          Enter an amount and click Bridge to start a transaction
        </p>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-white">Transaction Status</h3>
        {status === 'bridging' && (
          <div className="flex items-center gap-2 text-sm text-green-400">
            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Processing
          </div>
        )}
        {status === 'success' && (
          <span className="text-sm text-green-400 font-medium">Complete</span>
        )}
        {status === 'error' && <span className="text-sm text-red-400 font-medium">Failed</span>}
      </div>

      {steps.length > 0 && (
        <div className="space-y-3 mb-4">
          {steps.map((step, index) => (
            <StepIndicator key={step.id} step={step} index={index} />
          ))}
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg mb-4">
          <p className="text-sm text-red-400">{error}</p>
        </div>
      )}

      {explorerUrl && (
        <a
          href={explorerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-2 text-sm text-green-400 hover:text-green-300 bg-green-400/10 rounded-lg transition-colors"
        >
          View on Explorer
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </a>
      )}
    </div>
  );
}
