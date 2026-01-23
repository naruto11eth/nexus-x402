'use client';

import type { SimulationResult } from '@/types/nexus';

interface QuoteDisplayProps {
  quote: SimulationResult | null;
  isLoading: boolean;
  token: string;
}

export function QuoteDisplay({ quote, isLoading, token }: QuoteDisplayProps) {
  if (isLoading) {
    return (
      <div className="bg-gray-800 rounded-lg p-4 animate-pulse">
        <div className="h-4 w-24 bg-gray-700 rounded mb-2" />
        <div className="h-6 w-32 bg-gray-700 rounded mb-1" />
        <div className="h-3 w-20 bg-gray-700 rounded" />
      </div>
    );
  }

  if (!quote) {
    return null;
  }

  // Extract data from the SDK's actual structure
  const outputAmount = parseFloat(quote.intent?.destination?.amount || '0');
  const fee = parseFloat(quote.intent?.fees?.total || '0');
  const sources = quote.intent?.sources || [];
  const destination = quote.intent?.destination;

  // Debug logging
  console.log('[QuoteDisplay] Quote data:', {
    outputAmount,
    fee,
    destination,
    sources,
    raw: quote,
  });

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <p className="text-gray-400 text-sm mb-1">You will receive:</p>
      <p className="text-xl font-bold text-white">
        {outputAmount.toFixed(4)} {token}
      </p>
      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
        <span>Fee: ~{fee.toFixed(4)} {token}</span>
        {destination?.chainName && (
          <span>→ {destination.chainName}</span>
        )}
      </div>
      {sources.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-700">
          <p className="text-xs text-gray-500 mb-1">Route:</p>
          <div className="flex items-center gap-1 text-xs text-gray-400 flex-wrap">
            {sources.map((source, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <span className="text-gray-600">+</span>}
                <span className="px-1.5 py-0.5 bg-gray-700 rounded">
                  {source.chainName}: {parseFloat(source.amount).toFixed(2)}
                </span>
              </span>
            ))}
            {destination && (
              <>
                <span className="text-gray-600 mx-1">→</span>
                <span className="px-1.5 py-0.5 bg-green-700/50 rounded">
                  {destination.chainName}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
