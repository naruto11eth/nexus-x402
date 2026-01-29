'use client';

import { type ReactNode, useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider, useAccount } from 'wagmi';
import { RainbowKitProvider, darkTheme } from '@rainbow-me/rainbowkit';
import { config } from '@/config/wagmi';
import { NexusProvider } from './nexus-provider';
import { DualNexusProvider } from './dual-nexus-provider';
import ElementsNexusProvider, { useNexus as useElementsNexus } from '@/components/nexus/NexusProvider';
import type { EthereumProvider } from '@avail-project/nexus-core';

import '@rainbow-me/rainbowkit/styles.css';

const nexusNetwork = process.env.NEXT_PUBLIC_NETWORK === 'mainnet' ? 'mainnet' : 'testnet';

/**
 * Auto-initializes the Elements NexusProvider when a wallet connects.
 */
function InitNexusOnConnect({ children }: { children: ReactNode }) {
  const { connector, isConnected } = useAccount();
  const { handleInit, loading } = useElementsNexus();

  useEffect(() => {
    if (!isConnected || !connector || loading) return;
    let cancelled = false;

    (async () => {
      try {
        const provider = await connector.getProvider() as EthereumProvider;
        if (!cancelled) {
          await handleInit(provider);
        }
      } catch (err) {
        console.error('[Elements NexusProvider] init failed:', err);
      }
    })();

    return () => { cancelled = true; };
  }, [isConnected, connector]);

  return <>{children}</>;
}

interface Web3ProviderProps {
  children: ReactNode;
}

export function Web3Provider({ children }: Web3ProviderProps) {
  // Create QueryClient lazily to avoid SSR issues
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60, // 1 minute
            gcTime: 1000 * 60 * 5, // 5 minutes
          },
        },
      })
  );

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          theme={darkTheme({
            accentColor: '#22c55e',
            accentColorForeground: 'white',
            borderRadius: 'medium',
            fontStack: 'system',
          })}
          modalSize="compact"
        >
          <NexusProvider>
            <DualNexusProvider>
              <ElementsNexusProvider config={{ network: nexusNetwork as 'mainnet' | 'testnet', debug: true }}>
                <InitNexusOnConnect>
                  {children}
                </InitNexusOnConnect>
              </ElementsNexusProvider>
            </DualNexusProvider>
          </NexusProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
