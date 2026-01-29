'use client';

import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import {
  type EthereumProvider,
  NexusSDK,
  type UserAsset,
} from '@avail-project/nexus-core';

interface DualNexusContextType {
  mainnetSDK: NexusSDK | null;
  testnetSDK: NexusSDK | null;
  mainnetBalance: UserAsset[] | null;
  testnetBalance: UserAsset[] | null;
  mainnetLoading: boolean;
  testnetLoading: boolean;
  getBalanceForNetwork: (chainId: number) => { balance: UserAsset[] | null; loading: boolean };
  refreshBalances: () => Promise<void>;
}

const DualNexusContext = createContext<DualNexusContextType | undefined>(undefined);

// Mainnet chain IDs
const MAINNET_CHAIN_IDS = [1, 8453, 10, 137, 42161]; // ETH, Base, OP, Polygon, Arbitrum

export function DualNexusProvider({ children }: { children: ReactNode }) {
  const { connector, isConnected, address } = useAccount();

  const [mainnetSDK, setMainnetSDK] = useState<NexusSDK | null>(null);
  const [testnetSDK, setTestnetSDK] = useState<NexusSDK | null>(null);
  const [mainnetBalance, setMainnetBalance] = useState<UserAsset[] | null>(null);
  const [testnetBalance, setTestnetBalance] = useState<UserAsset[] | null>(null);
  const [mainnetLoading, setMainnetLoading] = useState(false);
  const [testnetLoading, setTestnetLoading] = useState(false);
  const [initialized, setInitialized] = useState(false);

  // Initialize both SDKs when wallet connects
  useEffect(() => {
    if (!isConnected || !connector || initialized) return;
    let cancelled = false;

    const initSDKs = async () => {
      try {
        const provider = await connector.getProvider() as EthereumProvider;
        if (cancelled) return;

        // Initialize mainnet SDK
        setMainnetLoading(true);
        const mSDK = new NexusSDK({ network: 'mainnet', debug: false });
        await mSDK.initialize(provider);
        if (!cancelled) {
          setMainnetSDK(mSDK);
          const mBalance = await mSDK.getBalancesForBridge();
          setMainnetBalance(mBalance);
          setMainnetLoading(false);
        }

        // Initialize testnet SDK
        setTestnetLoading(true);
        const tSDK = new NexusSDK({ network: 'testnet', debug: false });
        await tSDK.initialize(provider);
        if (!cancelled) {
          setTestnetSDK(tSDK);
          const tBalance = await tSDK.getBalancesForBridge();
          setTestnetBalance(tBalance);
          setTestnetLoading(false);
        }

        setInitialized(true);
      } catch (err) {
        console.error('[DualNexusProvider] init failed:', err);
        setMainnetLoading(false);
        setTestnetLoading(false);
      }
    };

    initSDKs();

    return () => {
      cancelled = true;
    };
  }, [isConnected, connector, initialized]);

  // Cleanup on disconnect
  useEffect(() => {
    if (!isConnected && initialized) {
      mainnetSDK?.deinit();
      testnetSDK?.deinit();
      setMainnetSDK(null);
      setTestnetSDK(null);
      setMainnetBalance(null);
      setTestnetBalance(null);
      setInitialized(false);
    }
  }, [isConnected, initialized]);

  // Re-init when address changes
  useEffect(() => {
    if (address && initialized) {
      setInitialized(false);
    }
  }, [address]);

  const getBalanceForNetwork = (chainId: number) => {
    const isMainnet = MAINNET_CHAIN_IDS.includes(chainId);
    return {
      balance: isMainnet ? mainnetBalance : testnetBalance,
      loading: isMainnet ? mainnetLoading : testnetLoading,
    };
  };

  const refreshBalances = async () => {
    if (mainnetSDK) {
      setMainnetLoading(true);
      const mBalance = await mainnetSDK.getBalancesForBridge();
      setMainnetBalance(mBalance);
      setMainnetLoading(false);
    }
    if (testnetSDK) {
      setTestnetLoading(true);
      const tBalance = await testnetSDK.getBalancesForBridge();
      setTestnetBalance(tBalance);
      setTestnetLoading(false);
    }
  };

  return (
    <DualNexusContext.Provider
      value={{
        mainnetSDK,
        testnetSDK,
        mainnetBalance,
        testnetBalance,
        mainnetLoading,
        testnetLoading,
        getBalanceForNetwork,
        refreshBalances,
      }}
    >
      {children}
    </DualNexusContext.Provider>
  );
}

export function useDualNexus() {
  const context = useContext(DualNexusContext);
  if (!context) {
    throw new Error('useDualNexus must be used within a DualNexusProvider');
  }
  return context;
}
