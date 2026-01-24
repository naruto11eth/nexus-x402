import { NextRequest, NextResponse } from 'next/server';

/**
 * x402 Test API - Debug endpoint that follows exact meridian-demo flow
 *
 * This endpoint replicates the protected_manual flow exactly:
 * 1. If no X-PAYMENT header: GET /samples → return 402
 * 2. If X-PAYMENT header: GET /settle → return result
 */

const FACILITATOR_URL = process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1';
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;
const MERIDIAN_SK = process.env.MERIDIAN_SK;

export async function POST(request: NextRequest) {
  console.log('[x402-Test] === POST request ===');

  const xPaymentHeader = request.headers.get('X-PAYMENT');

  if (!xPaymentHeader) {
    // Step 1: No payment header - get requirements from /samples
    console.log('[x402-Test] No X-PAYMENT header, calling /samples...');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (MERIDIAN_PK) {
      headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
    }

    try {
      const response = await fetch(`${FACILITATOR_URL}/samples`, {
        method: 'GET',
        headers,
      });

      console.log('[x402-Test] /samples responded:', response.status);

      if (response.status === 402) {
        const data = await response.json();
        console.log('[x402-Test] Got 402 with accepts:', JSON.stringify(data.accepts, null, 2));

        // Return 402 like meridian-demo does
        return NextResponse.json({
          error: 'Payment Required',
          accepts: data.accepts,
          description: 'x402 payment required to access this resource',
        }, {
          status: 402,
          headers: {
            'WWW-Authenticate': 'x402-payment',
          },
        });
      }

      // Unexpected response
      const text = await response.text();
      console.log('[x402-Test] Unexpected /samples response:', text);

      return NextResponse.json({
        error: 'Unexpected response from /samples',
        status: response.status,
        body: text,
      }, { status: 500 });

    } catch (error) {
      console.error('[x402-Test] Error calling /samples:', error);
      return NextResponse.json({
        error: 'Failed to call /samples',
        details: error instanceof Error ? error.message : 'Unknown error',
      }, { status: 500 });
    }
  }

  // Step 2: Have X-PAYMENT header - call /settle
  console.log('[x402-Test] Have X-PAYMENT header, calling /settle...');
  console.log('[x402-Test] X-PAYMENT length:', xPaymentHeader.length);

  // Decode the X-PAYMENT header to get paymentPayload
  let paymentPayload = null;
  try {
    const base64 = xPaymentHeader.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const decoded = Buffer.from(padded, 'base64').toString('utf-8');
    paymentPayload = JSON.parse(decoded);

    console.log('[x402-Test] Decoded X-PAYMENT (paymentPayload):');
    console.log('[x402-Test]   x402Version:', paymentPayload.x402Version);
    console.log('[x402-Test]   scheme:', paymentPayload.scheme);
    console.log('[x402-Test]   network:', paymentPayload.network);
    console.log('[x402-Test]   payload.authorization.from:', paymentPayload.payload?.authorization?.from);
    console.log('[x402-Test]   payload.authorization.to:', paymentPayload.payload?.authorization?.to);
    console.log('[x402-Test]   payload.authorization.value:', paymentPayload.payload?.authorization?.value);
  } catch (e) {
    console.log('[x402-Test] Could not decode X-PAYMENT:', e);
    return NextResponse.json({
      error: 'Could not decode X-PAYMENT header',
      details: e instanceof Error ? e.message : 'Unknown error',
    }, { status: 400 });
  }

  // Get the payment requirements from request body (passed from client)
  let requestBody: { paymentRequirements?: Record<string, unknown> } = {};
  try {
    requestBody = await request.json();
  } catch {
    // No body - that's okay, we'll build requirements from the payload
  }

  // Build payment requirements - use from body or reconstruct from payload
  const paymentRequirements = requestBody.paymentRequirements || {
    scheme: paymentPayload.scheme || 'exact',
    network: paymentPayload.network,
    maxAmountRequired: paymentPayload.payload?.authorization?.value?.toString() || '0',
    resource: 'https://api.mrdn.finance/v1/samples',
    description: 'x402 Payment',
    mimeType: 'application/json',
    payTo: paymentPayload.payload?.authorization?.to,
    maxTimeoutSeconds: 60,
    asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', // USDC Base Sepolia
    extra: {
      name: 'USDC',
      version: '2',
    },
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-PAYMENT': xPaymentHeader,
    'Access-Control-Expose-Headers': 'X-PAYMENT-RESPONSE',
  };

  // Use the same auth pattern as meridian-demo
  if (MERIDIAN_PK) {
    headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
  }

  // Build POST body as required by Meridian's /settle endpoint
  const postBody = {
    paymentPayload,
    paymentRequirements,
  };

  console.log('[x402-Test] Headers being sent to /settle:');
  console.log('[x402-Test]   Authorization:', headers['Authorization'] ? 'Bearer pk_...' : 'NOT SET');
  console.log('[x402-Test]   X-PAYMENT:', 'SET (' + xPaymentHeader.length + ' chars)');
  console.log('[x402-Test] POST body:', JSON.stringify(postBody, null, 2));

  try {
    // Use POST as the API documentation says: "endpoint": "POST /v1/settle"
    const response = await fetch(`${FACILITATOR_URL}/settle`, {
      method: 'POST',
      headers,
      body: JSON.stringify(postBody),
    });

    console.log('[x402-Test] /settle responded:', response.status);

    const text = await response.text();
    console.log('[x402-Test] /settle response body:', text.substring(0, 500));

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }

    if (!response.ok) {
      console.error('[x402-Test] /settle error:', data);
      return NextResponse.json({
        error: `Settle failed with ${response.status}`,
        details: data,
      }, { status: response.status });
    }

    // Check for API documentation response (means our request wasn't processed)
    if (data.endpoint || data.description?.includes('POST')) {
      console.error('[x402-Test] Got API docs instead of settlement!');
      return NextResponse.json({
        error: 'Received API documentation instead of settlement',
        hint: 'This usually means X-PAYMENT header was not recognized',
        details: data,
      }, { status: 400 });
    }

    const xPaymentResponse = response.headers.get('X-PAYMENT-RESPONSE');

    console.log('[x402-Test] Settlement SUCCESS!');
    console.log('[x402-Test]   transaction:', data.transaction);
    console.log('[x402-Test]   X-PAYMENT-RESPONSE:', xPaymentResponse ? 'SET' : 'NOT SET');

    return NextResponse.json({
      success: true,
      ...data,
    }, {
      headers: {
        ...(xPaymentResponse && {
          'X-PAYMENT-RESPONSE': xPaymentResponse,
        }),
      },
    });

  } catch (error) {
    console.error('[x402-Test] Error calling /settle:', error);
    return NextResponse.json({
      error: 'Failed to call /settle',
      details: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    name: 'x402 Test Endpoint',
    description: 'Debug endpoint that follows exact meridian-demo flow',
    facilitatorUrl: FACILITATOR_URL,
    hasMeridianPK: !!MERIDIAN_PK,
    hasMeridianSK: !!MERIDIAN_SK,
    usage: {
      step1: 'POST without X-PAYMENT header to get 402 with payment requirements',
      step2: 'POST with X-PAYMENT header to settle payment',
    },
  });
}
