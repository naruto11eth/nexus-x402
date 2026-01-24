import { NextRequest, NextResponse } from 'next/server';

/**
 * x402 + Nexus Bridge API
 *
 * ARCHITECTURE: This route proxies to Meridian's settle endpoint.
 * It follows the EXACT same pattern as the working meridian-demo.
 *
 * The key insight: Just forward the body directly to Meridian.
 * Meridian expects the X-PAYMENT header + body as-is.
 */

const FACILITATOR_URL = process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1';
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;

const SUPPORTED_CHAINS: Record<number, string> = {
  84532: 'base-sepolia',
  11155420: 'optimism-sepolia',
  8453: 'base',
  10: 'optimism',
};

export async function POST(request: NextRequest) {
  console.log('[x402-Nexus] === POST request received ===');

  // Step 1: Parse body
  let body;
  try {
    body = await request.json();
    console.log('[x402-Nexus] Body parsed successfully, keys:', Object.keys(body));
  } catch (parseError) {
    console.error('[x402-Nexus] Failed to parse body:', parseError);
    return NextResponse.json(
      { success: false, error: 'Invalid JSON body', step: 'parse' },
      { status: 400 }
    );
  }

  // Step 2: Get headers
  const xPaymentHeader = request.headers.get('X-PAYMENT');
  const authHeader = request.headers.get('Authorization');
  console.log('[x402-Nexus] X-PAYMENT present:', !!xPaymentHeader);
  console.log('[x402-Nexus] X-PAYMENT length:', xPaymentHeader?.length);

  if (!xPaymentHeader) {
    return NextResponse.json(
      { success: false, error: 'Missing X-PAYMENT header', step: 'validation' },
      { status: 400 }
    );
  }

  // Extract bridgeParams for later (after settle)
  const { bridgeParams, ...settleBody } = body;
  console.log('[x402-Nexus] bridgeParams:', bridgeParams);
  console.log('[x402-Nexus] settleBody keys:', Object.keys(settleBody));

  // Log key payment requirements fields for debugging
  if (settleBody.paymentRequirements) {
    console.log('[x402-Nexus] paymentRequirements.payTo:', settleBody.paymentRequirements.payTo);
    console.log('[x402-Nexus] paymentRequirements.network:', settleBody.paymentRequirements.network);
  }
  if (settleBody.originalPaymentRequirements) {
    console.log('[x402-Nexus] originalPaymentRequirements.recipient:', settleBody.originalPaymentRequirements.recipient);
    console.log('[x402-Nexus] originalPaymentRequirements.payTo:', settleBody.originalPaymentRequirements.payTo);
  }

  // Step 3: Build headers for Meridian
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-PAYMENT': xPaymentHeader,
  };

  if (authHeader) {
    headers['Authorization'] = authHeader;
  } else if (MERIDIAN_PK) {
    headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
  }
  console.log('[x402-Nexus] Auth header set:', !!headers['Authorization']);

  // Step 4: Call Meridian - JUST FORWARD THE BODY AS-IS
  // This matches the working meridian-demo pattern exactly
  const settleUrl = `${FACILITATOR_URL}/settle`;
  console.log('[x402-Nexus] Calling Meridian:', settleUrl);
  console.log('[x402-Nexus] Forwarding body:', JSON.stringify(settleBody, null, 2));

  let response;
  try {
    response = await fetch(settleUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(settleBody),
    });
    console.log('[x402-Nexus] Meridian responded with status:', response.status);
  } catch (fetchError) {
    console.error('[x402-Nexus] Fetch error:', fetchError);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to reach Meridian API',
        step: 'fetch',
        details: fetchError instanceof Error ? fetchError.message : 'Unknown fetch error',
      },
      { status: 502 }
    );
  }

  // Step 5: Handle response
  let responseText;
  try {
    responseText = await response.text();
    console.log('[x402-Nexus] Response text length:', responseText.length);
    console.log('[x402-Nexus] Response text preview:', responseText.substring(0, 500));
  } catch (textError) {
    console.error('[x402-Nexus] Failed to read response:', textError);
    return NextResponse.json(
      { success: false, error: 'Failed to read Meridian response', step: 'read' },
      { status: 500 }
    );
  }

  if (!response.ok) {
    let errorData;
    try {
      errorData = JSON.parse(responseText);
    } catch {
      errorData = { raw: responseText };
    }

    return NextResponse.json(
      {
        success: false,
        error: `Meridian returned ${response.status}`,
        step: 'settle',
        details: errorData,
      },
      { status: response.status }
    );
  }

  // Step 7: Parse success response
  let data;
  try {
    data = JSON.parse(responseText);
    console.log('[x402-Nexus] Parsed response:', data);
  } catch {
    data = { raw: responseText };
    console.log('[x402-Nexus] Could not parse as JSON, using raw');
  }

  const xPaymentResponse = response.headers.get('X-PAYMENT-RESPONSE');
  console.log('[x402-Nexus] X-PAYMENT-RESPONSE present:', !!xPaymentResponse);

  console.log('[x402-Nexus] === Success ===');

  return NextResponse.json({
    success: true,
    step: 'complete',
    payment: {
      verified: true,
      settled: true,
      ...data,
    },
    bridge: {
      token: bridgeParams.token,
      amount: bridgeParams.amount,
      toChainId: bridgeParams.toChainId,
      chainName: SUPPORTED_CHAINS[bridgeParams.toChainId] || 'unknown',
      paymentComplete: true,
    },
    message: 'x402 payment settled. Proceed with Nexus bridge.',
  }, {
    headers: {
      'Cache-Control': 'no-store, max-age=0',
      ...(xPaymentResponse && {
        'X-PAYMENT-RESPONSE': xPaymentResponse,
        'Access-Control-Expose-Headers': 'X-PAYMENT-RESPONSE',
      }),
    },
  });
}

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    facilitatorUrl: FACILITATOR_URL,
    hasMeridianKey: !!MERIDIAN_PK,
    supportedChains: SUPPORTED_CHAINS,
  });
}
