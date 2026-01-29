'use client';

import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { http, fallback } from 'wagmi';
import { mainnet, base, arbitrum, optimism, polygon, sepolia, baseSepolia, arbitrumSepolia, optimismSepolia } from 'wagmi/chains';

const isMainnet = process.env.NEXT_PUBLIC_NETWORK === 'mainnet';

// Public RPC endpoints with fallbacks for reliable balance fetching
const createTransport = (urls: string[]) => fallback(urls.map(url => http(url)));

const mainnetTransports = {
  [mainnet.id]: createTransport([
    'https://eth.llamarpc.com',
    'https://rpc.ankr.com/eth',
    'https://cloudflare-eth.com',
  ]),
  [base.id]: createTransport([
    'https://mainnet.base.org',
    'https://base.llamarpc.com',
  ]),
  [arbitrum.id]: createTransport([
    'https://arb1.arbitrum.io/rpc',
    'https://arbitrum.llamarpc.com',
  ]),
  [optimism.id]: createTransport([
    'https://mainnet.optimism.io',
    'https://optimism.llamarpc.com',
  ]),
  [polygon.id]: createTransport([
    'https://polygon-rpc.com',
    'https://polygon.llamarpc.com',
  ]),
};

const testnetTransports = {
  [sepolia.id]: createTransport([
    'https://rpc.sepolia.org',
    'https://ethereum-sepolia-rpc.publicnode.com',
    'https://sepolia.drpc.org',
  ]),
  [baseSepolia.id]: createTransport([
    'https://sepolia.base.org',
    'https://base-sepolia-rpc.publicnode.com',
  ]),
  [arbitrumSepolia.id]: createTransport([
    'https://sepolia-rollup.arbitrum.io/rpc',
    'https://arbitrum-sepolia-rpc.publicnode.com',
  ]),
  [optimismSepolia.id]: createTransport([
    'https://sepolia.optimism.io',
    'https://optimism-sepolia-rpc.publicnode.com',
  ]),
};

// Combined transports for both mainnet and testnet
const allTransports = {
  ...mainnetTransports,
  ...testnetTransports,
};

export const config = getDefaultConfig({
  appName: 'Nexus x402 Demo',
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || 'demo-project-id',
  // Include both mainnet and testnet chains for demo flexibility
  chains: isMainnet
    ? [mainnet, base, arbitrum, optimism, polygon]
    : [base, optimism, sepolia, baseSepolia, arbitrumSepolia, optimismSepolia],
  transports: isMainnet ? mainnetTransports : allTransports,
  ssr: true,
});
