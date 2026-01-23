'use client';

import { useState, useCallback } from 'react';
import { useX402Payment, type PaymentParams, type PaymentResult } from '@/hooks/use-x402-payment';
import { useNexusBridge } from '@/hooks/use-nexus-bridge';
import { useNexus } from '@/components/providers/nexus-provider';
import type { BridgeParams } from '@/types/nexus';

export type X402NexusStatus =
  | 'idle'
  | 'signing'     // User signing x402 payment
  | 'verifying'   // Verifying payment with Meridian
  | 'bridging'    // Executing Nexus bridge
  | 'success'
  | 'error';

interface X402NexusBridgeParams {
  // x402 payment amount (for API access fee)
  paymentAmount: string; // e.g., "0.01" USDC
  paymentNetwork?: string; // e.g., "base-sepolia" - defaults to base-sepolia
  // Nexus bridge parameters
  bridgeToken: string;
  bridgeAmount: bigint;
  toChainId: number;
  description?: string;
}

interface X402NexusBridgeResult {
  success: boolean;
  paymentResult?: PaymentResult;
  bridgeExplorerUrl?: string;
  error?: string;
}

interface UseX402NexusBridgeReturn {
  executeX402NexusBridge: (params: X402NexusBridgeParams) => Promise<X402NexusBridgeResult>;
  status: X402NexusStatus;
  error: string | null;
  paymentStatus: string;
  bridgeStatus: string;
  reset: () => void;
}

/**
 * Combined hook for x402 payment verification followed by Nexus cross-chain bridging.
 *
 * Flow:
 * 1. User signs x402 payment (EIP-3009 TransferWithAuthorization)
 * 2. Meridian API verifies the payment signature
 * 3. On success, Nexus SDK executes the cross-chain bridge
 */
export function useX402NexusBridge(): UseX402NexusBridgeReturn {
  const { isInitialized, isInitializing: nexusLoading } = useNexus();
  const {
    signAndVerifyPayment,
    status: paymentStatus,
    error: paymentError,
    reset: resetPayment,
  } = useX402Payment();
  const {
    bridge: executeBridge,
    status: bridgeStatus,
    error: bridgeError,
    explorerUrl,
    reset: resetBridge,
  } = useNexusBridge();

  const [status, setStatus] = useState<X402NexusStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const executeX402NexusBridge = useCallback(async (
    params: X402NexusBridgeParams
  ): Promise<X402NexusBridgeResult> => {
    if (!isInitialized && !nexusLoading) {
      return { success: false, error: 'Nexus SDK not initialized' };
    }

    setStatus('signing');
    setError(null);

    try {
      // Step 1: Sign and verify x402 payment
      console.log('[x402-Nexus] Starting x402 payment verification...');

      const paymentParams: PaymentParams = {
        amount: params.paymentAmount,
        network: params.paymentNetwork || 'base-sepolia', // Default to Base Sepolia
        description: params.description || 'Cross-chain bridge fee',
        resource: 'https://nexus-x402.demo/bridge',
      };

      setStatus('verifying');
      const paymentResult = await signAndVerifyPayment(paymentParams);

      if (!paymentResult.success) {
        console.error('[x402-Nexus] Payment verification failed:', paymentResult.error);
        setError(paymentResult.error || 'Payment verification failed');
        setStatus('error');
        return {
          success: false,
          paymentResult,
          error: paymentResult.error,
        };
      }

      console.log('[x402-Nexus] Payment verified! Proceeding with bridge...');

      // Step 2: Execute Nexus bridge
      setStatus('bridging');

      const bridgeParams: BridgeParams = {
        token: params.bridgeToken,
        amount: params.bridgeAmount,
        toChainId: params.toChainId,
      };

      const bridgeResult = await executeBridge(bridgeParams);

      if (!bridgeResult?.success) {
        console.error('[x402-Nexus] Bridge failed:', bridgeResult?.error);
        setError(bridgeResult?.error || 'Bridge failed');
        setStatus('error');
        return {
          success: false,
          paymentResult,
          error: bridgeResult?.error || 'Bridge execution failed',
        };
      }

      console.log('[x402-Nexus] Bridge successful!', bridgeResult.explorerUrl);
      setStatus('success');

      return {
        success: true,
        paymentResult,
        bridgeExplorerUrl: bridgeResult.explorerUrl,
      };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error('[x402-Nexus] Error:', err);
      setError(errorMessage);
      setStatus('error');
      return { success: false, error: errorMessage };
    }
  }, [isInitialized, nexusLoading, signAndVerifyPayment, executeBridge]);

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
    resetPayment();
    resetBridge();
  }, [resetPayment, resetBridge]);

  return {
    executeX402NexusBridge,
    status,
    error: error || paymentError || bridgeError,
    paymentStatus,
    bridgeStatus,
    reset,
  };
}

// UI Component
interface X402NexusBridgeUIProps {
  onBridgeComplete?: (result: X402NexusBridgeResult) => void;
}

export function X402NexusBridgeUI({ onBridgeComplete }: X402NexusBridgeUIProps) {
  const {
    executeX402NexusBridge,
    status,
    error,
    paymentStatus,
    bridgeStatus,
    reset,
  } = useX402NexusBridge();

  const [amount, setAmount] = useState('1.0');
  const [toChainId, setToChainId] = useState(11155420); // Optimism Sepolia

  const handleBridge = async () => {
    const result = await executeX402NexusBridge({
      paymentAmount: '0.01', // $0.01 fee
      paymentNetwork: 'base-sepolia', // x402 payment always on Base Sepolia
      bridgeToken: 'USDC',
      bridgeAmount: BigInt(Math.floor(parseFloat(amount) * 1e6)),
      toChainId,
      description: 'Cross-chain bridge with x402 payment',
    });

    if (onBridgeComplete) {
      onBridgeComplete(result);
    }
  };

  const getStatusDisplay = () => {
    switch (status) {
      case 'signing':
        return 'Sign the payment authorization in your wallet...';
      case 'verifying':
        return 'Verifying payment with Meridian...';
      case 'bridging':
        return 'Executing cross-chain bridge via Nexus...';
      case 'success':
        return 'Bridge completed successfully!';
      case 'error':
        return `Error: ${error}`;
      default:
        return 'Ready to bridge';
    }
  };

  const isProcessing = ['signing', 'verifying', 'bridging'].includes(status);

  return (
    <div className="bg-gray-800 rounded-lg p-6 space-y-4">
      <h3 className="text-lg font-semibold text-white">x402 + Nexus Bridge</h3>
      <p className="text-sm text-gray-400">
        Pay a small fee with x402 protocol, then bridge tokens cross-chain via Nexus.
      </p>

      <div className="space-y-3">
        <div>
          <label className="block text-sm text-gray-400 mb-1">Amount (USDC)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white"
            disabled={isProcessing}
            min="0.01"
            step="0.01"
          />
        </div>

        <div>
          <label className="block text-sm text-gray-400 mb-1">Destination Chain</label>
          <select
            value={toChainId}
            onChange={(e) => setToChainId(Number(e.target.value))}
            className="w-full px-3 py-2 bg-gray-700 rounded-lg text-white"
            disabled={isProcessing}
          >
            <option value={11155420}>Optimism Sepolia</option>
            <option value={84532}>Base Sepolia</option>
            <option value={421614}>Arbitrum Sepolia</option>
          </select>
        </div>
      </div>

      <div className="p-3 bg-gray-700/50 rounded-lg">
        <p className="text-sm text-gray-300">{getStatusDisplay()}</p>
        {status !== 'idle' && (
          <div className="mt-2 flex gap-2 text-xs text-gray-500">
            <span>Payment: {paymentStatus}</span>
            <span>|</span>
            <span>Bridge: {bridgeStatus}</span>
          </div>
        )}
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleBridge}
          disabled={isProcessing || !amount || parseFloat(amount) <= 0}
          className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-colors ${
            isProcessing
              ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
              : 'bg-green-500 hover:bg-green-600 text-white'
          }`}
        >
          {isProcessing ? 'Processing...' : 'Bridge with x402'}
        </button>

        {(status === 'success' || status === 'error') && (
          <button
            onClick={reset}
            className="py-3 px-4 bg-gray-600 hover:bg-gray-500 rounded-lg text-white"
          >
            Reset
          </button>
        )}
      </div>

      <p className="text-xs text-gray-500 text-center">
        Fee: $0.01 USDC (via x402) + network gas
      </p>
    </div>
  );
}
