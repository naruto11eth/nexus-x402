'use client';

import { useState, useCallback } from 'react';
import { useAccount, useChainId, useSwitchChain } from 'wagmi';
import { createWalletClient, custom } from 'viem';
import { baseSepolia, optimismSepolia } from 'viem/chains';
import { createPaymentHeader, selectPaymentRequirements } from 'x402/client';
import { ChainIdToNetwork, PaymentRequirementsSchema } from 'x402/types';
import axios from 'axios';
import { useNexus } from '@/components/providers/nexus-provider';
import type { BridgeParams as NexusBridgeParams } from '@/types/nexus';

/**
 * x402 + Nexus Bridge Hook
 *
 * This hook implements the full x402 payment + Nexus bridge flow.
 */

// x402 V1 Contract (simpler, no Across required - from meridian-demo .env.sample)
const X402_V1_CONTRACT = '0xF0d60574850F69Caf0c3591fB3D04035AaB77769' as `0x${string}`;

// x402 V2 Proxy Contract (from meridian-demo - supports cross-chain via Across)
// This requires additional depositParams for cross-chain
const X402_V2_PROXY = '0xe72163ccCD6e7E2d5aC27a23A9496c481080AcA1' as `0x${string}`;

// Credited recipient (merchant) address for V2 proxy
const CREDITED_RECIPIENT = '0x85B7B882EeCDfC709EF167Ec8D350064E85F1b07' as `0x${string}`;

// Use V1 contract for simpler same-chain payments (no Across required)
const USE_V1_CONTRACT = true;

// Chain configurations
const CHAIN_CONFIG: Record<number, {
  name: string;
  network: string;
  usdc: `0x${string}`;
  chain: typeof baseSepolia | typeof optimismSepolia;
}> = {
  84532: {
    name: 'Base Sepolia',
    network: 'base-sepolia',
    usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
    chain: baseSepolia,
  },
  11155420: {
    name: 'Optimism Sepolia',
    network: 'optimism-sepolia',
    usdc: '0x5fd84259d66Cd46123540766Be93DFE6D43130D7',
    chain: optimismSepolia,
  },
};

export type X402NexusStatus =
  | 'idle'
  | 'preparing'
  | 'signing'
  | 'verifying'
  | 'settling'
  | 'bridging'
  | 'success'
  | 'error';

export interface X402NexusParams {
  // Source chain (where x402 payment happens)
  sourceChainId: number;
  // Destination chain (where tokens are bridged to)
  toChainId: number;
  // Payment amount in USDC (human readable, e.g., "0.01")
  paymentAmount: string;
  // Token to bridge
  bridgeToken: string;
  // Amount to bridge in smallest units
  bridgeAmount: bigint;
  // Optional
  description?: string;
  recipient?: string;
}

export interface X402NexusResult {
  success: boolean;
  paymentTxHash?: string;
  bridgeExplorerUrl?: string;
  error?: string;
  step?: string;
}

interface UseX402NexusReturn {
  executeX402NexusBridge: (params: X402NexusParams) => Promise<X402NexusResult>;
  status: X402NexusStatus;
  error: string | null;
  currentStep: string;
  reset: () => void;
  isReady: boolean;
}

export function useX402Nexus(): UseX402NexusReturn {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { sdk, isInitialized } = useNexus();

  const [status, setStatus] = useState<X402NexusStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<string>('Ready');

  const isReady = isConnected && isInitialized;

  /**
   * Execute the full x402 + Nexus bridge flow
   */
  const executeX402NexusBridge = useCallback(async (
    params: X402NexusParams
  ): Promise<X402NexusResult> => {
    if (!isConnected || !address) {
      return { success: false, error: 'Wallet not connected', step: 'init' };
    }

    setStatus('preparing');
    setCurrentStep('Preparing payment...');
    setError(null);

    try {
      // Get source chain config
      const sourceConfig = CHAIN_CONFIG[params.sourceChainId];
      if (!sourceConfig) {
        throw new Error(`Source chain ${params.sourceChainId} not supported`);
      }

      const { network, usdc: usdcAddress, chain: sourceChain } = sourceConfig;

      console.log('[x402-Nexus] Source chain:', sourceConfig.name, '(', params.sourceChainId, ')');
      console.log('[x402-Nexus] Destination chain:', params.toChainId);

      // Switch to source chain if needed
      if (chainId !== params.sourceChainId) {
        setCurrentStep(`Switching to ${sourceConfig.name}...`);
        try {
          await switchChainAsync({ chainId: params.sourceChainId });
        } catch {
          throw new Error(`Please switch to ${sourceConfig.name} to continue`);
        }
      }

      // Step 1: Get payment requirements from Meridian via our test endpoint
      // This follows the exact x402 protocol: request → 402 → sign → retry
      console.log('[x402-Nexus] Step 1: Getting 402 payment requirements from Meridian...');
      setCurrentStep('Getting payment requirements...');

      let accepts: Array<Record<string, unknown>> = [];

      try {
        // Call our test endpoint without X-PAYMENT to trigger 402
        const response = await axios.post('/api/x402-test', {}, {
          validateStatus: (status) => status === 402 || status === 200,
        });

        console.log('[x402-Nexus] Test endpoint response:', response.status, response.data);

        if (response.status === 402 && response.data.accepts) {
          accepts = response.data.accepts;
          console.log('[x402-Nexus] Got 402 with', accepts.length, 'payment options');
        } else {
          console.log('[x402-Nexus] Unexpected response, building requirements manually');
        }
      } catch (reqError) {
        console.log('[x402-Nexus] Could not get Meridian requirements:', reqError);
      }

      // Find the payment requirement for our network
      let selectedFromMeridian = accepts.find(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (r: any) => r.network === network
      );

      // Build payment amount in smallest units (6 decimals for USDC)
      const amountInSmallestUnit = Math.floor(parseFloat(params.paymentAmount) * 1e6).toString();

      // If Meridian returned requirements, use those (with our amount)
      // Otherwise build from scratch (fallback)
      const contractAddress = USE_V1_CONTRACT ? X402_V1_CONTRACT : X402_V2_PROXY;
      const recipientAddress = USE_V1_CONTRACT ? contractAddress : CREDITED_RECIPIENT;

      console.log('[x402-Nexus] Using contract:', contractAddress);
      console.log('[x402-Nexus] Meridian requirements found:', !!selectedFromMeridian);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const paymentRequirements: any = selectedFromMeridian ? {
        ...selectedFromMeridian,
        maxAmountRequired: amountInSmallestUnit,
      } : {
        scheme: 'exact' as const,
        network,
        maxAmountRequired: amountInSmallestUnit,
        resource: 'https://api.mrdn.finance/v1/samples',
        description: params.description || `Payment for ${params.paymentAmount} USDC`,
        mimeType: 'application/json',
        payTo: contractAddress,
        maxTimeoutSeconds: 60,
        asset: usdcAddress,
        extra: {
          name: 'USDC',
          version: '2',
          platform: '0x0000000000000000000000000000000000000000' as `0x${string}`,
          platformFeeBps: 0,
        },
      };

      console.log('[x402-Nexus] Final payment requirements:', JSON.stringify(paymentRequirements, null, 2));

      // Parse and select requirements using x402 library
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const parsed = [paymentRequirements].map((x: any) =>
        PaymentRequirementsSchema.parse(x)
      );

      const selectedPaymentRequirements = selectPaymentRequirements(
        parsed,
        ChainIdToNetwork[params.sourceChainId],
        'exact'
      );

      console.log('[x402-Nexus] Selected for signing:', selectedPaymentRequirements);

      // Sign EIP-3009 authorization
      setStatus('signing');
      setCurrentStep('Sign the payment authorization in your wallet...');

      if (typeof window === 'undefined' || !(window as unknown as { ethereum?: unknown }).ethereum) {
        throw new Error('Ethereum provider not found');
      }

      const walletClient = createWalletClient({
        account: address as `0x${string}`,
        chain: sourceChain,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        transport: custom((window as any).ethereum),
      });

      // Create payment header (triggers wallet signature)
      const paymentHeader = await createPaymentHeader(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        walletClient as any,
        1, // x402Version
        selectedPaymentRequirements
      );

      console.log('[x402-Nexus] Payment header created');

      // Step 3: Send to API for settlement using the test endpoint
      // POST body must include paymentRequirements (Meridian API requires it)
      setStatus('settling');
      setCurrentStep('Settling payment with Meridian...');

      console.log('[x402-Nexus] Step 3: Sending X-PAYMENT to test endpoint...');
      console.log('[x402-Nexus] Payment header length:', paymentHeader.length);

      let apiResponse;
      try {
        // Use the test endpoint with paymentRequirements in body
        // Meridian's /settle requires POST with { paymentPayload, paymentRequirements }
        apiResponse = await axios.post(
          '/api/x402-test',
          {
            // Pass the payment requirements so our API can include them in POST body
            paymentRequirements: selectedPaymentRequirements,
          },
          {
            headers: {
              'X-PAYMENT': paymentHeader,
              'Content-Type': 'application/json',
            },
          }
        );
        console.log('[x402-Nexus] Test endpoint settle response:', apiResponse.data);
      } catch (testError) {
        console.log('[x402-Nexus] Test endpoint failed:', testError);

        // Fallback to simple settle endpoint
        try {
          apiResponse = await axios.post(
            '/api/x402-settle-simple',
            {
              paymentRequirements: selectedPaymentRequirements,
            },
            {
              headers: {
                'X-PAYMENT': paymentHeader,
                'Content-Type': 'application/json',
              },
            }
          );
          console.log('[x402-Nexus] Simple settle response:', apiResponse.data);
        } catch (simpleError) {
          console.error('[x402-Nexus] All settle attempts failed');
          throw simpleError;
        }
      }

      console.log('[x402-Nexus] API response:', apiResponse.data);

      if (!apiResponse.data.success) {
        setError(apiResponse.data.error || 'Payment failed');
        setStatus('error');
        return {
          success: false,
          error: apiResponse.data.error,
          step: apiResponse.data.step || 'settle',
        };
      }

      const paymentTxHash = apiResponse.data.payment?.transaction;
      console.log('[x402-Nexus] Payment settled! TX:', paymentTxHash);

      // Execute Nexus bridge
      setStatus('bridging');
      setCurrentStep('Executing Nexus cross-chain bridge...');

      if (!sdk) {
        throw new Error('Nexus SDK not available');
      }

      const bridgeParams: NexusBridgeParams = {
        token: params.bridgeToken,
        amount: params.bridgeAmount,
        toChainId: params.toChainId,
      };

      console.log('[x402-Nexus] Executing Nexus bridge:', {
        ...bridgeParams,
        amount: bridgeParams.amount.toString(),
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const bridgeResult = await (sdk.bridge as any)(bridgeParams, {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        onEvent: (event: any) => {
          console.log('[x402-Nexus] Bridge event:', event.name);
          if (event.name === 'STEP_COMPLETE' && event.args?.type === 'INTENT_SUBMITTED') {
            setCurrentStep('Bridge submitted! Waiting for confirmation...');
          }
        },
      });

      console.log('[x402-Nexus] Bridge result:', bridgeResult);

      setStatus('success');
      setCurrentStep('Bridge completed successfully!');

      return {
        success: true,
        paymentTxHash,
        bridgeExplorerUrl: bridgeResult?.explorerUrl,
      };

    } catch (err) {
      console.error('[x402-Nexus] Error:', err);

      // Extract detailed error from axios response
      let errorMessage = 'Operation failed';
      let errorDetails = null;

      if (axios.isAxiosError(err)) {
        const responseData = err.response?.data;
        console.error('[x402-Nexus] API error response:', err.response?.status, responseData);
        errorMessage = responseData?.error || responseData?.details?.errorReason || responseData?.message || err.message;
        errorDetails = responseData?.details;

        // Log the full details for debugging
        if (errorDetails) {
          console.error('[x402-Nexus] Error details:', JSON.stringify(errorDetails, null, 2));
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      if (errorMessage.includes('User rejected') ||
          errorMessage.includes('User denied') ||
          errorMessage.includes('cancelled')) {
        setError('Operation cancelled by user');
      } else {
        setError(errorMessage);
      }

      setStatus('error');
      return {
        success: false,
        error: errorMessage,
        step: status,
      };
    }
  }, [isConnected, address, chainId, switchChainAsync, sdk, status]);

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
    setCurrentStep('Ready');
  }, []);

  return {
    executeX402NexusBridge,
    status,
    error,
    currentStep,
    reset,
    isReady,
  };
}
