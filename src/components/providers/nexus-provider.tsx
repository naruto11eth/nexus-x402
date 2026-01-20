'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { useAccount } from 'wagmi';
import type { EthereumProvider } from '@avail-project/nexus-core';

// Lazy-loaded nexus module reference
type NexusModule = typeof import('@/lib/nexus');

interface NexusContextType {
  isInitialized: boolean;
  isInitializing: boolean;
  sdk: NexusModule['nexusSDK'] | null;
  error: Error | null;
  reinitialize: () => Promise<void>;
}

const NexusContext = createContext<NexusContextType>({
  isInitialized: false,
  isInitializing: false,
  sdk: null,
  error: null,
  reinitialize: async () => {},
});

interface NexusProviderProps {
  children: ReactNode;
}

export function NexusProvider({ children }: NexusProviderProps) {
  const { connector, isConnected } = useAccount();
  const [isInitialized, setIsInitialized] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const nexusModuleRef = useRef<NexusModule | null>(null);

  const initialize = useCallback(async () => {
    // Dynamically import nexus module (ensures Buffer polyfill is loaded first)
    if (!nexusModuleRef.current) {
      nexusModuleRef.current = await import('@/lib/nexus');
    }
    const { initializeNexus, deinitNexus } = nexusModuleRef.current;

    if (!isConnected || !connector) {
      await deinitNexus();
      setIsInitialized(false);
      setError(null);
      return;
    }

    setIsInitializing(true);
    setError(null);

    try {
      const provider = await connector.getProvider() as EthereumProvider;
      await initializeNexus(provider);
      setIsInitialized(true);
    } catch (err) {
      console.error('Failed to initialize Nexus SDK:', err);
      setError(err instanceof Error ? err : new Error('Failed to initialize Nexus SDK'));
      setIsInitialized(false);
    } finally {
      setIsInitializing(false);
    }
  }, [isConnected, connector]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <NexusContext.Provider
      value={{
        isInitialized,
        isInitializing,
        sdk: isInitialized ? nexusModuleRef.current?.nexusSDK ?? null : null,
        error,
        reinitialize: initialize,
      }}
    >
      {children}
    </NexusContext.Provider>
  );
}

export function useNexus() {
  const context = useContext(NexusContext);
  if (!context) {
    throw new Error('useNexus must be used within a NexusProvider');
  }
  return context;
}
