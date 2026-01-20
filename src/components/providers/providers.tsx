'use client';

import { type ReactNode, useEffect, useState, type ComponentType } from 'react';

function LoadingState() {
  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-400 text-sm">Loading...</p>
      </div>
    </div>
  );
}

interface ProvidersProps {
  children: ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  const [Web3Provider, setWeb3Provider] = useState<ComponentType<{ children: ReactNode }> | null>(null);

  useEffect(() => {
    async function loadProviders() {
      // Step 1: Inject Buffer polyfill FIRST
      const { Buffer } = await import('buffer');
      window.Buffer = Buffer;
      (globalThis as typeof globalThis & { Buffer: typeof Buffer }).Buffer = Buffer;

      // Step 2: Now safe to load Web3Provider (which loads Nexus SDK)
      const { Web3Provider: LoadedProvider } = await import('./web3-provider');
      setWeb3Provider(() => LoadedProvider);
    }
    loadProviders();
  }, []);

  if (!Web3Provider) {
    return <LoadingState />;
  }

  return <Web3Provider>{children}</Web3Provider>;
}
