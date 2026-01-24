import { NextRequest, NextResponse } from 'next/server';

/**
 * Simple x402 Settlement API
 *
 * Uses GET /settle with X-PAYMENT header like protected_manual in meridian-demo.
 * This is the pattern that works in the official demo.
 */

const FACILITATOR_URL = process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1';
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;

export async function POST(request: NextRequest) {
  console.log('[x402-Simple] === POST request received ===');

  // Get the X-PAYMENT header
  const xPaymentHeader = request.headers.get('X-PAYMENT');
  const authHeader = request.headers.get('Authorization');

  console.log('[x402-Simple] X-PAYMENT present:', !!xPaymentHeader);
  console.log('[x402-Simple] X-PAYMENT length:', xPaymentHeader?.length);

  if (!xPaymentHeader) {
    return NextResponse.json(
      { success: false, error: 'Missing X-PAYMENT header' },
      { status: 400 }
    );
  }

  // Decode X-PAYMENT to log what we're sending
  try {
    const base64 = xPaymentHeader.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const decoded = Buffer.from(padded, 'base64').toString('utf-8');
    const payload = JSON.parse(decoded);
    console.log('[x402-Simple] Decoded payload.authorization.to:', payload?.payload?.authorization?.to);
    console.log('[x402-Simple] Decoded payload.network:', payload?.network);
  } catch {
    console.log('[x402-Simple] Could not decode X-PAYMENT for logging');
  }

  // Build headers for Meridian - using GET like protected_manual in meridian-demo
  const headers: Record<string, string> = {
    'X-PAYMENT': xPaymentHeader,
    'Access-Control-Expose-Headers': 'X-PAYMENT-RESPONSE',
  };

  if (authHeader) {
    headers['Authorization'] = authHeader;
  } else if (MERIDIAN_PK) {
    headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
  }

  console.log('[x402-Simple] Auth header set:', !!headers['Authorization']);

  // Read request body if provided (may contain paymentRequirements from client)
  let requestBody: { paymentRequirements?: Record<string, unknown> } = {};
  try {
    requestBody = await request.json();
    console.log('[x402-Simple] Request body received:', Object.keys(requestBody));
  } catch {
    console.log('[x402-Simple] No request body');
  }

  // Decode X-PAYMENT to get paymentPayload for POST body
  let paymentPayload = null;
  try {
    const base64 = xPaymentHeader.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - (base64.length % 4)) % 4, '=');
    const decoded = Buffer.from(padded, 'base64').toString('utf-8');
    paymentPayload = JSON.parse(decoded);
    console.log('[x402-Simple] Decoded paymentPayload for POST');
  } catch {
    console.log('[x402-Simple] Could not decode X-PAYMENT for POST body');
    return NextResponse.json(
      { success: false, error: 'Could not decode X-PAYMENT header' },
      { status: 400 }
    );
  }

  // Use payment requirements from body if provided, otherwise build from payload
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

  console.log('[x402-Simple] Using paymentRequirements:', JSON.stringify(paymentRequirements, null, 2));

  // Build POST body - Meridian requires paymentPayload and paymentRequirements
  const postBody = {
    paymentPayload,
    paymentRequirements,
  };

  // Use POST /settle as the API documentation specifies
  const settleUrl = `${FACILITATOR_URL}/settle`;
  console.log('[x402-Simple] Calling Meridian (POST):', settleUrl);
  console.log('[x402-Simple] POST body:', JSON.stringify(postBody, null, 2));

  let response;
  try {
    response = await fetch(settleUrl, {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(postBody),
    });
    console.log('[x402-Simple] Meridian POST responded with status:', response.status);
  } catch (fetchError) {
    console.error('[x402-Simple] Fetch error:', fetchError);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to reach Meridian API',
        details: fetchError instanceof Error ? fetchError.message : 'Unknown fetch error',
      },
      { status: 502 }
    );
  }

  // Handle response
  let responseText;
  try {
    responseText = await response.text();
    console.log('[x402-Simple] Response text:', responseText.substring(0, 500));
  } catch (textError) {
    console.error('[x402-Simple] Failed to read response:', textError);
    return NextResponse.json(
      { success: false, error: 'Failed to read Meridian response' },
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

    console.error('[x402-Simple] Meridian error:', response.status, errorData);

    return NextResponse.json(
      {
        success: false,
        error: `Meridian returned ${response.status}`,
        details: errorData,
      },
      { status: response.status }
    );
  }

  // Parse success response
  let data;
  try {
    data = JSON.parse(responseText);
    console.log('[x402-Simple] Response data:', data);
  } catch {
    data = { raw: responseText };
    console.log('[x402-Simple] Could not parse as JSON');
  }

  // Check if this is API documentation (not a real settlement)
  // GET /settle without proper X-PAYMENT returns docs
  if (data.endpoint || data.description) {
    console.error('[x402-Simple] Received API docs instead of settlement!');
    console.error('[x402-Simple] This means the X-PAYMENT header was not processed correctly');
    return NextResponse.json({
      success: false,
      error: 'Received API documentation instead of settlement. X-PAYMENT header may be invalid.',
      details: data,
    }, { status: 400 });
  }

  // Check for actual settlement success
  if (!data.success && !data.transaction) {
    console.error('[x402-Simple] Settlement failed:', data);
    return NextResponse.json({
      success: false,
      error: data.errorReason || 'Settlement did not return success or transaction',
      details: data,
    }, { status: 400 });
  }

  const xPaymentResponse = response.headers.get('X-PAYMENT-RESPONSE');
  console.log('[x402-Simple] X-PAYMENT-RESPONSE present:', !!xPaymentResponse);
  console.log('[x402-Simple] Settlement SUCCESS! TX:', data.transaction);

  return NextResponse.json({
    success: true,
    transaction: data.transaction || data.txHash,
    network: data.network,
    ...data,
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
    description: 'Simple x402 settlement endpoint using GET /settle pattern',
    facilitatorUrl: FACILITATOR_URL,
    hasMeridianKey: !!MERIDIAN_PK,
  });
}
