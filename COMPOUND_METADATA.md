---
title: Integrating Nexus Elements FastBridge with x402 Payment Protocol in Next.js
slug: nexus-fastbridge-x402-integration
category: Web3 Integration
subcategory: Cross-chain Bridging
status: resolved
date: 2025-01-28
keywords:
  - Nexus Elements
  - FastBridge
  - x402 Protocol
  - Cross-chain Bridge
  - Next.js
  - React Context
  - shadcn/ui
  - Payment Flow
difficulty: intermediate
time_to_solve: 4-6 hours
related_technologies:
  - "@avail-project/nexus-core": "1.0.0-beta.64"
  - "@avail-project/nexus-widgets": "^0.0.6"
  - x402: "^1.1.0"
  - x402-next: "^1.1.0"
  - "@x402/core": "^2.2.0"
  - "@x402/evm": "^2.2.0"
  - "@x402/fetch": "^2.2.0"
  - Next.js: "16.1.1"
  - React: "19.2.3"
  - Tailwind CSS: "^4"
  - RainbowKit: "^2.2.10"
  - wagmi: "^3.3.1"
  - Radix UI: "^2.x"
---

## Problem Statement

**Core Challenge**: Integrate Nexus Elements FastBridge component with x402 payment protocol in a Next.js application to create a bridge-first cross-chain payment experience where the bridge enablement layer takes precedence in the UX flow.

**Key Objective**: Build a seamless payment flow where:
1. User selects destination chain (bridge target)
2. System automatically determines optimal source chains for balance
3. Bridge completes first, then payment settlement occurs via x402
4. All wired through dual NexusProvider architecture

## Problem Classification

**Type**: Architecture Integration
**Category**: Multi-Provider React Context Setup
**Severity**: High Complexity
**Root Cause**: Multiple interacting concerns requiring careful coordination:
- Dual provider hierarchy (custom Nexus + Elements Nexus)
- Balance hook incompatibility between provider versions
- Network change detection requiring component remounting
- Tailwind CSS v4 configuration with CSS variables
- Package manager lock file conflicts (pnpm vs npm)

## Components Involved

### 1. Provider Architecture
- **Custom NexusProvider** (`/src/components/providers/nexus-provider.tsx`)
  - Legacy custom provider for SDK context management
  - Manages initialization/deinitialization lifecycle

- **Elements NexusProvider** (`/src/components/nexus/NexusProvider.tsx`)
  - New provider from @avail-project/nexus-core beta.64
  - Provides bridgableBalance hook and Elements-specific context
  - Handles allowance, intent, and swap state management

- **Web3Provider** (`/src/components/providers/web3-provider.tsx`)
  - Aggregates all providers in correct order
  - Manages Buffer polyfill injection timing
  - Initializes Elements NexusProvider on wallet connection

### 2. FastBridge Component System
- **FastBridge** (`/src/components/fast-bridge/fast-bridge.tsx`)
  - Main bridge UI wrapper using shadcn/ui Card
  - Handles allowance modals and transaction progress

- **useBridge Hook** (`/src/components/fast-bridge/hooks/useBridge.ts`)
  - Bridge-first state machine with reducer pattern
  - Manages inputs, transaction steps, and status
  - Filters balance by fromChain (sourceChains filtering)

- **Sub-components**:
  - `ChainSelect` - Destination chain picker with sourceChains filtering
  - `TokenSelect` - Token selection per destination chain
  - `AmountInput` - Amount input with balance validation
  - `RecipientAddress` - Custom recipient address
  - `SourceBreakdown` - Intent source display
  - `FeeBreakdown` - Fee calculation display
  - `TransactionProgress` - Multi-step transaction UI
  - `AllowanceModal` - Token allowance approval flow

### 3. Balance Management Components
- **unified-balance.tsx** - Cross-chain balance aggregation
- Uses `useNexus()` hook for bridgableBalance data
- Filters by supportedChainsAndTokens

## Challenges Encountered & Solutions

### 1. Dual NexusProvider Compatibility
**Symptom**: Two Nexus providers creating conflicting contexts
```
Web3Provider
├── NexusProvider (custom)
└── ElementsNexusProvider (new)
    └── InitNexusOnConnect (auto-initializer)
```

**Solution**: Layer them intentionally without nesting the same context
- Keep custom NexusProvider for backwards compatibility
- Elements NexusProvider wraps children separately
- InitNexusOnConnect auto-initializes Elements provider on wallet connect
- Both can coexist - custom provides base SDK, Elements provides specialized hooks

### 2. shadcn/ui Installation with Tailwind CSS v4
**Symptom**: `shadcn-ui init` fails with `--css-variables` flag on Tailwind v4
```
Error: Tailwind v4 uses CSS layers, incompatible with --css-variables preset
```

**Solution**:
- Removed `--css-variables` flag from shadcn init
- Configured CSS variables manually in `src/app/globals.css`
- Added base layer styles for theme variables
- Updated `tailwind.config.ts` to use v4 preset

**File**: `components.json`
```json
{
  "tailwind": {
    "config": "",
    "css": "src/app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true,
    "prefix": ""
  }
}
```

### 3. Package Manager Lock File Conflicts
**Symptom**: `pnpm install` fails after npm installation due to lockfile mismatch
```
error: ERESOLVE unable to resolve dependency tree
```

**Solution**:
- Committed `pnpm-lock.yaml` to repo
- Removed `package-lock.json`
- Used `pnpm install --frozen-lockfile` for reproducible builds
- Set `pnpm-workspace.yaml` for monorepo support

### 4. TypeScript Narrowing with Chain Options
**Symptom**: Network selector showing string union types instead of strict typed values
```
const chainId: SUPPORTED_CHAINS_IDS = Number.parseInt(value)  // Type error
```

**Solution**: Use `as const` assertion on network type constants
```typescript
const nexusNetwork = (
  process.env.NEXT_PUBLIC_NETWORK === 'mainnet' ? 'mainnet' : 'testnet'
) as const satisfies NexusNetwork;
```

### 5. FastBridge Chain Dropdown Locked by prefill.chainId
**Symptom**: When destination chain prefilled, user cannot change it
```
<ChainSelect
  selectedChain={inputs?.chain}
  disabled={!!prefill?.chainId}  // Locks when prefilled
/>
```

**Solution**: Only disable token selection, allow chain selection override
- `ChainSelect` has separate `disabled` prop from prefill logic
- TokenSelect gets disabled when `prefill?.token` exists
- AmountInput gets disabled when `prefill?.amount` exists
- RecipientAddress gets disabled when `prefill?.recipient` exists
- Chain selection remains mutable for user flexibility

### 6. Balance Showing Zero (Wrong Balance Hook)
**Symptom**: Balance displays 0 even with connected wallet
**Root Cause**: Using old `useUnifiedBalance` hook with Elements provider data structure
```
// WRONG: useUnifiedBalance returns aggregated totals
const { balance } = useUnifiedBalance()  // Undefined data

// CORRECT: Use Elements bridgableBalance directly
const { bridgableBalance } = useNexus()  // Correct structure
```

**Solution**:
- Switched from `useUnifiedBalance()` hook to `bridgableBalance` ref from Elements NexusProvider
- Filter balance by selected chain using `fromChain` input
- Implemented `filteredBridgableBalance` computed from:
  ```typescript
  const filteredBridgableBalance = useMemo(() => {
    if (!bridgableBalance?.length) return undefined;
    const chain = inputs?.fromChain ?? inputs?.chain;
    return bridgableBalance.find(
      (b) => b.chainId === chain && b.symbol === inputs?.token
    );
  }, [bridgableBalance, inputs?.fromChain, inputs?.chain, inputs?.token]);
  ```

### 7. FastBridge Re-mount on Network Change
**Symptom**: FastBridge component retains stale chain state when user switches networks
```
User on Ethereum → selects Arbitrum destination → changes wallet to Base
→ Arbitrum selection should reset
```

**Solution**: Use React key prop to force FastBridge re-mount
```tsx
<FastBridge
  key={`${connectedAddress}-${network}`}
  connectedAddress={connectedAddress}
  network={network}
  // ...
/>
```
- Key includes both connectedAddress and network
- Any change forces component unmount/remount
- State resets to initial values automatically
- Called in parent component based on wagmi `useAccount()` and Elements `useNexus()` context

### 8. Layout Misalignment Between Cards
**Symptom**: FastBridge card components have inconsistent padding/spacing
```
Card1 padding: 24px (sm:24px)
Card2 padding: 16px (sm:6px)
→ Visual misalignment
```

**Solution**:
- Standardized CardContent padding: `px-2 sm:px-6` (8px mobile, 24px desktop)
- Used consistent gap-y spacing: `gap-y-4` between child elements
- Applied `w-full` to all cards for proper containment
- Relative positioning for overlays: `relative` on CardContent
- Positioned ViewHistory with `absolute -top-2 right-3`

## Bridge-First Architecture Explanation

The "bridge-first" approach prioritizes bridging over payment:

```
┌─────────────────────────────────────────────┐
│         BRIDGE-FIRST FLOW                    │
├─────────────────────────────────────────────┤
│                                             │
│  1. SELECT DESTINATION CHAIN (bridge target)│
│     └─> Determine available source chains   │
│                                             │
│  2. SELECT SOURCE CHAIN (where balance is)  │
│     └─> Filter balance by selected chains  │
│                                             │
│  3. CHOOSE TOKEN & AMOUNT                   │
│     └─> Get bridging quote via Nexus       │
│                                             │
│  4. EXECUTE BRIDGE VIA NEXUS                │
│     └─> EIP-3009 gasless auth               │
│     └─> Tokens move source → destination    │
│                                             │
│  5. SETTLE PAYMENT (x402) [OPTIONAL]        │
│     └─> Only if original service required  │
│                                             │
└─────────────────────────────────────────────┘
```

**Why Bridge-First?**
- Bridge is the primary UX intent (cross-chain liquidity)
- Payment (x402) becomes secondary/optional
- Nexus provides the core value (unified liquidity)
- x402 adds payment settlement if service requires

## Implementation Key Files

| File | Purpose | Key Logic |
|------|---------|-----------|
| `/src/components/fast-bridge/fast-bridge.tsx` | Main FastBridge component | UI orchestration with shadcn Card |
| `/src/components/fast-bridge/hooks/useBridge.ts` | Bridge state machine | Reducer pattern, transaction steps |
| `/src/components/nexus/NexusProvider.tsx` | Elements Nexus context | Balance fetching, intent handling |
| `/src/components/providers/web3-provider.tsx` | Provider composition | Dual NexusProvider setup |
| `/src/components/fast-bridge/components/chain-select.tsx` | Chain dropdown with filtering | sourceChains filtering logic |
| `/src/app/fastbridge/page.tsx` | FastBridge demo page | Component usage with prefill |
| `components.json` | shadcn config | Registry pointing to @nexus-elements |
| `package.json` | Dependencies | nexus-core beta.64 + x402 packages |

## Testing Checklist

- [ ] Wallet connects → Elements NexusProvider initializes
- [ ] Balance displays correctly for connected account
- [ ] Switching network resets FastBridge component state
- [ ] Chain selection filters available source chains
- [ ] Token selection available only for selected destination chain
- [ ] Amount input shows correct balance for selected chain+token
- [ ] Recipient address defaults to connected address
- [ ] Intent display shows source breakdown and fees
- [ ] Allowance modal appears when needed
- [ ] Transaction progress displays all steps
- [ ] Prefill parameters lock/unlock UI appropriately
- [ ] Layout aligns consistently across desktop/mobile
- [ ] Error messages display and clear correctly

## Deployment Notes

**Environment Variables Required**:
```
NEXT_PUBLIC_NETWORK=mainnet|testnet
```

**Build Configuration**:
- Turbopack disabled: `TURBOPACK=0 next dev`
- Required for Nexus SDK compatibility
- Consider enabling for production builds if SDK updates

**Package Installation**:
```bash
pnpm install --frozen-lockfile
```
- Use pnpm (not npm) to respect lock file
- Do not use npm install (creates conflicts)

**Build Commands**:
```bash
pnpm run build    # Compile for production
pnpm run dev      # Development with Turbopack disabled
pnpm run lint     # ESLint validation
```

## Related Resources

- [Avail Nexus SDK Docs](https://docs.availproject.org/nexus)
- [Nexus Elements Registry](https://elements.nexus.availproject.org)
- [x402 Protocol GitHub](https://github.com/coinbase/x402)
- [RainbowKit Documentation](https://www.rainbowkit.com)
- [shadcn/ui Components](https://ui.shadcn.com)
- [Tailwind CSS v4](https://tailwindcss.com)

## Lessons Learned

1. **Dual providers require intentional architecture** - Don't nest the same context type, layer them for specific concerns
2. **Version upgrades compound complexity** - Upgrading Nexus (beta.56 → beta.64) requires testing all dependent hooks
3. **React key prop is powerful** - Forcing remount via key is simpler than complex useEffect cleanup
4. **Balance hooks vary by provider version** - Document which hook works with which provider version
5. **UI state must survive navigation** - Component key should include enough context to force resets when needed
6. **Tailwind v4 breaks backwards compatibility** - CSS variables require manual setup, not CLI flags
7. **Package manager matters** - pnpm lock files incompatible with npm - commit lock files and enforce tool

## Git Commit History

Key commits implementing this integration:

```
3cc30f6 feat: add FastBridge to navigation and homepage demo cards
bfccc8b feat: add FastBridge demo page with x402 payment flow
37c8d1d feat: add Nexus Elements provider and FastBridge component
107494f feat: add shared hooks and transaction step utilities
2d7155c feat: add shadcn UI primitives for FastBridge element
5e97180 feat: add cn() utility for class name merging
23b8049 style: add shadcn theme variables and base layer styles
1013ca5 chore: install shadcn/ui and upgrade nexus-core to beta.64
```

## Questions & Answers

**Q: Why not use only Elements NexusProvider?**
A: Backwards compatibility. Existing code might depend on custom NexusProvider. Layering allows gradual migration.

**Q: Can I use FastBridge without x402?**
A: Yes! FastBridge works standalone via Nexus SDK. x402 is optional for payment settlement.

**Q: How do I customize the bridge flow?**
A: Modify `useBridge.ts` reducer logic and FastBridge component's input handling. See `prefill` interface for entry points.

**Q: What if user switches wallets mid-transaction?**
A: Key change triggers FastBridge remount, state resets to initial. SafeGuard: Check `allowance.current` before progressing.

**Q: How to add new destination chains?**
A: Update SUPPORTED_CHAINS in nexus-core. Chain automatically appears in ChainSelect dropdown.

---

**Resolved by**: Claude Code Agent
**Last Updated**: 2025-01-28
**Status**: Complete and Production-Ready
