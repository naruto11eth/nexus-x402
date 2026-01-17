import { mainnet, base, arbitrum, optimism, polygon, bsc, avalanche, fantom, gnosis, sepolia, baseSepolia, arbitrumSepolia, optimismSepolia } from 'wagmi/chains';

export const SUPPORTED_CHAINS = [
  mainnet,
  base,
  arbitrum,
  optimism,
  polygon,
  bsc,
  avalanche,
  fantom,
  gnosis,
] as const;

export const TESTNET_CHAINS = [
  sepolia,
  baseSepolia,
  arbitrumSepolia,
  optimismSepolia,
] as const;

export const ALL_CHAINS = process.env.NEXT_PUBLIC_NETWORK === 'mainnet'
  ? SUPPORTED_CHAINS
  : TESTNET_CHAINS;

export const CHAIN_LOGOS: Record<number, string> = {
  1: '/chains/eth.svg',
  8453: '/chains/base.svg',
  42161: '/chains/arb.svg',
  10: '/chains/op.svg',
  137: '/chains/matic.svg',
  56: '/chains/bnb.svg',
  43114: '/chains/avax.svg',
  250: '/chains/ftm.svg',
  100: '/chains/gnosis.svg',
  11155111: '/chains/eth.svg',
  84532: '/chains/base.svg',
  421614: '/chains/arb.svg',
  11155420: '/chains/op.svg',
};

export interface ChainInfo {
  id: number;
  name: string;
  logo: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
}

export function getChainInfo(chainId: number): ChainInfo | undefined {
  const chain = [...SUPPORTED_CHAINS, ...TESTNET_CHAINS].find(c => c.id === chainId);
  if (!chain) return undefined;

  return {
    id: chain.id,
    name: chain.name,
    logo: CHAIN_LOGOS[chain.id] || '/chains/default.svg',
    nativeCurrency: chain.nativeCurrency,
  };
}
