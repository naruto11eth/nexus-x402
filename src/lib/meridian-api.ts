/**
 * Meridian API client for x402 payment verification and settlement.
 * API Documentation: https://docs.mrdn.finance/api-reference/introduction
 */

const MERIDIAN_API_URL = 'https://api.mrdn.finance/v1';

export interface PaymentPayload {
  x402Version: number;
  scheme: string;
  network: string;
  payload: {
    signature: string;
    authorization: {
      from: string;
      to: string;
      value: string;
      validAfter: number;
      validBefore: number;
      nonce: string;
    };
  };
}

export interface PaymentRequirements {
  scheme: string;
  network: string;
  amount: string;
  recipient: string;
  asset: string;
  resource: string;
  description?: string;
  mimeType?: string;
}

export interface VerifyRequest {
  paymentPayload: PaymentPayload;
  paymentRequirements: PaymentRequirements;
}

export interface VerifyResponse {
  isValid: boolean;
  invalidReason?: string;
  payer?: string;
  authContext?: {
    organizationId?: string;
    authMethod?: string;
    timestamp?: string;
  };
}

export interface SettleRequest {
  paymentPayload: PaymentPayload;
  paymentRequirements: PaymentRequirements;
}

export interface SettleResponse {
  success: boolean;
  transaction?: {
    hash: string;
    explorerUrl?: string;
  };
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

export interface SupportedResponse {
  networks: string[];
  schemes: string[];
  assets: {
    symbol: string;
    address: string;
    network: string;
    decimals: number;
  }[];
}

/**
 * Verify an x402 payment signature using Meridian API.
 * This validates the EIP-712 signature without executing on-chain.
 */
export async function verifyPayment(
  request: VerifyRequest,
  apiKey?: string
): Promise<VerifyResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = apiKey.startsWith('Bearer ')
      ? apiKey
      : `Bearer ${apiKey}`;
  }

  const response = await fetch(`${MERIDIAN_API_URL}/verify`, {
    method: 'POST',
    headers,
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: { message: `HTTP ${response.status}` },
    }));
    throw new Error(error.error?.message || `Verification failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Settle a verified x402 payment using Meridian API.
 * This executes the transfer on-chain via the facilitator.
 */
export async function settlePayment(
  request: SettleRequest,
  apiKey?: string
): Promise<SettleResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = apiKey.startsWith('Bearer ')
      ? apiKey
      : `Bearer ${apiKey}`;
  }

  const response = await fetch(`${MERIDIAN_API_URL}/settle`, {
    method: 'POST',
    headers,
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({
      error: { message: `HTTP ${response.status}` },
    }));
    throw new Error(error.error?.message || `Settlement failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Get supported networks, schemes, and assets from Meridian API.
 */
export async function getSupportedPayments(apiKey?: string): Promise<SupportedResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = apiKey.startsWith('Bearer ')
      ? apiKey
      : `Bearer ${apiKey}`;
  }

  const response = await fetch(`${MERIDIAN_API_URL}/supported`, {
    method: 'GET',
    headers,
  });

  if (!response.ok) {
    throw new Error(`Failed to get supported payments: ${response.status}`);
  }

  return response.json();
}

// Network to chain ID mapping for x402
export const NETWORK_CHAIN_IDS: Record<string, number> = {
  'base': 8453,
  'base-sepolia': 84532,
  'optimism': 10,
  'optimism-sepolia': 11155420,
  'polygon': 137,
  'polygon-amoy': 80002,
};

// Facilitator contract addresses per network (from Meridian docs)
export const FACILITATOR_ADDRESSES: Record<string, string> = {
  'base': '0x09B86D3B096EC40F3e41D073e8B6C52C1D6F7c9d',
  'base-sepolia': '0x2bBCd48cc00FD5d5a4F6E51C32E88FbB4Af0e5B9',
  // Add more as needed from Meridian documentation
};

// USDC contract addresses per network
export const USDC_ADDRESSES: Record<string, string> = {
  'base': '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  'base-sepolia': '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
  'optimism': '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85',
  'optimism-sepolia': '0x5fd84259d66Cd46123540766Be93DFE6D43130D7',
  // Add more as needed
};
