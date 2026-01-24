import { NextRequest, NextResponse } from 'next/server';

// Base URL without /v1 - we append it ourselves
const FACILITATOR_BASE = (process.env.NEXT_PUBLIC_FACILITATOR_URL || 'https://api.mrdn.finance/v1').replace(/\/v1\/?$/, '');
const MERIDIAN_PK = process.env.NEXT_PUBLIC_MERIDIAN_PK;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const authHeader = request.headers.get('Authorization');

    // Validate required fields
    if (!body.paymentPayload) {
      return NextResponse.json(
        { error: 'Missing paymentPayload in request body' },
        { status: 400 }
      );
    }

    if (!body.paymentRequirements) {
      return NextResponse.json(
        { error: 'Missing paymentRequirements in request body' },
        { status: 400 }
      );
    }

    // Build headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Include Authorization header - use provided or default to our API key
    if (authHeader) {
      headers['Authorization'] = authHeader;
    } else if (MERIDIAN_PK) {
      headers['Authorization'] = `Bearer ${MERIDIAN_PK}`;
    }

    const verifyUrl = `${FACILITATOR_BASE}/v1/verify`;
    console.log('[Verify API] Proxying request to facilitator:', verifyUrl);
    console.log('[Verify API] PaymentPayload:', JSON.stringify(body.paymentPayload, null, 2));
    console.log('[Verify API] PaymentRequirements:', JSON.stringify(body.paymentRequirements, null, 2));

    const response = await fetch(verifyUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        paymentPayload: body.paymentPayload,
        paymentRequirements: body.paymentRequirements,
      }),
    });

    const responseText = await response.text();
    console.log('[Verify API] Facilitator response status:', response.status);
    console.log('[Verify API] Facilitator response:', responseText);

    if (!response.ok) {
      console.error('[Verify API] Facilitator error:', response.status, responseText);

      // Try to parse as JSON for better error info
      let errorData;
      try {
        errorData = JSON.parse(responseText);
      } catch {
        errorData = { error: responseText };
      }

      return NextResponse.json(
        {
          error: `Facilitator API returned ${response.status}`,
          details: errorData,
          isValid: false,
          invalidReason: errorData.invalidReason || errorData.error || responseText,
        },
        { status: response.status }
      );
    }

    // Parse successful response
    let data;
    try {
      data = JSON.parse(responseText);
    } catch {
      data = { isValid: true, raw: responseText };
    }

    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error) {
    console.error('[Verify API] Error proxying verify request:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to proxy verify request',
        isValid: false,
        invalidReason: error instanceof Error ? error.message : 'Server error',
      },
      { status: 500 }
    );
  }
}
