'use client';

import { useState } from 'react';
import { useAccount, useChainId } from 'wagmi';
import { parseUnits } from 'viem';
import { useX402Nexus, X402NexusStatus } from '@/hooks/use-x402-nexus';
import { useUnifiedBalance } from '@/hooks/use-unified-balance';

/**
 * x402 + Nexus Bridge Demo Component
 *
 * Flow:
 * 1. User selects SOURCE chain (where they pay USDC via x402)
 * 2. User selects DESTINATION chain (where tokens are bridged via Nexus)
 * 3. User signs EIP-3009 authorization (gasless)
 * 4. Backend settles x402 payment via Meridian
 * 5. Nexus SDK executes cross-chain bridge
 */

const SUPPORTED_CHAINS = [
  { id: 84532, name: 'Base Sepolia', logo: '/chains/base.svg' },
  { id: 11155420, name: 'Optimism Sepolia', logo: '/chains/op.svg' },
];

const DESTINATION_CHAINS = [
  { id: 421614, name: 'Arbitrum Sepolia', logo: '/chains/arb.svg' },
  { id: 11155420, name: 'Optimism Sepolia', logo: '/chains/op.svg' },
  { id: 84532, name: 'Base Sepolia', logo: '/chains/base.svg' },
  { id: 11155111, name: 'Sepolia', logo: '/chains/eth.svg' },
];

const STEP_DESCRIPTIONS: Record<X402NexusStatus, { title: string; icon: string; color: string }> = {
  idle: { title: 'Ready', icon: '💡', color: 'text-gray-400' },
  preparing: { title: 'Preparing', icon: '⚙️', color: 'text-blue-400' },
  signing: { title: 'Sign Payment', icon: '✍️', color: 'text-yellow-400' },
  verifying: { title: 'Verifying', icon: '🔍', color: 'text-blue-400' },
  settling: { title: 'Settling', icon: '💰', color: 'text-purple-400' },
  bridging: { title: 'Bridging', icon: '🌉', color: 'text-green-400' },
  success: { title: 'Complete', icon: '✅', color: 'text-green-400' },
  error: { title: 'Error', icon: '❌', color: 'text-red-400' },
};

export function X402NexusDemo() {
  const { isConnected } = useAccount();
  const currentChainId = useChainId();
  const { data: balances } = useUnifiedBalance();
  const {
    executeX402NexusBridge,
    status,
    error,
    currentStep,
    reset,
    isReady,
  } = useX402Nexus();

  // Form state
  const [sourceChainId, setSourceChainId] = useState(84532); // Base Sepolia default
  const [toChainId, setToChainId] = useState(421614); // Arbitrum Sepolia default
  const [bridgeAmount, setBridgeAmount] = useState('1.0');
  const [paymentFee, setPaymentFee] = useState('0.01');
  const [result, setResult] = useState<{
    success: boolean;
    paymentTxHash?: string;
    bridgeExplorerUrl?: string;
    error?: string;
  } | null>(null);

  // Get USDC balance
  const usdcBalance = balances?.find((b) => b.symbol === 'USDC')?.balance ?? '0';

  // Filter destination chains to exclude source chain
  const availableDestinations = DESTINATION_CHAINS.filter(c => c.id !== sourceChainId);

  const handleExecute = async () => {
    if (!bridgeAmount || parseFloat(bridgeAmount) <= 0) {
      return;
    }

    setResult(null);

    const outcome = await executeX402NexusBridge({
      // Source chain (where x402 payment happens)
      sourceChainId,
      // Destination chain (where tokens are bridged)
      toChainId,
      // x402 payment fee
      paymentAmount: paymentFee,
      // Nexus bridge params
      bridgeToken: 'USDC',
      bridgeAmount: parseUnits(bridgeAmount, 6),
      description: `x402 Bridge: ${bridgeAmount} USDC from chain ${sourceChainId} to ${toChainId}`,
    });

    setResult(outcome);
  };

  const isProcessing = ['preparing', 'signing', 'verifying', 'settling', 'bridging'].includes(status);
  const stepInfo = STEP_DESCRIPTIONS[status];

  // Get chain names for display
  const sourceChainName = SUPPORTED_CHAINS.find(c => c.id === sourceChainId)?.name || 'Unknown';
  const destChainName = DESTINATION_CHAINS.find(c => c.id === toChainId)?.name || 'Unknown';

  return (
    <div className="bg-gray-900 rounded-2xl border border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600/20 to-purple-600/20 p-6 border-b border-gray-700">
        <div className="flex items-center gap-3 mb-2">
          <span className="text-2xl">🔗</span>
          <h2 className="text-xl font-bold text-white">x402 + Nexus Bridge</h2>
        </div>
        <p className="text-gray-300 text-sm">
          Pay via x402 on source chain, bridge tokens to destination via Nexus.
        </p>
      </div>

      {/* Flow Diagram */}
      <div className="p-4 bg-gray-800/50 border-b border-gray-700">
        <div className="flex items-center justify-between text-xs">
          <FlowStep
            step="1"
            label="Sign"
            active={status === 'signing'}
            complete={['verifying', 'settling', 'bridging', 'success'].includes(status)}
          />
          <FlowArrow />
          <FlowStep
            step="2"
            label="Verify"
            active={status === 'verifying'}
            complete={['settling', 'bridging', 'success'].includes(status)}
          />
          <FlowArrow />
          <FlowStep
            step="3"
            label="Settle"
            active={status === 'settling'}
            complete={['bridging', 'success'].includes(status)}
          />
          <FlowArrow />
          <FlowStep
            step="4"
            label="Bridge"
            active={status === 'bridging'}
            complete={status === 'success'}
          />
        </div>
      </div>

      {/* Form */}
      <div className="p-6 space-y-5">
        {/* Source Chain */}
        <div>
          <label className="block text-sm text-gray-400 mb-2">Source Chain (Pay USDC here)</label>
          <select
            value={sourceChainId}
            onChange={(e) => {
              const newSourceId = Number(e.target.value);
              setSourceChainId(newSourceId);
              // If destination is same as new source, change destination
              if (toChainId === newSourceId) {
                const firstAvailable = DESTINATION_CHAINS.find(c => c.id !== newSourceId);
                if (firstAvailable) setToChainId(firstAvailable.id);
              }
            }}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
            disabled={isProcessing}
          >
            {SUPPORTED_CHAINS.map((chain) => (
              <option key={chain.id} value={chain.id}>
                {chain.name}
              </option>
            ))}
          </select>
          {currentChainId !== sourceChainId && (
            <p className="text-xs text-yellow-400 mt-1">
              You'll be asked to switch to {sourceChainName}
            </p>
          )}
        </div>

        {/* Destination Chain */}
        <div>
          <label className="block text-sm text-gray-400 mb-2">Destination Chain (Receive tokens here)</label>
          <select
            value={toChainId}
            onChange={(e) => setToChainId(Number(e.target.value))}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
            disabled={isProcessing}
          >
            {availableDestinations.map((chain) => (
              <option key={chain.id} value={chain.id}>
                {chain.name}
              </option>
            ))}
          </select>
        </div>

        {/* Bridge Amount */}
        <div>
          <label className="block text-sm text-gray-400 mb-2">Bridge Amount (USDC)</label>
          <div className="relative">
            <input
              type="number"
              value={bridgeAmount}
              onChange={(e) => setBridgeAmount(e.target.value)}
              className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white text-lg focus:border-blue-500 focus:outline-none"
              placeholder="0.00"
              disabled={isProcessing}
              min="0.01"
              step="0.01"
            />
            <button
              onClick={() => setBridgeAmount(usdcBalance)}
              disabled={isProcessing}
              className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs bg-gray-700 hover:bg-gray-600 rounded text-gray-300"
            >
              MAX
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Balance: {parseFloat(usdcBalance).toFixed(2)} USDC
          </p>
        </div>

        {/* x402 Payment Fee */}
        <div>
          <label className="block text-sm text-gray-400 mb-2">x402 Service Fee (USDC)</label>
          <select
            value={paymentFee}
            onChange={(e) => setPaymentFee(e.target.value)}
            className="w-full px-4 py-3 bg-gray-800 border border-gray-600 rounded-lg text-white focus:border-blue-500 focus:outline-none"
            disabled={isProcessing}
          >
            <option value="0.01">$0.01</option>
            <option value="0.05">$0.05</option>
            <option value="0.10">$0.10</option>
          </select>
          <p className="text-xs text-gray-500 mt-1">
            Paid via x402 (gasless signature) on {sourceChainName}
          </p>
        </div>

        {/* Route Summary */}
        <div className="p-3 bg-gray-800/70 rounded-lg border border-gray-700">
          <p className="text-sm text-gray-300">
            <span className="text-gray-500">Route:</span>{' '}
            <span className="text-blue-400">{sourceChainName}</span>
            {' → '}
            <span className="text-green-400">{destChainName}</span>
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Pay ${paymentFee} fee + bridge {bridgeAmount} USDC
          </p>
        </div>

        {/* Status Display */}
        <div className={`p-4 rounded-lg ${
          status === 'error' ? 'bg-red-500/10 border border-red-500/30' :
          status === 'success' ? 'bg-green-500/10 border border-green-500/30' :
          'bg-gray-800 border border-gray-700'
        }`}>
          <div className="flex items-center gap-3">
            <span className="text-2xl">{stepInfo.icon}</span>
            <div className="flex-1">
              <p className={`font-medium ${stepInfo.color}`}>{stepInfo.title}</p>
              <p className="text-sm text-gray-400">{currentStep}</p>
            </div>
            {isProcessing && (
              <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
            )}
          </div>

          {error && (
            <p className="mt-2 text-sm text-red-400">{error}</p>
          )}
        </div>

        {/* Result */}
        {result?.success && (
          <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg space-y-2">
            <p className="text-green-400 font-medium">Bridge Successful!</p>
            {result.paymentTxHash && (
              <p className="text-xs text-gray-400">
                Payment TX: <code className="text-gray-300">{result.paymentTxHash.slice(0, 10)}...{result.paymentTxHash.slice(-8)}</code>
              </p>
            )}
            {result.bridgeExplorerUrl && (
              <a
                href={result.bridgeExplorerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300"
              >
                View Bridge on Explorer
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={handleExecute}
            disabled={!isReady || isProcessing || !bridgeAmount || parseFloat(bridgeAmount) <= 0}
            className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all ${
              isProcessing
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white'
            }`}
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Processing...
              </span>
            ) : (
              'Execute x402 + Bridge'
            )}
          </button>

          {(status === 'success' || status === 'error') && (
            <button
              onClick={() => {
                reset();
                setResult(null);
              }}
              className="py-3 px-6 bg-gray-700 hover:bg-gray-600 rounded-lg text-white font-medium transition-colors"
            >
              Reset
            </button>
          )}
        </div>

        {/* Info */}
        <div className="p-4 bg-gray-800/50 rounded-lg space-y-2">
          <h4 className="text-sm font-medium text-gray-300">How it works:</h4>
          <ol className="text-xs text-gray-400 space-y-1 list-decimal list-inside">
            <li>Sign EIP-3009 authorization on {sourceChainName} (gasless)</li>
            <li>Meridian settles the x402 payment on-chain</li>
            <li>Nexus SDK bridges tokens to {destChainName}</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

// Helper components
function FlowStep({ step, label, active, complete }: {
  step: string;
  label: string;
  active: boolean;
  complete: boolean;
}) {
  return (
    <div className={`flex flex-col items-center gap-1 ${
      active ? 'text-blue-400' : complete ? 'text-green-400' : 'text-gray-500'
    }`}>
      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
        active ? 'bg-blue-500/30 ring-2 ring-blue-400' :
        complete ? 'bg-green-500/30' :
        'bg-gray-700'
      }`}>
        {complete ? '✓' : step}
      </div>
      <span className="text-[10px]">{label}</span>
    </div>
  );
}

function FlowArrow() {
  return (
    <div className="flex-1 max-w-12 h-px bg-gradient-to-r from-gray-600 to-gray-700" />
  );
}
