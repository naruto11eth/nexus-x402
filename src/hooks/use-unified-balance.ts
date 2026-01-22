'use client';

import { useQuery } from '@tanstack/react-query';
import { useNexus } from '@/components/providers/nexus-provider';
import type { UserAsset } from '@/types/nexus';

interface UseUnifiedBalanceOptions {
  refetchInterval?: number;
  enabled?: boolean;
}

// Type-safe way to access SDK methods
type SDKWithBalances = {
  getUnifiedBalances?: () => Promise<UserAsset[]>;
  getUnifiedBalance?: (token: string) => Promise<UserAsset | undefined>;
};

export function useUnifiedBalance(options: UseUnifiedBalanceOptions = {}) {
  const { sdk, isInitialized } = useNexus();
  const { refetchInterval = 30_000, enabled = true } = options;

  return useQuery<UserAsset[]>({
    queryKey: ['unified-balance', isInitialized],
    queryFn: async () => {
      if (!sdk) throw new Error('Nexus SDK not initialized');

      // Use the correct SDK method: getUnifiedBalances()
      const sdkAny = sdk as unknown as SDKWithBalances;

      // Debug: Log available SDK methods
      console.log('[Nexus] SDK methods:', Object.keys(sdk as object).filter(k => typeof (sdk as unknown as Record<string, unknown>)[k] === 'function'));

      if (sdkAny.getUnifiedBalances) {
        try {
          // Pass true to include all available tokens
          const balances = await sdkAny.getUnifiedBalances();
          console.log('[Nexus] Fetched unified balances:', balances);
          return balances as UserAsset[];
        } catch (err) {
          console.error('[Nexus] Failed to fetch balances:', err);
          throw err;
        }
      }

      // Fallback: Return empty array if method not found
      console.warn('[Nexus] getUnifiedBalances method not found on SDK');
      return [];
    },
    enabled: isInitialized && enabled,
    refetchInterval,
    staleTime: 10_000,
    retry: 2,
  });
}

export function useTotalBalance() {
  const { data: balances, isLoading, error } = useUnifiedBalance();

  const totalUSD = balances?.reduce((sum, asset) => sum + asset.balanceInFiat, 0) ?? 0;

  return {
    totalUSD,
    isLoading,
    error,
    balances,
  };
}
