'use client';

import { useUnifiedBalance } from '@/hooks/use-unified-balance';
import type { UserAsset } from '@/types/nexus';

function BalanceSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="flex justify-between items-center mb-4">
        <div className="h-5 w-32 bg-gray-700 rounded" />
        <div className="h-8 w-24 bg-gray-700 rounded" />
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-8 w-8 bg-gray-700 rounded-full" />
            <div className="flex-1">
              <div className="h-4 w-16 bg-gray-700 rounded mb-1" />
              <div className="h-3 w-24 bg-gray-700 rounded" />
            </div>
            <div className="h-4 w-16 bg-gray-700 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}

function BalanceError({ error }: { error: Error }) {
  return (
    <div className="text-red-400 text-sm">
      <p className="font-semibold">Failed to load balances</p>
      <p className="text-gray-500">{error.message}</p>
    </div>
  );
}

function AssetRow({ asset }: { asset: UserAsset }) {
  const hasBalance = parseFloat(asset.balance) > 0;

  return (
    <div
      className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
        hasBalance ? 'hover:bg-gray-800' : 'opacity-50'
      }`}
    >
      <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-sm font-bold">
        {asset.icon ? (
          <img src={asset.icon} alt={asset.symbol} className="w-6 h-6" />
        ) : (
          asset.symbol.slice(0, 2)
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-white">{asset.symbol}</p>
        <p className="text-xs text-gray-400 truncate">
          {asset.breakdown.length} chain{asset.breakdown.length !== 1 ? 's' : ''}
        </p>
      </div>
      <div className="text-right">
        <p className="font-medium text-white">{parseFloat(asset.balance).toFixed(4)}</p>
        <p className="text-xs text-gray-400">
          ${asset.balanceInFiat.toFixed(2)}
        </p>
      </div>
    </div>
  );
}

interface UnifiedBalanceProps {
  showBreakdown?: boolean;
  className?: string;
  selectedChainId?: number;
  selectedChainName?: string;
}

export function UnifiedBalance({
  showBreakdown = false,
  className = '',
  selectedChainId,
  selectedChainName,
}: UnifiedBalanceProps) {
  const { data: balances, isLoading, error, refetch } = useUnifiedBalance();

  if (isLoading) return <BalanceSkeleton />;
  if (error) return <BalanceError error={error} />;

  const totalUSD = balances?.reduce((sum, asset) => sum + asset.balanceInFiat, 0) ?? 0;
  const nonZeroBalances = balances?.filter((a) => parseFloat(a.balance) > 0) ?? [];

  // Get chain-specific USDC balance if selectedChainId is provided
  const chainUsdcBalance = selectedChainId
    ? balances?.find((b) => b.symbol === 'USDC')?.breakdown.find((br) => br.chain.id === selectedChainId)?.balance ?? '0'
    : null;

  return (
    <div className={`bg-gray-900 rounded-xl p-6 border border-gray-700 ${className}`}>
      {/* Selected Chain Balance */}
      {selectedChainId && chainUsdcBalance !== null && (
        <div className="mb-4 pb-4 border-b border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-400">
              {selectedChainName || `Chain ${selectedChainId}`} Balance
            </span>
            <span className="text-xl font-bold text-white">
              {parseFloat(chainUsdcBalance).toFixed(2)} USDC
            </span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold text-white">Unified Balance</h3>
          <button
            onClick={() => refetch()}
            className="p-1 text-gray-400 hover:text-white transition-colors"
            title="Refresh balances"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        </div>
        <span className="text-2xl font-bold text-green-400">
          ${totalUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      </div>

      {nonZeroBalances.length === 0 ? (
        <p className="text-gray-500 text-sm text-center py-4">No assets found</p>
      ) : (
        <div className="space-y-1">
          {nonZeroBalances.map((asset) => (
            <AssetRow key={asset.symbol} asset={asset} />
          ))}
        </div>
      )}

      {showBreakdown && nonZeroBalances.length > 0 && (
        <div className="mt-4 pt-4 border-t border-gray-700">
          <p className="text-xs text-gray-500 mb-2">Chain breakdown</p>
          {nonZeroBalances.map((asset) => (
            <div key={asset.symbol} className="mb-3">
              <p className="text-sm text-gray-400 mb-1">{asset.symbol}</p>
              <div className="grid grid-cols-2 gap-1 text-xs">
                {asset.breakdown.map((b) => (
                  <div key={b.chain.id} className="flex items-center gap-1">
                    <img src={b.chain.logo} alt={b.chain.name} className="w-3 h-3" />
                    <span className="text-gray-500">{b.chain.name}:</span>
                    <span className="text-white">{parseFloat(b.balance).toFixed(4)}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
