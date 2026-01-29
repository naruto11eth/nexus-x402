'use client';

import { type ReactNode, useEffect } from 'react';
import { useAccount } from 'wagmi';
import type { EthereumProvider } from '@avail-project/nexus-core';
import type { Address } from 'viem';
import ElementsNexusProvider, { useNexus } from '@/components/nexus/NexusProvider';
import FastBridge from './fast-bridge';

interface DualFastBridgeProps {
  selectedChainId: number;
  connectedAddress: Address;
  onStart?: () => void;
  onComplete?: () => void;
  onError?: (message: string) => void;
}

// Helper to check if chain is mainnet
const isMainnetChain = (chainId: number) => chainId === 8453 || chainId === 10;

/**
 * Auto-initializes the Nexus SDK when wallet connects within a specific provider context.
 */
function InitNexusOnConnect({ children }: { children: ReactNode }) {
  const { connector, isConnected } = useAccount();
  const { handleInit, loading } = useNexus();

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
        console.error('[DualFastBridge] Nexus init failed:', err);
      }
    })();

    return () => { cancelled = true; };
  }, [isConnected, connector, handleInit, loading]);

  return <>{children}</>;
}

/**
 * Inner component that renders FastBridge and checks SDK status.
 */
function FastBridgeInner({
  chainId,
  connectedAddress,
  onStart,
  onComplete,
  onError,
}: {
  chainId: number;
  connectedAddress: Address;
  onStart?: () => void;
  onComplete?: () => void;
  onError?: (message: string) => void;
}) {
  const { nexusSDK } = useNexus();

  if (!nexusSDK) {
    return (
      <div className="py-8 text-center">
        <div className="flex items-center justify-center gap-2 text-gray-400">
          <div className="w-4 h-4 border-2 border-gray-500 border-t-green-500 rounded-full animate-spin" />
          <span>Initializing Nexus SDK...</span>
        </div>
      </div>
    );
  }

  return (
    <FastBridge
      key={chainId}
      connectedAddress={connectedAddress}
      prefill={{
        token: 'USDC' as never,
        chainId: chainId as never,
      }}
      onStart={onStart}
      onComplete={onComplete}
      onError={onError}
    />
  );
}

/**
 * DualFastBridge - Renders two NexusProvider contexts (mainnet and testnet)
 * and shows the appropriate FastBridge based on selected chain.
 *
 * Both providers are kept mounted so switching between mainnet/testnet chains
 * doesn't require re-initialization.
 */
export default function DualFastBridge({
  selectedChainId,
  connectedAddress,
  onStart,
  onComplete,
  onError,
}: DualFastBridgeProps) {
  const isMainnet = isMainnetChain(selectedChainId);

  return (
    <>
      {/* Mainnet FastBridge */}
      <div className={isMainnet ? 'block' : 'hidden'}>
        <ElementsNexusProvider config={{ network: 'mainnet', debug: false }}>
          <InitNexusOnConnect>
            <FastBridgeInner
              chainId={selectedChainId}
              connectedAddress={connectedAddress}
              onStart={onStart}
              onComplete={onComplete}
              onError={onError}
            />
          </InitNexusOnConnect>
        </ElementsNexusProvider>
      </div>

      {/* Testnet FastBridge */}
      <div className={!isMainnet ? 'block' : 'hidden'}>
        <ElementsNexusProvider config={{ network: 'testnet', debug: false }}>
          <InitNexusOnConnect>
            <FastBridgeInner
              chainId={selectedChainId}
              connectedAddress={connectedAddress}
              onStart={onStart}
              onComplete={onComplete}
              onError={onError}
            />
          </InitNexusOnConnect>
        </ElementsNexusProvider>
      </div>
    </>
  );
}
