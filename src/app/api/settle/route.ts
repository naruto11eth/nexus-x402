import { NextRequest, NextResponse } from 'next/server';

const FACILITATOR_URL = process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1';
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Get the X-PAYMENT header from the request
    const xPaymentHeader = request.headers.get('X-PAYMENT');
    const authHeader = request.headers.get('Authorization');

    if (!xPaymentHeader) {
      return NextResponse.json(
        { error: 'Missing X-PAYMENT header' },
        { status: 400 }
      );
    }

    // Forward the request to the facilitator API
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-PAYMENT': xPaymentHeader,
    };

    // Include Authorization header - use provided or default to our API key
    if (authHeader) {
      headers['Authorization'] = authHeader;
    } else if (MERIDIAN_PK) {
      headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
    }

    console.log('[Settle API] Proxying request to facilitator:', `${FACILITATOR_URL}/settle`);
    console.log('[Settle API] Full body received:', JSON.stringify(body, null, 2));
    console.log('[Settle API] Body keys:', Object.keys(body));

    // Decode X-PAYMENT header to get paymentPayload
    let paymentPayload;
    try {
      const decoded = Buffer.from(xPaymentHeader, 'base64').toString('utf-8');
      paymentPayload = JSON.parse(decoded);
      console.log('[Settle API] Decoded paymentPayload');
    } catch (decodeErr) {
      console.error('[Settle API] Failed to decode X-PAYMENT:', decodeErr);
      return NextResponse.json(
        { error: 'Invalid X-PAYMENT header' },
        { status: 400 }
      );
    }

    // Meridian expects BOTH paymentPayload AND paymentRequirements
    const paymentRequirements = body.paymentRequirements || body;
    const settleBody = {
      paymentPayload,
      paymentRequirements,
    };
    console.log('[Settle API] Sending to Meridian:', JSON.stringify(settleBody, null, 2));

    const response = await fetch(`${FACILITATOR_URL}/settle`, {
      method: 'POST',
      headers,
      body: JSON.stringify(settleBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[Settle API] Facilitator error:', response.status, errorText);
      return NextResponse.json(
        { error: `Facilitator API returned ${response.status}: ${errorText}` },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Get the X-PAYMENT-RESPONSE header if present
    const xPaymentResponse = response.headers.get('X-PAYMENT-RESPONSE');

    const responseHeaders: Record<string, string> = {
      'Cache-Control': 'no-store, max-age=0',
    };

    if (xPaymentResponse) {
      responseHeaders['X-PAYMENT-RESPONSE'] = xPaymentResponse;
      responseHeaders['Access-Control-Expose-Headers'] = 'X-PAYMENT-RESPONSE';
    }

    return NextResponse.json(data, {
      headers: responseHeaders,
    });
  } catch (error) {
    console.error('[Settle API] Error proxying settle request:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to proxy settle request' },
      { status: 500 }
    );
  }
}
