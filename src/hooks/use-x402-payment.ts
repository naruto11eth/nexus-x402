'use client';

import { useState, useCallback } from 'react';
import { useAccount, useChainId, useWalletClient, useSwitchChain } from 'wagmi';
import { createWalletClient, custom, getAddress, toHex } from 'viem';
import { base, optimism, baseSepolia, optimismSepolia } from 'viem/chains';
import { createPaymentHeader, selectPaymentRequirements } from 'x402/client';
import { ChainIdToNetwork, PaymentRequirementsSchema } from 'x402/types';
import axios from 'axios';

// Networks that need bypass (not in x402 npm schema but supported by Meridian)
const BYPASS_NETWORKS = ['optimism-sepolia'];

// EIP-712 types for TransferWithAuthorization (EIP-3009)
const AUTHORIZATION_TYPES = {
  TransferWithAuthorization: [
    { name: 'from', type: 'address' },
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'validAfter', type: 'uint256' },
    { name: 'validBefore', type: 'uint256' },
    { name: 'nonce', type: 'bytes32' },
  ],
} as const;

// USDC addresses per network
const USDC_ADDRESSES: Record<string, string> = {
  // Testnets
  'base-sepolia': '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  'optimism-sepolia': '0x5fd84259d66Cd46123540766Be93DFE6D43130D7',
  // Mainnets
  'base': '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  'optimism': '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',
};

// Recipient addresses per network (where payments go)
// For demo, using the same address - replace with your merchant address for production
const CONTRACT_ADDRESSES: Record<string, string> = {
  // Testnets
  'base-sepolia': '0xF0d60574850F69Caf0c3591fB3D04035AaB77769',
  'optimism-sepolia': '0xF0d60574850F69Caf0c3591fB3D04035AaB77769',
  // Mainnets - using same address for demo, update for production
  'base': '0xF0d60574850F69Caf0c3591fB3D04035AaB77769',
  'optimism': '0xF0d60574850F69Caf0c3591fB3D04035AaB77769',
};

// Chain IDs to network names
const CHAIN_ID_TO_NETWORK: Record<number, string> = {
  84532: 'base-sepolia',
  11155420: 'optimism-sepolia',
  8453: 'base',
  10: 'optimism',
};

// Network name to chain config mapping
const NETWORK_TO_CHAIN: Record<string, typeof base | typeof optimism | typeof baseSepolia | typeof optimismSepolia> = {
  // Testnets
  'base-sepolia': baseSepolia,
  'optimism-sepolia': optimismSepolia,
  // Mainnets
  'base': base,
  'optimism': optimism,
};

// Network name to chain ID mapping
const NETWORK_TO_CHAIN_ID: Record<string, number> = {
  'base-sepolia': 84532,
  'optimism-sepolia': 11155420,
  'base': 8453,
  'optimism': 10,
};

/**
 * Create a random nonce for EIP-3009
 */
function createNonce(): `0x${string}` {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return toHex(array);
}

/**
 * Custom payment header creation that bypasses x402's network validation.
 * Used for networks supported by Meridian but not yet in x402 npm package.
 */
async function createBypassPaymentHeader(
  client: ReturnType<typeof createWalletClient>,
  paymentRequirements: {
    network: string;
    asset: string;
    payTo: string;
    maxAmountRequired: string;
    maxTimeoutSeconds: number;
    extra?: { name?: string; version?: string };
  }
): Promise<string> {
  const from = client.account?.address;
  if (!from) throw new Error('No account address');

  const chainId = NETWORK_TO_CHAIN_ID[paymentRequirements.network];
  if (!chainId) throw new Error(`Unknown network: ${paymentRequirements.network}`);

  // Create nonce and validity window
  const nonce = createNonce();
  const validAfter = BigInt(Math.floor(Date.now() / 1000) - 600).toString(); // 10 min ago
  const validBefore = BigInt(
    Math.floor(Date.now() / 1000 + paymentRequirements.maxTimeoutSeconds)
  ).toString();

  // EIP-712 typed data for TransferWithAuthorization
  const domain = {
    name: paymentRequirements.extra?.name || 'USDC',
    version: paymentRequirements.extra?.version || '2',
    chainId: BigInt(chainId),
    verifyingContract: getAddress(paymentRequirements.asset) as `0x${string}`,
  };

  const message = {
    from: getAddress(from) as `0x${string}`,
    to: getAddress(paymentRequirements.payTo) as `0x${string}`,
    value: BigInt(paymentRequirements.maxAmountRequired),
    validAfter: BigInt(validAfter),
    validBefore: BigInt(validBefore),
    nonce: nonce as `0x${string}`,
  };

  // Sign the typed data
  const signature = await client.signTypedData({
    account: from as `0x${string}`,
    domain,
    types: AUTHORIZATION_TYPES,
    primaryType: 'TransferWithAuthorization',
    message,
  });

  // Build the payment payload (same structure as x402)
  const payment = {
    x402Version: 1,
    scheme: 'exact',
    network: paymentRequirements.network,
    payload: {
      signature,
      authorization: {
        from: getAddress(from),
        to: getAddress(paymentRequirements.payTo),
        value: paymentRequirements.maxAmountRequired,
        validAfter,
        validBefore,
        nonce,
      },
    },
  };

  // Base64 encode (matching x402's safeBase64Encode)
  return btoa(JSON.stringify(payment));
}

export type PaymentStatus = 'idle' | 'signing' | 'verifying' | 'settling' | 'success' | 'error';

export interface PaymentParams {
  amount: string; // Amount in USDC (human readable, e.g., "0.01")
  network?: string; // e.g., 'base-sepolia', defaults to current chain
  resource?: string; // URL or resource identifier
  description?: string;
  recipient?: string; // Recipient address
}

export interface PaymentResult {
  success: boolean;
  transaction?: string;
  error?: string;
  paymentHeader?: string;
}

interface UseX402PaymentReturn {
  signAndVerifyPayment: (params: PaymentParams) => Promise<PaymentResult>;
  signAndSettlePayment: (params: PaymentParams) => Promise<PaymentResult>;
  createPaymentHeaderOnly: (params: PaymentParams) => Promise<string | null>;
  status: PaymentStatus;
  error: string | null;
  isConnected: boolean;
  address: string | undefined;
  reset: () => void;
}

/**
 * Hook for x402 payment signing, verification, and settlement.
 * Uses EIP-3009 TransferWithAuthorization for gasless payments.
 */
export function useX402Payment(): UseX402PaymentReturn {
  const { address, isConnected } = useAccount();
  const walletClientResult = useWalletClient();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const [status, setStatus] = useState<PaymentStatus>('idle');
  const [error, setError] = useState<string | null>(null);

  const buildPaymentRequirements = useCallback((params: PaymentParams) => {
    const network = params.network || CHAIN_ID_TO_NETWORK[chainId] || 'base-sepolia';
    const usdcAddress = USDC_ADDRESSES[network];
    const isMainnet = network === 'base' || network === 'optimism';

    // For mainnet demo: use recipient param, or connected wallet (pay to self)
    // For testnet: use CONTRACT_ADDRESSES
    const defaultRecipient = isMainnet
      ? (params.recipient || address || CONTRACT_ADDRESSES['base-sepolia'])
      : (CONTRACT_ADDRESSES[network] || CONTRACT_ADDRESSES['base-sepolia']);

    const payTo = params.recipient || defaultRecipient;
    const amountInSmallestUnit = (parseFloat(params.amount) * 10 ** 6).toString();

    return {
      amount: amountInSmallestUnit,
      recipient: payTo,
      network,
      scheme: 'exact',
      maxAmountRequired: amountInSmallestUnit,
      resource: params.resource || 'https://demo.nexus-x402.com/access',
      description: params.description || `Payment for ${params.amount} USDC`,
      mimeType: 'application/json',
      payTo,
      maxTimeoutSeconds: 60,
      asset: usdcAddress,
      extra: {
        name: 'USDC',
        version: '2',
        platform: '0x0000000000000000000000000000000000000000',
        platformFeeBps: 0,
      },
    };
  }, [chainId, address]);

  const createPaymentHeaderOnly = useCallback(async (
    params: PaymentParams
  ): Promise<string | null> => {
    if (!isConnected || !address) {
      setError('Wallet not connected');
      return null;
    }

    setStatus('signing');
    setError(null);

    try {
      // Determine target network - default to base-sepolia if not specified
      const targetNetwork = params.network || 'base-sepolia';
      const targetChainId = NETWORK_TO_CHAIN_ID[targetNetwork];
      const targetChain = NETWORK_TO_CHAIN[targetNetwork];

      console.log('[x402] Target network:', targetNetwork, 'Chain ID:', targetChainId, 'Current chain:', chainId);

      // Switch chain if needed
      let activeChainId = chainId;
      if (targetChainId && chainId !== targetChainId) {
        console.log('[x402] Switching chain from', chainId, 'to', targetChainId);
        try {
          await switchChainAsync({ chainId: targetChainId });
          activeChainId = targetChainId;
          console.log('[x402] Chain switched successfully');
        } catch (switchErr) {
          console.error('[x402] Chain switch failed:', switchErr);
          throw new Error(`Please switch to ${targetNetwork} network to continue`);
        }
      }

      const paymentRequirements = buildPaymentRequirements({ ...params, network: targetNetwork });

      console.log('[x402] Payment requirements:', paymentRequirements);

      // Create wallet client for signing
      if (typeof window === 'undefined' || !(window as unknown as { ethereum?: unknown }).ethereum) {
        throw new Error('Ethereum provider not found');
      }

      // Use the proper chain configuration
      const chainConfig = targetChain || {
        id: activeChainId,
        name: targetNetwork,
        nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
        rpcUrls: { default: { http: [] } },
      };

      const client = createWalletClient({
        account: address as `0x${string}`,
        chain: chainConfig,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        transport: custom((window as any).ethereum),
      });

      let paymentHeader: string;

      // Check if we need to bypass x402's schema validation
      if (BYPASS_NETWORKS.includes(targetNetwork)) {
        console.log('[x402] Using bypass for unsupported network:', targetNetwork);

        // Use custom signing that bypasses x402's PaymentRequirementsSchema validation
        paymentHeader = await createBypassPaymentHeader(client, {
          network: targetNetwork,
          asset: paymentRequirements.asset,
          payTo: paymentRequirements.payTo,
          maxAmountRequired: paymentRequirements.maxAmountRequired,
          maxTimeoutSeconds: paymentRequirements.maxTimeoutSeconds,
          extra: paymentRequirements.extra,
        });
      } else {
        // Parse and select requirements using x402 library
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const parsed = [paymentRequirements].map((x: any) => PaymentRequirementsSchema.parse(x));
        const selectedRequirements = selectPaymentRequirements(
          parsed,
          ChainIdToNetwork[activeChainId],
          'exact'
        );

        console.log('[x402] Selected requirements:', selectedRequirements);

        // Create payment header using x402 library
        paymentHeader = await createPaymentHeader(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          client as any,
          1, // x402Version
          selectedRequirements
        );
      }

      console.log('[x402] Payment header created:', paymentHeader);
      setStatus('idle');
      return paymentHeader;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Payment header creation failed';
      console.error('[x402] Error creating payment header:', err);

      if (errorMessage.includes('User rejected') ||
          errorMessage.includes('User denied') ||
          errorMessage.includes('cancelled')) {
        setError('Payment cancelled by user');
      } else {
        setError(errorMessage);
      }

      setStatus('error');
      return null;
    }
  }, [isConnected, address, chainId, switchChainAsync, buildPaymentRequirements]);

  const signAndVerifyPayment = useCallback(async (
    params: PaymentParams
  ): Promise<PaymentResult> => {
    const paymentHeader = await createPaymentHeaderOnly(params);
    if (!paymentHeader) {
      return { success: false, error: error || 'Failed to create payment header' };
    }

    setStatus('verifying');

    try {
      const paymentRequirements = buildPaymentRequirements(params);

      // Decode the base64 payment header to get paymentPayload
      // The payment header is base64-encoded JSON
      let paymentPayload: unknown;
      try {
        const decoded = atob(paymentHeader);
        paymentPayload = JSON.parse(decoded);
        console.log('[x402] Decoded payment payload:', paymentPayload);
      } catch (decodeErr) {
        console.error('[x402] Failed to decode payment header:', decodeErr);
        throw new Error('Failed to decode payment header');
      }

      // Verify via our API proxy to avoid CORS issues
      // The verify endpoint expects { paymentPayload, paymentRequirements } in the body
      console.log('[x402] Sending verify request to: /api/verify');
      console.log('[x402] Payment requirements:', paymentRequirements);

      const response = await axios.post(
        '/api/verify',
        {
          paymentPayload,
          paymentRequirements,
        },
        {
          headers: {
            'Authorization': `Bearer ${process.env.NEXT_PUBLIC_MERIDIAN_PK}`,
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('[x402] Verify response:', response.data);

      if (!response.data.isValid) {
        setError(response.data.invalidReason || 'Verification failed');
        setStatus('error');
        return {
          success: false,
          error: response.data.invalidReason,
          paymentHeader,
        };
      }

      setStatus('success');
      return {
        success: true,
        paymentHeader,
      };
    } catch (err) {
      // Extract more detailed error info from axios errors
      let errorMessage = 'Verification failed';
      if (axios.isAxiosError(err)) {
        const responseData = err.response?.data;
        console.error('[x402] Verification error response:', err.response?.status, responseData);
        errorMessage = responseData?.invalidReason || responseData?.error || responseData?.message || err.message;
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }
      console.error('[x402] Verification error:', errorMessage);
      setError(errorMessage);
      setStatus('error');
      return { success: false, error: errorMessage, paymentHeader };
    }
  }, [createPaymentHeaderOnly, buildPaymentRequirements, error]);

  const signAndSettlePayment = useCallback(async (
    params: PaymentParams
  ): Promise<PaymentResult> => {
    const paymentHeader = await createPaymentHeaderOnly(params);
    if (!paymentHeader) {
      return { success: false, error: error || 'Failed to create payment header' };
    }

    setStatus('settling');

    try {
      const paymentRequirements = buildPaymentRequirements(params);

      // Settle via our API proxy to avoid CORS issues
      const response = await axios.post(
        '/api/settle',
        { paymentRequirements },
        {
          headers: {
            'Authorization': `Bearer ${process.env.NEXT_PUBLIC_MERIDIAN_PK}`,
            'X-PAYMENT': paymentHeader,
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('[x402] Settle response:', response.data);

      if (!response.data.success) {
        setError(response.data.errorReason || 'Settlement failed');
        setStatus('error');
        return {
          success: false,
          error: response.data.errorReason,
          paymentHeader,
        };
      }

      setStatus('success');
      return {
        success: true,
        transaction: response.data.transaction,
        paymentHeader,
      };
    } catch (err) {
      // Extract more detailed error info from axios errors
      let errorMessage = 'Settlement failed';
      if (axios.isAxiosError(err)) {
        const responseData = err.response?.data;
        console.error('[x402] Settlement error response:', err.response?.status, responseData);
        errorMessage = responseData?.errorReason || responseData?.error || responseData?.message || err.message;
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }
      console.error('[x402] Settlement error:', errorMessage);
      setError(errorMessage);
      setStatus('error');
      return { success: false, error: errorMessage, paymentHeader };
    }
  }, [createPaymentHeaderOnly, buildPaymentRequirements, error]);

  const reset = useCallback(() => {
    setStatus('idle');
    setError(null);
  }, []);

  return {
    signAndVerifyPayment,
    signAndSettlePayment,
    createPaymentHeaderOnly,
    status,
    error,
    isConnected,
    address,
    reset,
  };
}
