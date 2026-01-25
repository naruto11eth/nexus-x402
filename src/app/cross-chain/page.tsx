'use client';

import { useState, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { parseUnits } from 'viem';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { UnifiedBalance } from '@/components/bridge/unified-balance';
import { ChainSelector } from '@/components/bridge/chain-selector';
import { AmountInput } from '@/components/bridge/amount-input';
import { TransactionStatus } from '@/components/bridge/transaction-status';
import { QuoteDisplay } from '@/components/bridge/quote-display';
import { X402NexusBridgeUI } from '@/components/bridge/x402-nexus-bridge';
import { X402NexusDemo } from '@/components/bridge/x402-nexus-demo';
import { useNexusBridge } from '@/hooks/use-nexus-bridge';
import { useUnifiedBalance } from '@/hooks/use-unified-balance';
import { useNexus } from '@/components/providers/nexus-provider';
import type { ChainInfo } from '@/config/chains';
import type { SimulationResult } from '@/types/nexus';

type BridgeMode = 'standard' | 'x402';

const SUPPORTED_CHAINS: ChainInfo[] = [
  { id: 11155111, name: 'Sepolia', logo: '/chains/eth.svg', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } },
  { id: 84532, name: 'Base Sepolia', logo: '/chains/base.svg', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } },
  { id: 421614, name: 'Arbitrum Sepolia', logo: '/chains/arb.svg', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } },
  { id: 11155420, name: 'OP Sepolia', logo: '/chains/op.svg', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 } },
];

export default function CrossChainDemo() {
  const { isConnected } = useAccount();
  const { isInitialized, isInitializing } = useNexus();
  const { bridge, simulate, steps, status, error, explorerUrl, reset } = useNexusBridge();
  const { data: balances } = useUnifiedBalance();

  const [bridgeMode, setBridgeMode] = useState<BridgeMode>('standard');
  const [sourceChain, setSourceChain] = useState(SUPPORTED_CHAINS[0]);
  const [destChain, setDestChain] = useState(SUPPORTED_CHAINS[1]);
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState<SimulationResult | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  // Get max USDC balance
  const maxBalance = useMemo(() => {
    const usdcBalance = balances?.find((b) => b.symbol === 'USDC');
    return usdcBalance?.balance ?? '0';
  }, [balances]);

  const handleGetQuote = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      setInputError('Enter a valid amount');
      return;
    }

    if (parseFloat(amount) > parseFloat(maxBalance)) {
      setInputError('Insufficient balance');
      return;
    }

    setInputError(null);
    setQuoteLoading(true);
    setQuote(null);

    try {
      const result = await simulate({
        token: 'USDC',
        amount: parseUnits(amount, 6),
        toChainId: destChain.id,
        sourceChains: [sourceChain.id],
      });
      setQuote(result);
    } catch (err) {
      console.error('Quote failed:', err);
      setInputError(err instanceof Error ? err.message : 'Failed to get quote');
    } finally {
      setQuoteLoading(false);
    }
  };

  const handleBridge = async () => {
    if (!quote) return;

    setInputError(null);
    try {
      await bridge({
        token: 'USDC',
        amount: parseUnits(amount, 6),
        toChainId: destChain.id,
        sourceChains: [sourceChain.id],
      });
    } catch (err) {
      console.error('Bridge failed:', err);
    }
  };

  const handleSwapChains = () => {
    const temp = sourceChain;
    setSourceChain(destChain);
    setDestChain(temp);
    setQuote(null);
  };

  const handleReset = () => {
    reset();
    setQuote(null);
    setAmount('');
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Hero Section */}
        <div className="bg-gradient-to-r from-gray-900 via-gray-800 to-gray-900 rounded-2xl p-8 mb-8 border border-gray-700">
          <div className="flex items-center gap-3 mb-4">
            <div className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-semibold rounded-full">
              DEMO
            </div>
            <div className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs font-semibold rounded-full">
              TESTNET
            </div>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">
            Cross-Chain Payments via <span className="text-green-400">Avail Nexus</span>
          </h1>
          <p className="text-lg text-gray-300 mb-4">
            Send USDC with one signature. The SDK handles bridging across 13+ chains seamlessly.
          </p>
          <div className="flex items-center gap-4 text-sm text-gray-400">
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              One Signature
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Gas Abstracted
            </span>
            <span className="flex items-center gap-1">
              <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Fast Settlement
            </span>
          </div>
        </div>

        {!isConnected ? (
          <div className="bg-gray-900 rounded-xl p-12 border border-gray-700 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-800 flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">Connect Your Wallet</h2>
            <p className="text-gray-400 mb-6">Connect your wallet to start bridging assets across chains</p>
            <ConnectButton />
          </div>
        ) : isInitializing ? (
          <div className="bg-gray-900 rounded-xl p-12 border border-gray-700 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-800 flex items-center justify-center">
              <svg className="w-8 h-8 text-green-400 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-white mb-2">Initializing Nexus SDK</h2>
            <p className="text-gray-400">Setting up cross-chain infrastructure...</p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-2 gap-8">
            {/* Left Panel - Bridge Form */}
            <div className="space-y-6">
              {/* Mode Selector Tabs */}
              <div className="flex gap-2 p-1 bg-gray-800 rounded-lg">
                <button
                  onClick={() => setBridgeMode('standard')}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    bridgeMode === 'standard'
                      ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Standard Bridge
                </button>
                <button
                  onClick={() => setBridgeMode('x402')}
                  className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                    bridgeMode === 'x402'
                      ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  x402 + Bridge
                </button>
              </div>

              {bridgeMode === 'x402' ? (
                <X402NexusDemo />
              ) : (
              <div className="bg-gray-900 rounded-xl p-6 border border-gray-700">
                <h2 className="text-lg font-semibold text-green-400 mb-6">Bridge USDC</h2>

                <div className="space-y-4">
                  <ChainSelector
                    label="From"
                    chains={SUPPORTED_CHAINS}
                    selected={sourceChain}
                    onSelect={(chain) => {
                      setSourceChain(chain);
                      setQuote(null);
                    }}
                    disabled={status === 'bridging'}
                  />

                  {/* Swap Button */}
                  <div className="flex justify-center -my-2">
                    <button
                      onClick={handleSwapChains}
                      disabled={status === 'bridging'}
                      className="p-2 bg-gray-800 rounded-lg border border-gray-600 hover:border-gray-500 transition-colors disabled:opacity-50"
                    >
                      <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
                        />
                      </svg>
                    </button>
                  </div>

                  <ChainSelector
                    label="To"
                    chains={SUPPORTED_CHAINS.filter((c) => c.id !== sourceChain.id)}
                    selected={destChain}
                    onSelect={(chain) => {
                      setDestChain(chain);
                      setQuote(null);
                    }}
                    disabled={status === 'bridging'}
                  />

                  <AmountInput
                    value={amount}
                    onChange={(val) => {
                      setAmount(val);
                      setQuote(null);
                      setInputError(null);
                    }}
                    token="USDC"
                    maxAmount={maxBalance}
                    onMax={() => setAmount(maxBalance)}
                    disabled={status === 'bridging'}
                    error={inputError ?? undefined}
                  />

                  <QuoteDisplay quote={quote} isLoading={quoteLoading} token="USDC" />

                  <div className="flex gap-3">
                    {status === 'success' ? (
                      <button
                        onClick={handleReset}
                        className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold transition-colors"
                      >
                        New Bridge
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={handleGetQuote}
                          disabled={!amount || status !== 'idle' || quoteLoading}
                          className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {quoteLoading ? 'Getting Quote...' : 'Get Quote'}
                        </button>
                        <button
                          onClick={handleBridge}
                          disabled={!quote || status === 'bridging'}
                          className="flex-1 py-3 bg-green-600 hover:bg-green-500 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {status === 'bridging' ? 'Bridging...' : 'Bridge'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Right Panel - Status & Balance */}
            <div className="space-y-6">
              <TransactionStatus
                status={status}
                steps={steps}
                error={error}
                explorerUrl={explorerUrl}
              />
              <UnifiedBalance
                showBreakdown
                selectedChainId={sourceChain.id}
                selectedChainName={sourceChain.name}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
