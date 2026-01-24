import { NextRequest, NextResponse } from 'next/server';

/**
 * x402 Payment Requirements API
 *
 * This route calls Meridian's /samples endpoint to get the proper 402 response
 * with payment requirements, exactly like meridian-demo does.
 *
 * Flow:
 * 1. Client calls this route to get payment requirements
 * 2. Client signs those requirements with wallet
 * 3. Client calls /api/x402-settle-simple with the signed X-PAYMENT header
 */

const FACILITATOR_URL = process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1';
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;

export async function GET(request: NextRequest) {
  console.log('[x402-Requirements] === GET request ===');

  const headers: Record<string, string> = {};

  if (MERIDIAN_PK) {
    headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
  }

  // Call Meridian's /samples endpoint to get 402 with payment requirements
  const samplesUrl = `${FACILITATOR_URL}/samples`;
  console.log('[x402-Requirements] Calling:', samplesUrl);

  try {
    const response = await fetch(samplesUrl, {
      method: 'GET',
      headers,
    });

    console.log('[x402-Requirements] Response status:', response.status);

    // Meridian returns 402 with payment requirements
    if (response.status === 402) {
      const data = await response.json();
      console.log('[x402-Requirements] Got 402 with accepts:', data.accepts?.length, 'options');

      return NextResponse.json({
        success: true,
        paymentRequired: true,
        accepts: data.accepts,
        error: data.error,
      }, { status: 200 }); // Return 200 so client can process
    }

    // If not 402, something is different
    const data = await response.json();
    console.log('[x402-Requirements] Unexpected response:', data);

    return NextResponse.json({
      success: false,
      error: `Unexpected status ${response.status}`,
      data,
    }, { status: response.status });

  } catch (error) {
    console.error('[x402-Requirements] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  // POST can be used to customize the amount/requirements
  const body = await request.json().catch(() => ({}));

  console.log('[x402-Requirements] === POST request ===');
  console.log('[x402-Requirements] Body:', body);

  // For now, just proxy to GET
  // In future, could accept custom amount and return modified requirements
  const headers: Record<string, string> = {};

  if (MERIDIAN_PK) {
    headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
  }

  const samplesUrl = `${FACILITATOR_URL}/samples`;

  try {
    const response = await fetch(samplesUrl, {
      method: 'GET',
      headers,
    });

    if (response.status === 402) {
      const data = await response.json();
      console.log('[x402-Requirements] Got 402 with accepts:', data.accepts?.length, 'options');

      // If caller specified an amount, modify the requirements
      if (body.amount && data.accepts) {
        data.accepts = data.accepts.map((req: Record<string, unknown>) => ({
          ...req,
          maxAmountRequired: body.amount,
        }));
      }

      return NextResponse.json({
        success: true,
        paymentRequired: true,
        accepts: data.accepts,
        error: data.error,
      });
    }

    const data = await response.json();
    return NextResponse.json({
      success: false,
      error: `Unexpected status ${response.status}`,
      data,
    }, { status: response.status });

  } catch (error) {
    console.error('[x402-Requirements] Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}
