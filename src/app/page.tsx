'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useAccount } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useDualNexus } from '@/components/providers/dual-nexus-provider';
import { useX402Payment } from '@/hooks/use-x402-payment';
import { type SUPPORTED_CHAINS_IDS, type SUPPORTED_TOKENS, NEXUS_EVENTS } from '@avail-project/nexus-core';

// Chain ID to x402 network mapping
// Chains supported by x402/Meridian payments (via native support or bypass)
const CHAIN_TO_NETWORK: Record<number, string> = {
  8453: 'base',
  84532: 'base-sepolia',
  11155420: 'optimism-sepolia', // Uses bypass in use-x402-payment.ts
};

const CHAIN_NAMES: Record<number, string> = {
  8453: 'Base',
  84532: 'Base Sepolia',
  11155420: 'OP Sepolia',
};

// Supported chains for Nexus bridging + x402 payments
const MAINNET_BRIDGE_CHAINS = [8453]; // Base only (x402 doesn't support Optimism mainnet)
const TESTNET_BRIDGE_CHAINS = [84532, 11155420]; // Base Sepolia, OP Sepolia

type PaymentPhase = 'idle' | 'bridging' | 'paying' | 'success' | 'error';

type BridgeStep = {
  type: string;
  status: 'pending' | 'active' | 'complete';
  label: string;
};

export default function Home() {
  const { isConnected, chain, address } = useAccount();
  const {
    getBalanceForNetwork,
    getSDKForNetwork,
    refreshBalances,
    intent,
    allowance,
    isMainnetChain,
  } = useDualNexus();
  const { signAndVerifyPayment, status, error, reset } = useX402Payment();

  const [phase, setPhase] = useState<PaymentPhase>('idle');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [usedBridge, setUsedBridge] = useState(false);
  const [amount, setAmount] = useState('0.01');
  const [bridgeSteps, setBridgeSteps] = useState<BridgeStep[]>([]);
  const [bridgeStatus, setBridgeStatus] = useState<string>('');

  const chainId = chain?.id ?? 84532;
  const chainName = CHAIN_NAMES[chainId] ?? chain?.name ?? 'Unknown';
  const networkName = CHAIN_TO_NETWORK[chainId] ?? 'base-sepolia';

  // Get the correct SDK and balance for the connected chain's network
  const nexusSDK = getSDKForNetwork(chainId);
  const { balance: bridgableBalance, loading: nexusLoading } = getBalanceForNetwork(chainId);
  const isMainnet = isMainnetChain(chainId);

  // Get USDC balance info
  const usdcAsset = bridgableBalance?.find((b) => b.symbol === 'USDC');
  const unifiedBalance = usdcAsset?.balance ?? '0';
  const breakdown = usdcAsset?.breakdown ?? [];

  // Get balance on current chain
  const currentChainBalance = useMemo(() => {
    const chainBal = breakdown.find((bd) => bd.chain?.id === chainId);
    return chainBal?.balance ?? '0';
  }, [breakdown, chainId]);

  const paymentAmount = parseFloat(amount) || 0;
  const currentBalance = parseFloat(currentChainBalance);
  const totalBalance = parseFloat(unifiedBalance);
  const hasEnoughOnChain = currentBalance >= paymentAmount;
  const hasEnoughAnywhere = totalBalance >= paymentAmount;
  const needsBridge = !hasEnoughOnChain && hasEnoughAnywhere;
  const isValidAmount = paymentAmount > 0;

  // Check if current chain is supported for bridging based on connected chain's network
  const supportedChains = isMainnet ? MAINNET_BRIDGE_CHAINS : TESTNET_BRIDGE_CHAINS;
  const isChainSupported = supportedChains.includes(chainId);
  const isUnsupportedChainError = !isChainSupported && needsBridge;
  const supportedChainNames = isMainnet ? 'Base' : 'Base Sepolia or OP Sepolia';

  // Calculate how much needs to be bridged (shortfall + ~1% buffer for fees)
  const shortfall = paymentAmount - currentBalance;
  const bridgeAmount = needsBridge ? Math.ceil((shortfall * 1.02) * 100) / 100 : 0; // Round up to 2 decimals

  // Auto-approve intent when it's created (for agentic flow)
  useEffect(() => {
    if (phase === 'bridging' && intent.current && !allowance.current) {
      console.log('[Bridge] Auto-approving intent...');
      setBridgeStatus('Confirming bridge intent...');
      // Small delay to show the step, then auto-approve
      const timer = setTimeout(() => {
        intent.current?.allow();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [phase, intent.current]);

  // Auto-approve allowance when requested (for agentic flow)
  useEffect(() => {
    if (phase === 'bridging' && allowance.current) {
      const sources = allowance.current.sources || [];
      console.log('[Bridge] Auto-approving allowance for', sources.length, 'sources');
      setBridgeStatus('Approving token allowance...');
      // Auto-approve with 'min' for all sources
      const timer = setTimeout(() => {
        const minChoices = sources.map(() => 'min');
        allowance.current?.allow(minChoices);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [phase, allowance.current]);

  const executePayment = useCallback(async () => {
    setPaymentError(null);

    try {
      const result = await signAndVerifyPayment({
        amount,
        network: networkName,
        description: 'Pay AI Agent',
      });

      if (!result.success) {
        throw new Error(result.error || 'Payment failed');
      }

      setPhase('success');
    } catch (err) {
      setPhase('error');
      setPaymentError(err instanceof Error ? err.message : 'Payment failed');
    }
  }, [signAndVerifyPayment, networkName, amount]);

  const executeBridgeAndPay = useCallback(async () => {
    if (!nexusSDK || !address) {
      setPaymentError('Wallet not connected');
      setPhase('error');
      return;
    }

    setPhase('bridging');
    setPaymentError(null);
    setUsedBridge(false);

    try {
      // Bridge only the shortfall (what's needed beyond current chain balance)
      const amountToBridge = bridgeAmount.toFixed(6);
      console.log(`[Bridge] Need ${paymentAmount} USDC, have ${currentBalance} on chain, bridging ${amountToBridge}`);
      setBridgeStatus('Preparing bridge...');
      setBridgeSteps([]);

      const formattedAmount = nexusSDK.convertTokenReadableAmountToBigInt(
        amountToBridge,
        'USDC' as SUPPORTED_TOKENS,
        chainId as SUPPORTED_CHAINS_IDS
      );

      const bridgeTxn = await nexusSDK.bridge(
        {
          token: 'USDC' as SUPPORTED_TOKENS,
          amount: formattedAmount,
          toChainId: chainId as SUPPORTED_CHAINS_IDS,
          recipient: address,
        },
        {
          onEvent: (event) => {
            console.log('[Bridge Event]', event.name, event.args);

            if (event.name === NEXUS_EVENTS.STEPS_LIST) {
              const steps = Array.isArray(event.args) ? event.args : [];
              setBridgeSteps(steps.map((s: { type: string }) => ({
                type: s.type,
                status: 'pending' as const,
                label: formatStepLabel(s.type),
              })));
            }

            if (event.name === NEXUS_EVENTS.STEP_COMPLETE) {
              const stepType = event.args?.type;
              setBridgeSteps(prev => prev.map(s =>
                s.type === stepType ? { ...s, status: 'complete' as const } : s
              ));
              setBridgeStatus(formatStepLabel(stepType) + ' ✓');
            }
          },
        }
      );

      if (!bridgeTxn) {
        throw new Error('Bridge transaction rejected');
      }

      setUsedBridge(true);
      setBridgeStatus('Bridge complete!');

      // Refresh balance after bridge
      await refreshBalances();

      // Now execute payment
      setPhase('paying');
      setBridgeStatus('');
      setBridgeSteps([]);
      await executePayment();
    } catch (err) {
      setPhase('error');
      setBridgeStatus('');
      setBridgeSteps([]);
      setPaymentError(err instanceof Error ? err.message : 'Bridge failed');
    }
  }, [nexusSDK, address, chainId, bridgeAmount, paymentAmount, currentBalance, refreshBalances, executePayment]);

  // Helper to format step labels
  const formatStepLabel = (type: string): string => {
    const labels: Record<string, string> = {
      'APPROVAL': 'Token approval',
      'INTENT_HASH_SIGNED': 'Signing intent',
      'DEPOSIT': 'Depositing funds',
      'WAIT_FOR_SETTLEMENT': 'Waiting for settlement',
      'SETTLED': 'Settled',
    };
    return labels[type] || type.replace(/_/g, ' ').toLowerCase();
  };

  const handlePayAgent = useCallback(async () => {
    setPaymentError(null);
    setUsedBridge(false);

    if (needsBridge) {
      // Auto-bridge and pay
      await executeBridgeAndPay();
    } else {
      // Direct payment
      setPhase('paying');
      await executePayment();
    }
  }, [needsBridge, executeBridgeAndPay, executePayment]);

  const handleReset = useCallback(() => {
    setPhase('idle');
    setPaymentError(null);
    setUsedBridge(false);
    reset();
  }, [reset]);

  const isLoading = phase === 'bridging' || phase === 'paying' || status === 'signing' || status === 'verifying';

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Pay Agent</h1>
          <p className="text-gray-400">
            One click. Any chain. Unified balance.
          </p>
        </div>

        {!isConnected ? (
          /* Not Connected State */
          <div className="bg-gray-900 rounded-2xl border border-gray-700 p-8">
            <div className="flex flex-col items-center justify-center">
              <p className="text-gray-400 mb-4">Connect wallet to pay</p>
              <ConnectButton />
            </div>
          </div>
        ) : (
          /* Connected State */
          <div className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden">
            {/* Agent Info */}
            <div className="p-6 border-b border-gray-700">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-green-400 to-emerald-600 flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">AI Research Agent</h2>
                  <p className="text-sm text-gray-400">{chainName} • Pay per query</p>
                </div>
              </div>
            </div>

            {/* Balance & Payment */}
            <div className="p-6">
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
                      Agent is ready. Your query has been processed.
                    </p>
                    {usedBridge && (
                      <p className="text-xs text-green-400/80 mt-2">
                        ✨ Used Avail Nexus to bridge your funds automatically
                      </p>
                    )}
                  </div>
                  <button
                    onClick={handleReset}
                    className="w-full py-2 text-gray-400 hover:text-white text-sm transition-colors"
                  >
                    Pay Again
                  </button>
                </div>
              ) : (
                /* Normal Payment View */
                <div className="space-y-4">
                  {/* Unified Balance */}
                  <div className="p-4 bg-gray-800 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm text-gray-400">Total Balance</span>
                      <span className="text-xs text-gray-500">All chains</span>
                    </div>
                    {nexusLoading ? (
                      <span className="text-gray-400">Loading...</span>
                    ) : (
                      <span className="text-2xl font-bold text-white">
                        {parseFloat(unifiedBalance).toFixed(2)} USDC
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

                  {/* Current Chain Status */}
                  <div className={`p-3 rounded-lg border ${
                    isUnsupportedChainError
                      ? 'border-red-500/30 bg-red-500/5'
                      : hasEnoughOnChain
                        ? 'border-green-500/30 bg-green-500/5'
                        : needsBridge
                          ? 'border-orange-500/30 bg-orange-500/5'
                          : 'border-red-500/30 bg-red-500/5'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">On {chainName}</span>
                      <span className={`text-sm font-medium ${
                        isUnsupportedChainError
                          ? 'text-red-400'
                          : hasEnoughOnChain ? 'text-green-400' : 'text-orange-400'
                      }`}>
                        {parseFloat(currentChainBalance).toFixed(2)} USDC
                      </span>
                    </div>
                    {isUnsupportedChainError ? (
                      <p className="text-xs text-red-400 mt-1">
                        Bridging not supported on {chainName}. Switch to {supportedChainNames}.
                      </p>
                    ) : !hasEnoughOnChain && (
                      <p className="text-xs text-gray-500 mt-1">
                        {needsBridge
                          ? `Will auto-bridge ~${bridgeAmount.toFixed(2)} USDC from other chains`
                          : 'Insufficient balance on any chain'}
                      </p>
                    )}
                  </div>

                  {/* Amount Input */}
                  <div className="flex items-center justify-between py-2">
                    <span className="text-gray-400">Amount</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        min="0.001"
                        step="0.01"
                        className="w-24 px-3 py-1.5 bg-gray-800 border border-gray-600 rounded-lg text-white text-right text-lg font-bold focus:outline-none focus:border-green-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        disabled={isLoading}
                      />
                      <span className="text-sm text-gray-500">USDC</span>
                    </div>
                  </div>

                  {/* Error */}
                  {(error || paymentError) && (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                      <p className="text-sm text-red-400">{error || paymentError}</p>
                    </div>
                  )}

                  {/* Action Button */}
                  <button
                    onClick={handlePayAgent}
                    disabled={isLoading || nexusLoading || !hasEnoughAnywhere || !isValidAmount || isUnsupportedChainError}
                    className="w-full py-4 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <span className="flex items-center justify-center gap-2">
                        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        {phase === 'bridging' ? 'Bridging via Nexus...' : status === 'signing' ? 'Sign in wallet...' : 'Verifying...'}
                      </span>
                    ) : (
                      `Pay ${amount} USDC`
                    )}
                  </button>

                  {/* Bridge Progress */}
                  {phase === 'bridging' && (
                    <div className="p-4 bg-orange-500/10 border border-orange-500/20 rounded-lg space-y-3">
                      <div className="flex items-center gap-2 text-orange-400">
                        <svg className="w-4 h-4 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                        </svg>
                        <span className="text-sm font-medium">Bridging {bridgeAmount.toFixed(2)} USDC</span>
                      </div>

                      {bridgeStatus && (
                        <p className="text-xs text-gray-400">{bridgeStatus}</p>
                      )}

                      {bridgeSteps.length > 0 && (
                        <div className="space-y-2">
                          {bridgeSteps.map((step, i) => (
                            <div key={step.type} className="flex items-center gap-2 text-xs">
                              {step.status === 'complete' ? (
                                <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                              ) : step.status === 'active' ? (
                                <svg className="w-4 h-4 text-orange-400 animate-spin" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                              ) : (
                                <div className="w-4 h-4 rounded-full border border-gray-600" />
                              )}
                              <span className={step.status === 'complete' ? 'text-green-400' : 'text-gray-400'}>
                                {step.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <p className="text-xs text-gray-500">
                        Check your wallet for signature requests
                      </p>
                    </div>
                  )}

                  {phase === 'error' && (
                    <button
                      onClick={handleReset}
                      className="w-full py-2 text-gray-400 hover:text-white text-sm transition-colors"
                    >
                      Try Again
                    </button>
                  )}

                  <p className="text-xs text-gray-500 text-center">
                    Gasless payment via x402 • Powered by Nexus
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
