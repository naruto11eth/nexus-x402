'use client';

import { useState, useCallback, useMemo } from 'react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import DualFastBridge from '@/components/fast-bridge/dual-fast-bridge';
import { useNexus } from '@/components/nexus/NexusProvider';
import { useX402Payment } from '@/hooks/use-x402-payment';

// Chain ID to network name mapping
const CHAIN_NAMES: Record<number, string> = {
  8453: 'Base',
  10: 'Optimism',
  84532: 'Base Sepolia',
  11155420: 'OP Sepolia',
};

const CHAIN_TO_NETWORK: Record<number, string> = {
  8453: 'base',
  10: 'optimism',
  84532: 'base-sepolia',
  11155420: 'optimism-sepolia',
};

type FlowPhase = 'idle' | 'bridging' | 'ready_to_pay' | 'paying' | 'success' | 'error';

export default function FastBridgePage() {
  const { address, isConnected, chain } = useAccount();
  const { bridgableBalance, loading: nexusLoading } = useNexus();
  const { signAndVerifyPayment, status: paymentStatus, error: paymentError, reset: resetPayment } = useX402Payment();

  const [phase, setPhase] = useState<FlowPhase>('idle');
  const [flowError, setFlowError] = useState<string | null>(null);

  // Get USDC balance info
  const usdcAsset = bridgableBalance?.find((b) => b.symbol === 'USDC');
  const unifiedBalance = usdcAsset?.balance ?? '0';
  const breakdown = usdcAsset?.breakdown ?? [];

  // Get current chain info
  const chainId = chain?.id ?? 84532;
  const chainName = CHAIN_NAMES[chainId] ?? chain?.name ?? 'Unknown';
  const networkName = CHAIN_TO_NETWORK[chainId] ?? 'base-sepolia';

  const executePayment = useCallback(async () => {
    setPhase('paying');
    setFlowError(null);
    try {
      const result = await signAndVerifyPayment({
        amount: '0.01',
        network: networkName,
        description: 'FastBridge demo payment',
      });

      if (result.success) {
        setPhase('success');
      } else {
        setPhase('error');
        setFlowError(result.error || 'Payment failed');
      }
    } catch (err) {
      setPhase('error');
      setFlowError(err instanceof Error ? err.message : 'Payment failed');
    }
  }, [signAndVerifyPayment, networkName]);

  const handleBridgeComplete = useCallback(() => {
    setPhase('ready_to_pay');
  }, []);

  const handleBridgeError = useCallback((message: string) => {
    setPhase('error');
    setFlowError(message);
  }, []);

  const handleReset = useCallback(() => {
    setPhase('idle');
    setFlowError(null);
    resetPayment();
  }, [resetPayment]);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">FastBridge</h1>
          <p className="text-gray-400">
            Bridge USDC to your connected chain, then pay via x402.
          </p>
        </div>

        {!isConnected ? (
          <div className="max-w-md mx-auto p-8 bg-gray-900 rounded-xl border border-gray-800">
            <div className="flex flex-col items-center justify-center">
              <p className="text-gray-400 mb-4">Connect your wallet to get started</p>
              <ConnectButton />
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {/* Left: FastBridge */}
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-white">Bridge to {chainName}</h2>
                <span className="text-xs px-2 py-1 rounded-full bg-gray-800 text-gray-400">
                  {chainId === 8453 || chainId === 10 ? 'Mainnet' : 'Testnet'}
                </span>
              </div>

              <DualFastBridge
                selectedChainId={chainId}
                connectedAddress={address!}
                onStart={() => setPhase('bridging')}
                onComplete={handleBridgeComplete}
                onError={handleBridgeError}
              />
            </div>

            {/* Right: Payment Status */}
            <div className="space-y-6">
              {/* Unified Balance */}
              <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                <h2 className="text-lg font-semibold text-white mb-4">Your Balance</h2>
                <div className="p-4 bg-gray-800 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-400">Total USDC</span>
                    <span className="text-xs text-gray-500">All chains</span>
                  </div>
                  {nexusLoading ? (
                    <span className="text-gray-400">Loading...</span>
                  ) : (
                    <span className="text-2xl font-bold text-white">
                      {parseFloat(unifiedBalance).toFixed(2)}
                    </span>
                  )}

                  {/* Balance Breakdown */}
                  {!nexusLoading && breakdown.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-gray-700 space-y-1.5">
                      {breakdown.map((bd) => {
                        const isCurrentChain = bd.chain?.id === chainId;
                        const bal = parseFloat(bd.balance ?? '0');
                        if (bal === 0) return null;
                        return (
                          <div
                            key={bd.chain?.id}
                            className={`flex items-center justify-between text-sm ${
                              isCurrentChain ? 'text-green-400' : 'text-gray-400'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              {isCurrentChain && (
                                <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                              )}
                              {bd.chain?.name}
                            </span>
                            <span>{bal.toFixed(2)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Card */}
              <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
                <h2 className="text-lg font-semibold text-white mb-4">x402 Payment</h2>

                {phase === 'success' ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg">
                      <div className="flex items-center gap-2 text-green-400 mb-2">
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        <span className="font-semibold">Payment Complete</span>
                      </div>
                      <p className="text-sm text-gray-300">
                        0.01 USDC paid on {chainName}
                      </p>
                    </div>
                    <button
                      onClick={handleReset}
                      className="w-full py-2 text-gray-400 hover:text-white text-sm transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                ) : phase === 'error' ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
                      <div className="flex items-center gap-2 text-red-400 mb-2">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        <span className="font-semibold">Error</span>
                      </div>
                      <p className="text-sm text-red-300">{flowError || paymentError}</p>
                    </div>
                    <button
                      onClick={handleReset}
                      className="w-full py-2 text-gray-400 hover:text-white text-sm transition-colors"
                    >
                      Try Again
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between py-2">
                      <span className="text-gray-400">Amount</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-bold text-white">0.01</span>
                        <span className="text-sm text-gray-500">USDC</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between py-2 border-t border-gray-800">
                      <span className="text-gray-400">Network</span>
                      <span className="text-white">{chainName}</span>
                    </div>

                    {phase === 'ready_to_pay' && (
                      <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                        <p className="text-sm text-green-400">Bridge complete! Ready to pay.</p>
                      </div>
                    )}

                    <button
                      onClick={executePayment}
                      disabled={phase === 'paying' || phase === 'bridging'}
                      className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                      {phase === 'paying' ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          {paymentStatus === 'signing' ? 'Sign in wallet...' : 'Verifying...'}
                        </span>
                      ) : phase === 'bridging' ? (
                        'Bridging...'
                      ) : (
                        'Pay 0.01 USDC'
                      )}
                    </button>

                    <p className="text-xs text-gray-500 text-center">
                      Gasless payment via x402
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
