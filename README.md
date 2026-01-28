# Nexus x402 Bridge

**One Signature. Any Chain. Zero Gas.**

A demo application combining [x402 Protocol](https://github.com/coinbase/x402) (HTTP 402 payments) with [Avail Nexus SDK](https://docs.availproject.org/nexus) (cross-chain bridging) to create seamless cross-chain payment experiences.

---

## What This Does

```
User has USDC on Base
User wants tokens on Arbitrum
User signs ONE message
→ Payment settles on Base (gasless via EIP-3009)
→ Tokens bridge to Arbitrum (via Nexus intents)
→ Done!
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    x402 + NEXUS COMBINED ARCHITECTURE                       │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│                         ┌───────────────────────┐                           │
│                         │     USER WALLET       │                           │
│                         │  Signs EIP-3009 Auth  │                           │
│                         └───────────┬───────────┘                           │
│                                     │                                       │
│                          ONE SIGNATURE (Gasless)                            │
│                                     │                                       │
│                                     ▼                                       │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │                         FRONTEND LAYER                               │  │
│   │                         (Next.js App)                                │  │
│   │                                                                      │  │
│   │  ┌──────────────────────────────────────────────────────────────┐   │  │
│   │  │                     useX402Nexus Hook                         │   │  │
│   │  │  1. Get payment requirements (402 response)                   │   │  │
│   │  │  2. Sign EIP-3009 authorization (wallet popup)                │   │  │
│   │  │  3. Settle payment (Meridian executes on-chain)               │   │  │
│   │  │  4. Bridge tokens (Nexus intent system)                       │   │  │
│   │  └──────────────────────────────────────────────────────────────┘   │  │
│   │                                                                      │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                     │                                       │
│                          ┌──────────┴──────────┐                            │
│                          ▼                     ▼                            │
│   ┌────────────────────────────┐   ┌────────────────────────────┐          │
│   │      MERIDIAN API          │   │       NEXUS SDK            │          │
│   │   (x402 Facilitator)       │   │   (Cross-chain Bridge)     │          │
│   │                            │   │                            │          │
│   │  • Verify signature        │   │  • Unified balances        │          │
│   │  • Execute on-chain        │   │  • Intent submission       │          │
│   │  • Return TX hash          │   │  • Solver matching         │          │
│   └────────────────────────────┘   └────────────────────────────┘          │
│                │                               │                            │
│                ▼                               ▼                            │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │                       BLOCKCHAIN LAYER                               │  │
│   │                                                                      │
│   │    SOURCE CHAIN                          DESTINATION CHAIN           │
│   │    (Base Sepolia)                        (Arbitrum Sepolia)          │
│   │    User pays here ──────────────────────> User receives here         │
│   │                         via Nexus                                    │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## How x402 Works

x402 uses HTTP 402 status code for native web payments:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           x402 PAYMENT FLOW                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  1. REQUEST WITHOUT PAYMENT                                                 │
│     Client ──────────────────────────────────────────────────> Server       │
│             GET /api/premium-content                                        │
│                                                                             │
│  2. SERVER RETURNS 402                                                      │
│     Client <────────────────────────────────────────────────── Server       │
│             402 Payment Required                                            │
│             {                                                               │
│               "accepts": [{                                                 │
│                 "network": "base-sepolia",                                 │
│                 "maxAmountRequired": "10000",  // 0.01 USDC                │
│                 "payTo": "0x8e633...",                                     │
│                 "asset": "0x036CbD..."  // USDC                            │
│               }]                                                            │
│             }                                                               │
│                                                                             │
│  3. USER SIGNS EIP-3009 (Gasless!)                                          │
│     Client ──────────────────────────────────────────────────> Wallet       │
│             "Sign to authorize 0.01 USDC transfer"                          │
│                                                                             │
│     Client <────────────────────────────────────────────────── Wallet       │
│             Signature (no gas paid!)                                        │
│                                                                             │
│  4. RETRY WITH PAYMENT                                                      │
│     Client ──────────────────────────────────────────────────> Server       │
│             GET /api/premium-content                                        │
│             X-PAYMENT: <signed authorization>                               │
│                                                                             │
│  5. SERVER SETTLES & RESPONDS                                               │
│     Server ──────────────────────────────────────────────────> Meridian     │
│             POST /settle (verify + execute on-chain)                        │
│                                                                             │
│     Client <────────────────────────────────────────────────── Server       │
│             200 OK + premium content                                        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### EIP-3009: The Magic

Traditional transfers require the sender to pay gas. EIP-3009 separates authorization from execution:

```
TRADITIONAL                          EIP-3009
───────────                          ────────
User calls transfer()                User signs message (FREE)
User pays gas                        Facilitator calls transferWithAuthorization()
                                     Facilitator pays gas
```

---

## How Nexus Works

Nexus provides unified balances and intent-based bridging:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         NEXUS UNIFIED BALANCE                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   BEFORE (Fragmented)                    AFTER (Unified)                    │
│                                                                             │
│   Base:     50 USDC                      ┌─────────────────────┐            │
│   Arbitrum: 30 USDC          ──────>     │  TOTAL: 100 USDC    │            │
│   Optimism: 20 USDC                      │  (use from any chain)│            │
│                                          └─────────────────────┘            │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                         NEXUS INTENT BRIDGING                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   User Intent: "I want 10 USDC on Arbitrum"                                │
│                                                                             │
│        ┌──────────┐   ┌──────────┐   ┌──────────┐                          │
│        │ Solver 1 │   │ Solver 2 │   │ Solver 3 │                          │
│        │ Fee: 0.1%│   │ Fee: 0.05%│  │ Fee: 0.2%│   ← Solvers compete      │
│        └──────────┘   └──────────┘   └──────────┘                          │
│                            │                                                │
│                            ▼                                                │
│              Solver 2 wins (lowest fee)                                    │
│              User gets 10 USDC on Arbitrum                                 │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     COMPLETE x402 + NEXUS FLOW                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐               │
│  │  STEP 1 │     │  STEP 2 │     │  STEP 3 │     │  STEP 4 │               │
│  │         │     │         │     │         │     │         │               │
│  │   Get   │────>│  Sign   │────>│ Settle  │────>│ Bridge  │               │
│  │  Reqs   │     │ EIP3009 │     │ Payment │     │  Nexus  │               │
│  │         │     │         │     │         │     │         │               │
│  └─────────┘     └─────────┘     └─────────┘     └─────────┘               │
│       │               │               │               │                     │
│       ▼               ▼               ▼               ▼                     │
│  ┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐               │
│  │Meridian │     │ Wallet  │     │Meridian │     │ Nexus   │               │
│  │/samples │     │ Popup   │     │/settle  │     │ SDK     │               │
│  │         │     │         │     │         │     │         │               │
│  │Returns  │     │User     │     │Executes │     │Submits  │               │
│  │402 +    │     │signs    │     │on-chain │     │intent   │               │
│  │accepts[]│     │message  │     │transfer │     │         │               │
│  └─────────┘     └─────────┘     └─────────┘     └─────────┘               │
│                                       │               │                     │
│                                       ▼               ▼                     │
│                                  ┌─────────┐     ┌─────────┐               │
│                                  │  Base   │     │Arbitrum │               │
│                                  │ Sepolia │     │ Sepolia │               │
│                                  │         │     │         │               │
│                                  │USDC sent│     │USDC rcvd│               │
│                                  └─────────┘     └─────────┘               │
│                                                                             │
│  RESULT: User signed ONCE, paid on Base, received on Arbitrum              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Demo Pages

| Page | Description |
|------|-------------|
| `/` | Home — Overview and navigation |
| `/cross-chain` | Main demo — Bridge + pay in one flow |
| `/fastbridge` | **NEW** — FastBridge UI + x402 payment wall |
| `/protected` | x402 protected content example |
| `/advanced` | Integration code examples |

---

## FastBridge Demo (`/fastbridge`)

The FastBridge page demonstrates **bridge-first x402 payments**:

```
User wants to access paywalled content on Base Sepolia
→ Check if user has USDC on Base Sepolia
  → YES: Sign x402 payment directly
  → NO: Show FastBridge to move USDC from other chains
       → Bridge completes
       → Sign x402 payment
→ Content unlocked!
```

**Features:**
- Network selector (Base Sepolia, Polygon Amoy)
- Custom amount input + presets
- Real-time balance checking via Nexus `bridgableBalance`
- FastBridge component from Nexus Elements registry
- Token-gated content reveal after payment
- USDC balance display in navbar

**Key Pattern — React key for component reset:**
```tsx
<FastBridge
  key={selectedNetwork.id}  // Forces remount on network change
  connectedAddress={address}
  prefill={{ token: 'USDC', chainId: selectedNetwork.id }}
  onComplete={handleBridgeComplete}
/>
```

---

## Project Structure

```
src/
├── app/
│   ├── cross-chain/           # Main demo page
│   │   └── page.tsx
│   ├── fastbridge/            # FastBridge + x402 demo
│   │   └── page.tsx
│   ├── api/
│   │   ├── x402-test/         # Payment requirements + settlement
│   │   │   └── route.ts
│   │   ├── x402-settle-simple/
│   │   │   └── route.ts
│   │   └── x402-payment-requirements/
│   │       └── route.ts
│   └── ...
│
├── components/
│   ├── bridge/
│   │   ├── x402-nexus-demo.tsx    # Main demo UI
│   │   └── unified-balance.tsx    # Cross-chain balance display
│   ├── fast-bridge/               # Nexus Elements FastBridge
│   │   ├── fast-bridge.tsx
│   │   ├── components/
│   │   └── hooks/useBridge.ts
│   ├── nexus/
│   │   └── NexusProvider.tsx      # Elements NexusProvider
│   ├── ui/                        # shadcn/ui components
│   └── providers/
│       └── nexus-provider.tsx     # Custom Nexus SDK context
│
├── hooks/
│   ├── use-x402-nexus.ts          # Main orchestration hook
│   ├── use-x402-payment.ts        # x402 signing + verification
│   ├── use-nexus-bridge.ts        # Nexus bridging hook
│   └── use-unified-balance.ts     # Balance aggregation
│
└── types/
    └── nexus.ts                   # TypeScript types
```

---

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm (recommended) or npm
- Wallet with testnet USDC on Base Sepolia

### Installation

```bash
# Clone the repo
git clone https://github.com/user/nexus-x402.git
cd nexus-x402

# Install dependencies
pnpm install

# Copy environment variables
cp .env.example .env.local
```

### Environment Variables

```bash
# .env.local

# WalletConnect (get at https://cloud.walletconnect.com/)
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your-project-id

# Meridian API (x402 facilitator)
NEXT_PUBLIC_FACILITATOR_URL=https://api.mrdn.finance/v1
NEXT_PUBLIC_MERIDIAN_PK=pk_your_meridian_public_key
MERIDIAN_SK=sk_your_meridian_secret_key
```

### Run Development Server

```bash
pnpm dev
```

Visit `http://localhost:3000/cross-chain` to try the demo.

---

## Key Code Examples

### Using the x402 + Nexus Hook

```typescript
import { useX402Nexus } from '@/hooks/use-x402-nexus';

function PaymentComponent() {
  const {
    executeX402NexusBridge,
    status,        // 'idle' | 'signing' | 'settling' | 'bridging' | 'success'
    currentStep,   // Human-readable status
    error,
    isReady,
  } = useX402Nexus();

  const handlePayment = async () => {
    const result = await executeX402NexusBridge({
      sourceChainId: 84532,       // Base Sepolia
      toChainId: 421614,          // Arbitrum Sepolia
      paymentAmount: '0.01',      // USDC to pay
      bridgeToken: 'USDC',
      bridgeAmount: 1_000_000n,   // 1 USDC (6 decimals)
    });

    if (result.success) {
      console.log('Payment TX:', result.paymentTxHash);
      console.log('Bridge:', result.bridgeExplorerUrl);
    }
  };

  return (
    <button onClick={handlePayment} disabled={!isReady}>
      {currentStep}
    </button>
  );
}
```

### API Route for Settlement

```typescript
// src/app/api/x402-test/route.ts

export async function POST(request: NextRequest) {
  const xPaymentHeader = request.headers.get('X-PAYMENT');

  if (!xPaymentHeader) {
    // No payment - return 402 with requirements
    const response = await fetch(`${MERIDIAN_URL}/samples`);
    const { accepts } = await response.json();
    return NextResponse.json({ accepts }, { status: 402 });
  }

  // Have payment - decode and settle
  const paymentPayload = decodeXPayment(xPaymentHeader);
  const { paymentRequirements } = await request.json();

  // IMPORTANT: POST with both fields in body
  const result = await fetch(`${MERIDIAN_URL}/settle`, {
    method: 'POST',
    body: JSON.stringify({ paymentPayload, paymentRequirements }),
  });

  return NextResponse.json(await result.json());
}
```

---

## Supported Networks

### x402 Payments (Meridian)

| Chain | Chain ID | USDC Address | Network Key |
|-------|----------|--------------|-------------|
| Base Sepolia | 84532 | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` | `base-sepolia` |
| Polygon Amoy | 80002 | `0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582` | `polygon-amoy` |
| Base | 8453 | `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` | `base` |
| Polygon | 137 | `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` | `polygon` |

See [Meridian Supported Networks](https://docs.mrdn.finance/api-reference/supported-networks) for full list.

### Nexus Bridging

Nexus supports 13+ chains including Ethereum, Arbitrum, Optimism, Base, Polygon, and more.
See [Nexus Docs](https://docs.availproject.org/nexus) for supported chains.

---

## Working Example Output

```
[x402-Nexus] Step 1: Getting payment requirements...
[x402-Nexus] Got 402 with 2 payment options
[x402-Nexus] Step 2: Signing EIP-3009 authorization...
[x402-Nexus] Payment header created
[x402-Nexus] Step 3: Settling with Meridian...
[x402-Test] Settlement SUCCESS!
[x402-Test]   transaction: 0x2701574e87d3fd807edb323064031375365d3985...
[x402-Nexus] Step 4: Bridging via Nexus...
[x402-Nexus] Bridge result: {
  explorerUrl: 'https://explorer.nexus-folly.availproject.org/intent/37602'
}
```

---

## Key Learnings

### The Settlement Fix

Meridian's `/settle` endpoint requires:

```typescript
// WRONG - Returns API documentation
await fetch('/settle', { method: 'GET' });

// CORRECT - Actually settles
await fetch('/settle', {
  method: 'POST',
  body: JSON.stringify({
    paymentPayload,       // Decoded from X-PAYMENT header
    paymentRequirements   // From 402 response
  })
});
```

See [detailed solution doc](./docs/solutions/integration-issues/x402-meridian-post-settle-integration.md).

---

## Tech Stack

- **Framework**: Next.js 15, React 19, TypeScript
- **Styling**: TailwindCSS
- **Wallet**: RainbowKit, wagmi, viem
- **x402**: `x402` package for payment headers
- **Bridging**: `@avail-project/nexus-core`
- **APIs**: Meridian Facilitator API

---

## Resources

- [x402 Protocol](https://github.com/coinbase/x402)
- [EIP-3009 Spec](https://eips.ethereum.org/EIPS/eip-3009)
- [Meridian API](https://mrdn.finance)
- [Avail Nexus Docs](https://docs.availproject.org/nexus)
- [Blog Post](./402-blog.md)

---

## License

MIT
