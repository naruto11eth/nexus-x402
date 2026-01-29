'use client';

import { useState, useCallback, useMemo } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { formatUnits } from 'viem';
import DualFastBridge from '@/components/fast-bridge/dual-fast-bridge';
import { useNexus } from '@/components/nexus/NexusProvider';
import { useDualNexus } from '@/components/providers/dual-nexus-provider';
import { useX402Payment } from '@/hooks/use-x402-payment';

// USDC addresses for direct balance reading (mainnet)
const USDC_ADDRESSES: Record<number, `0x${string}`> = {
  8453: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // Base
  10: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', // Optimism
};

const ERC20_ABI = [
  {
    name: 'balanceOf',
    type: 'function',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ name: '', type: 'uint256' }],
  },
] as const;

// Check if network is mainnet
const isMainnetChain = (chainId: number) => chainId === 8453 || chainId === 10;

const AMOUNT_PRESETS = ['0.01', '0.1', '1', '1.1', '10'] as const;

interface NetworkOption {
  id: number;
  name: string;
  network: string;
}

// x402 payment networks supported by Meridian
// Testnets: Base Sepolia, OP Sepolia (OP Sepolia uses custom bypass)
// Mainnets: Base, Optimism
const NETWORK_OPTIONS: NetworkOption[] = [
  // Mainnets
  { id: 8453, name: 'Base', network: 'base' },
  { id: 10, name: 'Optimism', network: 'optimism' },
  // Testnets
  { id: 84532, name: 'Base Sepolia', network: 'base-sepolia' },
  { id: 11155420, name: 'OP Sepolia', network: 'optimism-sepolia' },
];

type FlowPhase =
  | 'checking'
  | 'sufficient'
  | 'insufficient'
  | 'bridging'
  | 'ready_to_pay'
  | 'paying'
  | 'success'
  | 'error';

export default function FastBridgePage() {
  const { address, isConnected } = useAccount();
  const { bridgableBalance, loading: nexusLoading } = useNexus();
  const { getBalanceForNetwork } = useDualNexus();
  const { signAndVerifyPayment, status: paymentStatus, error: paymentError, reset: resetPayment } = useX402Payment();

  const [paymentAmount, setPaymentAmount] = useState('0.01');
  const [selectedNetwork, setSelectedNetwork] = useState(NETWORK_OPTIONS[0]);
  const [phase, setPhase] = useState<FlowPhase>('checking');
  const [flowError, setFlowError] = useState<string | null>(null);
  const [paymentResult, setPaymentResult] = useState<{ success: boolean; paymentHeader?: string } | null>(null);

  const isMainnet = isMainnetChain(selectedNetwork.id);
  const mainnetUsdcAddress = USDC_ADDRESSES[selectedNetwork.id];

  // Direct USDC balance reading for mainnet chains
  const { data: mainnetBalance, isLoading: mainnetLoading } = useReadContract({
    address: mainnetUsdcAddress,
    abi: ERC20_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    chainId: selectedNetwork.id,
    query: {
      enabled: !!address && isMainnet && !!mainnetUsdcAddress,
    },
  });

  // Get balance from DualNexusProvider for cross-chain aggregation on mainnet
  const { balance: dualBalance, loading: dualLoading } = getBalanceForNetwork(selectedNetwork.id);

  // Get USDC balance - use direct read for mainnet, ElementsNexusProvider for testnet
  const chainUSDC = useMemo(() => {
    if (isMainnet) {
      // Mainnet: use direct contract read
      if (mainnetBalance === undefined) return null;
      return formatUnits(mainnetBalance, 6);
    } else {
      // Testnet: use ElementsNexusProvider bridgableBalance (which was working before)
      if (!bridgableBalance) return null;
      const usdc = bridgableBalance.find((b) => b.symbol === 'USDC');
      if (!usdc) return '0';
      const chainBal = usdc.breakdown?.find(
        (bd) => bd.chain?.id === selectedNetwork.id
      );
      return chainBal?.balance ?? '0';
    }
  }, [isMainnet, mainnetBalance, bridgableBalance, selectedNetwork.id]);

  const totalUSDC = useMemo(() => {
    if (isMainnet) {
      // Mainnet: use DualNexusProvider for cross-chain aggregation if available
      if (dualBalance) {
        const usdc = dualBalance.find((b) => b.symbol === 'USDC');
        if (usdc?.balance) return usdc.balance;
      }
      // Fallback to single-chain balance
      return chainUSDC ?? '0';
    } else {
      // Testnet: use ElementsNexusProvider bridgableBalance
      if (!bridgableBalance) return '0';
      const usdc = bridgableBalance.find((b) => b.symbol === 'USDC');
      return usdc?.balance ?? '0';
    }
  }, [isMainnet, dualBalance, bridgableBalance, chainUSDC]);

  const hasEnoughOnChain = chainUSDC !== null && parseFloat(chainUSDC) >= parseFloat(paymentAmount);
  const hasEnoughAnywhere = parseFloat(totalUSDC) >= parseFloat(paymentAmount);
  const balanceLoading = isMainnet ? mainnetLoading : nexusLoading;

  const displayPhase = useMemo((): FlowPhase => {
    if (phase === 'paying' || phase === 'success' || phase === 'error' || phase === 'bridging' || phase === 'ready_to_pay') {
      return phase;
    }
    if (balanceLoading || chainUSDC === null) return 'checking';
    if (hasEnoughOnChain) return 'sufficient';
    return 'insufficient';
  }, [phase, balanceLoading, chainUSDC, hasEnoughOnChain]);

  const executePayment = useCallback(async () => {
    setPhase('paying');
    setFlowError(null);
    try {
      const result = await signAndVerifyPayment({
        amount: paymentAmount,
        network: selectedNetwork.network,
        resource: 'https://demo.nexus-x402.com/fastbridge-access',
        description: `FastBridge demo x402 payment (${paymentAmount} USDC)`,
      });

      if (result.success) {
        setPhase('success');
        setPaymentResult(result);
      } else {
        setPhase('error');
        setFlowError(result.error || 'Payment verification failed');
      }
    } catch (err) {
      setPhase('error');
      setFlowError(err instanceof Error ? err.message : 'Payment failed');
    }
  }, [signAndVerifyPayment, paymentAmount, selectedNetwork.network]);

  const handleBridgeComplete = useCallback(() => {
    setPhase('ready_to_pay');
  }, []);

  const handleBridgeError = useCallback((message: string) => {
    setPhase('error');
    setFlowError(message);
  }, []);

  const handleReset = useCallback(() => {
    setPhase('checking');
    setFlowError(null);
    setPaymentResult(null);
    resetPayment();
  }, [resetPayment]);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 via-transparent to-green-500/10" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(249,115,22,0.15),transparent_50%)]" />
        <div className="relative max-w-6xl mx-auto px-4 py-12 md:py-16">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-500/10 rounded-full border border-orange-500/20 mb-6">
              <div className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
              <span className="text-sm text-orange-400 font-medium">Nexus Elements + x402</span>
            </div>
            <h1 className="text-3xl md:text-5xl font-bold text-white mb-4 tracking-tight">
              Pay from Any Chain
            </h1>
            <p className="text-lg text-gray-400 max-w-xl mx-auto">
              x402 payment on any supported chain &mdash; don&apos;t have USDC there? Nexus FastBridge
              brings it from wherever you have it.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-8">
        <div className="max-w-6xl mx-auto px-4">
          {!isConnected ? (
            <div className="max-w-md mx-auto p-8 bg-gray-900 rounded-xl border border-gray-800 text-center flex flex-col items-center">
              <p className="text-gray-400 mb-4">Connect your wallet to get started</p>
              <ConnectButton />
            </div>
          ) : (
            <div className="grid lg:grid-cols-12 gap-6">
              {/* Left: Payment Intent (4 cols) */}
              <div className="lg:col-span-4 space-y-6">
                <div className="p-6 bg-gray-900 rounded-xl border border-gray-800">
                  <h2 className="text-lg font-semibold text-white mb-4">x402 Payment</h2>

                  {/* Network selector */}
                  <div className="mb-4">
                    <label className="text-xs text-gray-500 mb-1.5 block">Network</label>
                    <div className="flex gap-2">
                      {NETWORK_OPTIONS.map((net) => (
                        <button
                          key={net.id}
                          onClick={() => {
                            setSelectedNetwork(net);
                            if (phase !== 'paying' && phase !== 'success') setPhase('checking');
                          }}
                          className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors ${
                            selectedNetwork.id === net.id
                              ? 'border-green-500/50 bg-green-500/10 text-green-400'
                              : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600'
                          }`}
                        >
                          {net.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Amount selector */}
                  <div className="mb-4">
                    <label className="text-xs text-gray-500 mb-1.5 block">Amount (USDC)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paymentAmount}
                      onChange={(e) => {
                        setPaymentAmount(e.target.value);
                        if (phase !== 'paying' && phase !== 'success') setPhase('checking');
                      }}
                      placeholder="Enter amount"
                      className="w-full px-3 py-2 mb-2 text-sm rounded-lg border border-gray-700 bg-gray-800 text-white placeholder-gray-500 focus:border-green-500 focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2">
                      {AMOUNT_PRESETS.map((amt) => (
                        <button
                          key={amt}
                          onClick={() => {
                            setPaymentAmount(amt);
                            if (phase !== 'paying' && phase !== 'success') setPhase('checking');
                          }}
                          className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                            paymentAmount === amt
                              ? 'border-green-500/50 bg-green-500/10 text-green-400'
                              : 'border-gray-700 bg-gray-800 text-gray-400 hover:border-gray-600'
                          }`}
                        >
                          {amt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Summary box */}
                  <div className="mb-4 p-3 rounded-lg border border-gray-700 bg-gray-800/50">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-400">Pay</span>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xl font-bold text-white">{paymentAmount}</span>
                        <span className="text-sm text-gray-400">USDC</span>
                        <span className="text-xs text-gray-500">on {selectedNetwork.name}</span>
                      </div>
                    </div>
                    {isMainnet && (
                      <p className="text-xs text-blue-400 mt-2">
                        Demo mode: Payment goes to your own wallet
                      </p>
                    )}
                  </div>

                  {/* Balance Status */}
                  <div className={`p-3 rounded-lg border mb-4 ${
                    displayPhase === 'checking' ? 'border-gray-700' :
                    displayPhase === 'sufficient' || displayPhase === 'ready_to_pay' ? 'border-green-500/30 bg-green-500/5' :
                    displayPhase === 'insufficient' ? 'border-orange-500/30 bg-orange-500/5' :
                    'border-gray-700'
                  }`}>
                    {displayPhase === 'checking' ? (
                      <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <div className="w-3 h-3 border-2 border-gray-500 border-t-green-500 rounded-full animate-spin" />
                        Checking USDC on {selectedNetwork.name}...
                      </div>
                    ) : displayPhase === 'sufficient' || displayPhase === 'ready_to_pay' ? (
                      <div className="text-sm">
                        <div className="flex items-center gap-2 text-green-400 mb-0.5">
                          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          {chainUSDC} USDC on {selectedNetwork.name}
                        </div>
                        <p className="text-gray-500 text-xs pl-6">Ready to pay</p>
                      </div>
                    ) : displayPhase === 'insufficient' ? (
                      <div className="text-sm">
                        <div className="flex items-center gap-2 text-orange-400 mb-0.5">
                          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {chainUSDC} USDC on {selectedNetwork.name}
                        </div>
                        <p className="text-gray-500 text-xs pl-6">
                          {hasEnoughAnywhere
                            ? `${totalUSDC} USDC total across chains — bridge first`
                            : 'Insufficient USDC on any chain'}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {/* Actions */}
                  {(displayPhase === 'sufficient' || displayPhase === 'ready_to_pay') && (
                    <button
                      onClick={executePayment}
                      className="w-full py-3 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-colors"
                    >
                      Pay {paymentAmount} USDC via x402
                    </button>
                  )}

                  {displayPhase === 'paying' && (
                    <div className="flex items-center justify-center gap-2 py-3 text-blue-400">
                      <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm">
                        {paymentStatus === 'signing' ? 'Sign in wallet...' :
                         paymentStatus === 'verifying' ? 'Verifying with Meridian...' :
                         'Processing...'}
                      </span>
                    </div>
                  )}

                  {displayPhase === 'success' && (
                    <div className="space-y-3">
                      <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg">
                        <div className="flex items-center gap-2 text-green-400 mb-1">
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                          <span className="font-medium">Content Unlocked!</span>
                        </div>
                      </div>

                      {/* Token-gated content */}
                      <div className="p-4 bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/20 rounded-lg">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full">Premium</span>
                          <span className="text-xs text-gray-500">Paid {paymentAmount} USDC</span>
                        </div>
                        <h4 className="text-white font-semibold mb-2">Secret Alpha: Cross-Chain Arbitrage</h4>
                        <p className="text-sm text-gray-300 mb-3">
                          This content was paywalled via x402. You signed a gasless EIP-3009 authorization,
                          Meridian settled it on-chain, and now you have access.
                        </p>
                        <div className="p-3 bg-gray-900/50 rounded-lg text-xs font-mono text-gray-400">
                          <p className="text-green-400 mb-1"># The secret strategy:</p>
                          <p>1. Monitor USDC price across DEXs on different L2s</p>
                          <p>2. Use Nexus unified balance to spot opportunities</p>
                          <p>3. Bridge + swap in one intent via FastBridge</p>
                          <p>4. Profit from the price differential</p>
                        </div>
                        <p className="text-xs text-gray-500 mt-3">
                          TX verified via Meridian • Gasless payment • {selectedNetwork.name}
                        </p>
                      </div>
                    </div>
                  )}

                  {displayPhase === 'error' && (
                    <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                      <div className="flex items-center gap-2 text-red-400 mb-1">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        <span className="font-medium">Error</span>
                      </div>
                      <p className="text-sm text-red-300">{flowError || paymentError}</p>
                    </div>
                  )}

                  {(displayPhase === 'success' || displayPhase === 'error') && (
                    <button
                      onClick={handleReset}
                      className="mt-3 w-full text-sm text-gray-400 hover:text-white transition-colors underline"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Flow Steps */}
                <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-800/50">
                  <h3 className="text-sm font-medium text-gray-300 mb-3">Flow</h3>
                  <div className="space-y-3">
                    <FlowStep
                      step={1}
                      label={`Check balance on ${selectedNetwork.name}`}
                      status={displayPhase === 'checking' ? 'active' : 'done'}
                    />
                    <FlowStep
                      step={2}
                      label={hasEnoughOnChain ? 'Funds available (skip bridge)' : 'Bridge USDC via FastBridge'}
                      status={
                        displayPhase === 'insufficient' || displayPhase === 'bridging' ? 'active' :
                        displayPhase === 'sufficient' ? 'skipped' :
                        displayPhase === 'ready_to_pay' || displayPhase === 'paying' || displayPhase === 'success' ? 'done' :
                        displayPhase === 'error' && flowError ? 'error' :
                        'pending'
                      }
                    />
                    <FlowStep
                      step={3}
                      label={`Sign x402 payment (${paymentAmount} USDC)`}
                      status={
                        displayPhase === 'paying' ? 'active' :
                        displayPhase === 'success' ? 'done' :
                        displayPhase === 'error' && paymentError ? 'error' :
                        'pending'
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Middle: FastBridge (5 cols) */}
              <div className="lg:col-span-5 space-y-6">
                <div className={`bg-gray-900 rounded-xl border border-gray-800 p-6 ${displayPhase === 'sufficient' ? 'opacity-50 pointer-events-none' : ''}`}>
                  <h2 className="text-lg font-semibold text-white mb-4">
                    {displayPhase === 'insufficient' || displayPhase === 'bridging'
                      ? `Bridge USDC to ${selectedNetwork.name}`
                      : 'FastBridge'}
                    <span className="ml-2 text-xs font-normal px-2 py-0.5 rounded-full bg-gray-800 text-gray-400">
                      {isMainnet ? 'Mainnet' : 'Testnet'}
                    </span>
                  </h2>

                  <DualFastBridge
                    selectedChainId={selectedNetwork.id}
                    connectedAddress={address!}
                    onStart={() => setPhase('bridging')}
                    onComplete={handleBridgeComplete}
                    onError={handleBridgeError}
                  />
                </div>

                {displayPhase === 'ready_to_pay' && (
                  <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg text-center">
                    <p className="text-green-400 font-medium mb-2">Bridge complete — funds are on {selectedNetwork.name}</p>
                    <button
                      onClick={executePayment}
                      className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-lg transition-colors"
                    >
                      Pay {paymentAmount} USDC via x402
                    </button>
                  </div>
                )}
              </div>

              {/* Right: How it works (3 cols) */}
              <div className="lg:col-span-3">
                <div className="p-4 bg-gray-900/50 rounded-lg border border-gray-800/50 sticky top-20">
                  <h3 className="text-sm font-medium text-gray-300 mb-3">How it works</h3>
                  <ol className="text-xs text-gray-500 space-y-2 list-decimal list-inside">
                    <li>x402 requires {paymentAmount} USDC on {selectedNetwork.name}</li>
                    <li>If you don&apos;t have it there, FastBridge aggregates USDC from all your chains</li>
                    <li>One-click bridge moves the exact amount to {selectedNetwork.name}</li>
                    <li>Then you sign a gasless EIP-3009 authorization for x402</li>
                    <li>Meridian verifies the payment off-chain &mdash; done</li>
                  </ol>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function FlowStep({ step, label, status }: {
  step: number;
  label: string;
  status: 'pending' | 'active' | 'done' | 'skipped' | 'error';
}) {
  return (
    <div className="flex items-center gap-3">
      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
        status === 'done' ? 'bg-green-500/20 text-green-400' :
        status === 'active' ? 'bg-blue-500/20 text-blue-400' :
        status === 'skipped' ? 'bg-gray-700/50 text-gray-500' :
        status === 'error' ? 'bg-red-500/20 text-red-400' :
        'bg-gray-800 text-gray-500'
      }`}>
        {status === 'done' ? (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        ) : status === 'active' ? (
          <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
        ) : status === 'skipped' ? (
          <span className="text-xs">&mdash;</span>
        ) : (
          step
        )}
      </div>
      <span className={`text-sm ${
        status === 'done' ? 'text-green-400' :
        status === 'active' ? 'text-white' :
        status === 'skipped' ? 'text-gray-600 line-through' :
        status === 'error' ? 'text-red-400' :
        'text-gray-500'
      }`}>
        {label}
      </span>
    </div>
  );
}
