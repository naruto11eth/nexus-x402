export interface UserAsset {
  symbol: string;
  balance: string;
  balanceInFiat: number;
  icon?: string;
  breakdown: {
    chain: { id: number; name: string; logo: string };
    balance: string;
    balanceInFiat: number;
    contractAddress: `0x${string}`;
  }[];
}

export interface BridgeStep {
  id: string;
  status: 'pending' | 'active' | 'complete' | 'error';
  description: string;
}

export interface BridgeParams {
  token: string;
  amount: bigint;
  toChainId: number;
  recipient?: `0x${string}`;
  sourceChains?: number[];
}

// SDK's actual BridgeResult type
export type BridgeResult = {
  success: false;
  error: string;
} | {
  success: true;
  explorerUrl: string;
  transactionHash?: string;
};

// SDK's actual SimulationResult structure
export interface SimulationResult {
  intent: {
    allSources: {
      amount: string;
      chainID: number;
      chainLogo?: string;
      chainName: string;
      contractAddress: `0x${string}`;
    }[];
    destination: {
      amount: string;
      chainID: number;
      chainLogo?: string;
      chainName: string;
    };
    fees: {
      caGas: string;
      gasSupplied: string;
      protocol: string;
      solver: string;
      total: string;
    };
    sources: {
      amount: string;
      chainID: number;
      chainLogo?: string;
      chainName: string;
      contractAddress: `0x${string}`;
    }[];
    sourcesTotal: string;
    token: {
      decimals: number;
      logo?: string;
      name: string;
      symbol: string;
    };
  };
  token: {
    contractAddress: `0x${string}`;
    decimals: number;
    logo?: string;
    name: string;
    platform?: string;
    symbol: string;
  };
}

export type BridgeStatus = 'idle' | 'quoting' | 'bridging' | 'success' | 'error';
