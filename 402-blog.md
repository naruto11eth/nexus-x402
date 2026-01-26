# One Signature, Any Chain: Building Cross-Chain Payments with x402 and Nexus

*How we combined HTTP 402 payments with intent-based bridging to create seamless cross-chain UX*

---

## The Problem

Cross-chain payments are painful:

1. **Multiple transactions** - Approve, swap, bridge, wait, claim
2. **Gas on every chain** - Need native tokens everywhere
3. **Fragmented balances** - USDC scattered across 10 chains
4. **Cognitive overload** - Users shouldn't think about "which chain"

What if paying on Base and receiving on Arbitrum was just... one signature?

---

## The Solution: x402 + Nexus

We combined two technologies:

**x402 Protocol** - HTTP 402-based payments using gasless EIP-3009 signatures
**Avail Nexus** - Intent-based cross-chain bridging with unified balances

The result: **Sign once. Pay anywhere. Receive anywhere.**

---

## How x402 Works

### HTTP 402: The Status Code That Waited 26 Years

In 1999, HTTP reserved status code 402 for "Payment Required" - intended for future digital payment systems. For 26 years, it sat unused.

x402 finally realizes that vision:

```
1. Client requests protected resource
2. Server returns 402 with payment requirements
3. Client signs EIP-3009 authorization (gasless!)
4. Client retries with X-PAYMENT header
5. Server settles payment and returns content
```

### EIP-3009: The Magic Behind Gasless Payments

Traditional token transfers require the sender to pay gas. EIP-3009 flips this:

```typescript
// User signs this message (no gas)
{
  from: "0xUserAddress",
  to: "0xFacilitator",
  value: "10000",           // 0.01 USDC
  validAfter: 1706000000,
  validBefore: 1706003600,  // 1 hour window
  nonce: "0x..."            // Prevents replay
}

// Facilitator calls this on-chain (pays gas)
USDC.transferWithAuthorization(from, to, value, validAfter, validBefore, nonce, signature)
```

The user authorizes; the facilitator executes.

---

## How Nexus Works

### Unified Balance: One Balance, Many Chains

Nexus SDK aggregates your tokens across chains:

```typescript
const { data: balances } = useUnifiedBalance();

// Instead of:
// Base: 50 USDC
// Arbitrum: 30 USDC
// Optimism: 20 USDC

// You see:
// Total: 100 USDC (available across all chains)
```

### Intent-Based Bridging

Instead of complex bridge transactions, you express intent:

```typescript
await sdk.bridge({
  token: 'USDC',
  amount: 10_000_000n,  // 10 USDC
  toChainId: 421614     // Arbitrum Sepolia
});
```

Solvers compete to fulfill your intent. Best price wins.

---

## The Combined Flow

Here's what happens when a user clicks "Pay & Bridge":

```
┌─────────────────────────────────────────────────────────────────┐
│                     USER CLICKS "PAY"                           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 1: GET PAYMENT REQUIREMENTS                               │
│                                                                 │
│  Frontend ──> Our API ──> Meridian /samples                     │
│                                                                 │
│  Returns 402 with:                                              │
│  {                                                              │
│    scheme: "exact",                                             │
│    network: "base-sepolia",                                     │
│    payTo: "0x8e633...",                                         │
│    asset: "0x036CbD..." (USDC)                                  │
│  }                                                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 2: USER SIGNS (Wallet popup - ONE signature)              │
│                                                                 │
│  const paymentHeader = await createPaymentHeader(               │
│    walletClient,                                                │
│    1,  // x402 version                                          │
│    paymentRequirements                                          │
│  );                                                             │
│                                                                 │
│  // User sees: "Sign to authorize 0.01 USDC transfer"           │
│  // NO GAS - just a signature                                   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 3: SETTLE WITH MERIDIAN                                   │
│                                                                 │
│  Frontend ──> Our API ──> Meridian POST /settle                 │
│                                                                 │
│  Body: {                                                        │
│    paymentPayload,      // Decoded from X-PAYMENT               │
│    paymentRequirements  // From step 1                          │
│  }                                                              │
│                                                                 │
│  Meridian:                                                      │
│  1. Verifies signature                                          │
│  2. Calls transferWithAuthorization on-chain                    │
│  3. Returns transaction hash                                    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 4: BRIDGE VIA NEXUS                                       │
│                                                                 │
│  await sdk.bridge({                                             │
│    token: 'USDC',                                               │
│    amount: 10_000_000n,                                         │
│    toChainId: 421614  // Arbitrum                               │
│  });                                                            │
│                                                                 │
│  Nexus:                                                         │
│  1. Creates bridge intent                                       │
│  2. Solver fulfills intent                                      │
│  3. Tokens arrive on destination chain                          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        DONE!                                    │
│                                                                 │
│  Payment TX: 0x2701574e87d3fd807edb323064031375...              │
│  Bridge: https://explorer.nexus.../intent/37602                 │
│                                                                 │
│  User signed ONCE. Paid on Base. Received on Arbitrum.          │
└─────────────────────────────────────────────────────────────────┘
```

---

## The Technical Challenge We Solved

### The Problem

Our settlement kept failing. Meridian returned API documentation instead of settling:

```json
{
  "endpoint": "POST /v1/settle",
  "description": "Settles a payment...",
  "requestBody": { ... }
}
```

### The Investigation

1. **First guess**: Wrong headers? No - X-PAYMENT was set correctly
2. **Second guess**: Invalid signature? No - verification passed
3. **The clue**: The response was *documentation* with 200 OK

### The Root Cause

Two mistakes:

**1. Using GET instead of POST**
```typescript
// WRONG - GET returns docs
await fetch('/settle', { method: 'GET' });

// CORRECT - POST does settlement
await fetch('/settle', { method: 'POST', body: ... });
```

**2. Missing required body structure**
```typescript
// WRONG - Header only
headers: { 'X-PAYMENT': paymentHeader }

// CORRECT - Header + body with both fields
headers: { 'X-PAYMENT': paymentHeader },
body: JSON.stringify({
  paymentPayload,       // Decoded from X-PAYMENT
  paymentRequirements   // From 402 response
})
```

### The Fix

```typescript
// Decode the X-PAYMENT header to get paymentPayload
const base64 = xPaymentHeader.replace(/-/g, '+').replace(/_/g, '/');
const decoded = Buffer.from(base64, 'base64').toString('utf-8');
const paymentPayload = JSON.parse(decoded);

// POST with both required fields
const response = await fetch(`${MERIDIAN_URL}/settle`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${MERIDIAN_PK}`,
    'X-PAYMENT': xPaymentHeader,
  },
  body: JSON.stringify({
    paymentPayload,
    paymentRequirements,
  }),
});
```

**Lesson**: When an API returns its documentation instead of an error, you're probably using the wrong HTTP method.

---

## Code Architecture

```
src/
├── app/
│   ├── cross-chain/page.tsx       # Main demo page
│   └── api/
│       ├── x402-test/route.ts     # Get requirements + settle
│       └── x402-settle-simple/    # Fallback settlement
│
├── components/
│   ├── bridge/
│   │   ├── x402-nexus-demo.tsx    # Full flow UI
│   │   └── unified-balance.tsx    # Cross-chain balance
│   └── providers/
│       └── nexus-provider.tsx     # SDK context
│
└── hooks/
    ├── use-x402-nexus.ts          # Main orchestration hook
    ├── use-nexus-bridge.ts        # Nexus bridging
    └── use-unified-balance.ts     # Balance aggregation
```

### Key Hook: useX402Nexus

```typescript
const {
  executeX402NexusBridge,  // Main function
  status,                   // 'idle' | 'signing' | 'settling' | 'bridging' | 'success'
  currentStep,              // "Sign the payment..." | "Settling..." | etc.
  error,                    // Error message if failed
  isReady,                  // Wallet connected & SDK ready
} = useX402Nexus();

// Execute the full flow
const result = await executeX402NexusBridge({
  sourceChainId: 84532,       // Base Sepolia
  toChainId: 421614,          // Arbitrum Sepolia
  paymentAmount: '0.01',      // USDC to pay
  bridgeToken: 'USDC',
  bridgeAmount: 1_000_000n,   // 1 USDC to bridge
});
```

---

## Why This Matters

### For Users

- **One signature** - No more approve → swap → bridge → claim
- **No gas juggling** - Don't need ETH on every chain
- **Unified balance** - See all USDC as one number
- **Chain abstraction** - Pick destination, not route

### For Developers

- **HTTP-native** - Works with any API
- **Simple integration** - Add middleware, done
- **Standards-based** - EIP-3009, HTTP 402
- **Composable** - Mix with any bridge

### For the Ecosystem

- **Micropayments work** - Pay $0.001 without 3% fees
- **AI agents can pay** - No credit cards needed
- **New business models** - Pay-per-API-call finally viable
- **Chain abstraction** - Users stop thinking about chains

---

## Working Example

Here's what success looks like:

```
[x402-Nexus] Step 1: Getting payment requirements...
[x402-Nexus] Got 402 with 2 payment options
[x402-Nexus] Step 2: Signing EIP-3009 authorization...
[x402-Nexus] Payment header created
[x402-Nexus] Step 3: Settling with Meridian...
[x402-Test] Settlement SUCCESS!
[x402-Test]   transaction: 0x2701574e87d3fd807edb323064031375365d3985...
[x402-Nexus] Step 4: Bridging via Nexus...
[x402-Nexus] Bridge event: STEP_COMPLETE
[x402-Nexus] Bridge result: {
  explorerUrl: 'https://explorer.nexus-folly.availproject.org/intent/37602'
}
```

**One signature. Two chains. Zero gas from user.**

---

## Try It Yourself

### Prerequisites
- Node.js 18+
- Wallet with testnet USDC on Base Sepolia

### Quick Start

```bash
git clone https://github.com/user/nexus-x402
cd nexus-x402
pnpm install
cp .env.example .env.local
# Add your WalletConnect project ID
pnpm dev
```

Visit `http://localhost:3000/cross-chain` and try the demo.

### Get Testnet USDC
- Base Sepolia: Use Coinbase faucet or bridge from Sepolia
- Need some ETH for initial setup (then x402 is gasless!)

---

## What's Next

- **Mainnet deployment** - Currently testnet only
- **More chains** - Adding Polygon, Avalanche, BSC
- **Payment streaming** - Continuous micropayments
- **SDK package** - npm package for easy integration

---

## Resources

- [x402 Protocol](https://github.com/coinbase/x402)
- [EIP-3009 Spec](https://eips.ethereum.org/EIPS/eip-3009)
- [Meridian Docs](https://docs.mrdn.finance)
- [Avail Nexus](https://docs.availproject.org/nexus)
- [Our Solution Doc](./docs/solutions/integration-issues/x402-meridian-post-settle-integration.md)

---

## Acknowledgments

- **Coinbase** for the x402 protocol
- **Avail** for the Nexus SDK
- **Meridian** for the facilitator API

---

*Built during a deep debugging session where we learned that GET /settle returns documentation and POST /settle actually works.*
