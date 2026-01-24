import { NextRequest, NextResponse } from 'next/server';

const FACILITATOR_URL = process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1';
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;

// Payment requirements for this endpoint
const PAYMENT_REQUIREMENTS = {
  scheme: 'exact',
  network: 'base-sepolia',
  maxAmountRequired: '10000', // $0.01 USDC
  resource: 'https://demo.nexus-x402.com/api/protected',
  description: 'Access to protected content - Nexus x402 Demo',
  mimeType: 'application/json',
  payTo: process.env.CONTRACT_ADDRESS || '0xF0d60574850F69Caf0c3591fB3D04035AaB77769',
  maxTimeoutSeconds: 60,
  asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', // USDC Base Sepolia
  extra: {
    name: 'USDC',
    version: '2',
    platform: '0x0000000000000000000000000000000000000000',
    platformFeeBps: 0,
  },
};

export async function GET(request: NextRequest) {
  const xPaymentHeader = request.headers.get('X-PAYMENT');

  // No payment header - return 402 with requirements
  if (!xPaymentHeader) {
    return NextResponse.json(
      {
        x402Version: 1,
        error: 'Payment Required',
        description: 'Access to protected content - Nexus x402 Demo. Pay $0.01 USDC.',
        accepts: [PAYMENT_REQUIREMENTS],
      },
      {
        status: 402,
        headers: {
          'WWW-Authenticate': 'x402-payment',
        },
      }
    );
  }

  // Decode the X-PAYMENT header to get paymentPayload
  let paymentPayload;
  try {
    const base64 = xPaymentHeader.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const decoded = Buffer.from(padded, 'base64').toString('utf-8');
    paymentPayload = JSON.parse(decoded);
    console.log('[Protected API] Decoded payment payload:', paymentPayload.scheme, paymentPayload.network);
  } catch (e) {
    console.error('[Protected API] Failed to decode X-PAYMENT:', e);
    return NextResponse.json(
      {
        x402Version: 1,
        error: 'Invalid X-PAYMENT header',
        accepts: [PAYMENT_REQUIREMENTS],
      },
      { status: 402 }
    );
  }

  // Verify the payment with Meridian
  try {
    console.log('[Protected API] Verifying payment with Meridian...');
    const verifyResponse = await fetch(`${FACILITATOR_URL}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${MERIDIAN_PK}`,
      },
      body: JSON.stringify({
        paymentPayload,
        paymentRequirements: PAYMENT_REQUIREMENTS,
      }),
    });

    const verifyData = await verifyResponse.json();
    console.log('[Protected API] Verify response:', verifyResponse.status, verifyData);

    if (!verifyResponse.ok || !verifyData.isValid) {
      return NextResponse.json(
        {
          x402Version: 1,
          error: verifyData.invalidReason || 'Payment verification failed',
          accepts: [PAYMENT_REQUIREMENTS],
        },
        { status: 402 }
      );
    }

    console.log('[Protected API] Payment verified! Returning protected content.');

    // Payment verified - return protected content
    return NextResponse.json({
      success: true,
      message: 'Welcome to the protected content!',
      payer: verifyData.payer,
      data: {
        secret: 'This is premium content accessible after payment.',
        timestamp: new Date().toISOString(),
        features: [
          'Exclusive market insights',
          'Real-time price alerts',
          'Priority API access',
          'Advanced analytics dashboard',
        ],
      },
    });
  } catch (error) {
    console.error('[Protected API] Error verifying payment:', error);
    return NextResponse.json(
      {
        x402Version: 1,
        error: error instanceof Error ? error.message : 'Payment verification failed',
        accepts: [PAYMENT_REQUIREMENTS],
      },
      { status: 402 }
    );
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Payment',
    },
  });
}
