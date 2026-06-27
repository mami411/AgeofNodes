# FRONTEND — DOMINION

## Goal: "Ugly but works" — demo-ready in 2 hours

---

## Tech Stack
- React 18 + Vite
- wagmi v2 + viem
- RainbowKit (wallet connect)
- Plain CSS or TailwindCSS (whichever scaffolds faster)

---

## Screens

### 1. Main Game Screen (single page)

```
┌─────────────────────────────────────────────────────────┐
│  DOMINION     [Wallet: 0xABCD...] [Balance: 142 RES]   │
├───────────────────────────┬─────────────────────────────┤
│                           │                             │
│        MAP GRID           │      STORY FEED             │
│        (4×4)              │                             │
│                           │  [00:01] "The armies        │
│  [T][T][T][T]             │   clashed at the border..." │
│  [T][T][T][T]             │                             │
│  [T][T][T][T]             │  [00:02] "Harvest flows..."  │
│  [T][T][T][T]             │                             │
│                           │  [00:03] "The Unclaimed     │
│                           │   surge forward..."         │
├───────────────────────────┴─────────────────────────────┤
│              ACTION BAR (selected territory)            │
│  Territory #5 | Owner: YOU | Garrison: 12 | Yield: 10  │
│  [CLAIM] [INVEST ___tokens] [ATTACK from here]          │
└─────────────────────────────────────────────────────────┘
```

### 2. Crisis Modal (overlay)

```
┌────────────────────────────────┐
│   ⚠ CRISIS: Drought           │
│   "Drought has struck your    │
│    territory. Stores depleted."│
│                                │
│   [A] Import Grain (30 tokens) │
│   [B] Raise Taxes (free)       │
│   [C] Attack Neighbor (free)   │
│                                │
│   [Confirm Choice]             │
└────────────────────────────────┘
```

### 3. Attack Target Selector

When player clicks "ATTACK from here":
- Map highlights adjacent territories as attackable
- Player clicks target → enters force amount → confirms

---

## Component Tree

```
App
├── WalletProvider (RainbowKit + wagmi)
├── Header
│   ├── ConnectButton (RainbowKit)
│   └── ResourceBalance (reads ResourceToken.balanceOf)
├── MainLayout
│   ├── MapGrid
│   │   └── TerritoryCell × 16
│   │       - color by owner (address → hue mapping)
│   │       - garrison bar
│   │       - yield rate badge
│   │       - onClick → selectTerritory
│   ├── StoryFeed
│   │   └── StoryEntry × N (polls /api/stories every 5s)
│   └── ActionBar (shown when territory selected)
│       ├── TerritoryInfo
│       ├── ClaimButton
│       ├── InvestForm
│       └── AttackButton
└── CrisisModal (rendered when activeCrisis detected)
```

---

## wagmi / viem Integration Points

### Contract reads (useReadContract)
```typescript
// Territory data
useReadContract({ address: GAME_CONTRACT, abi: GameABI, functionName: 'territories', args: [id] })

// ResourceToken balance
useReadContract({ address: RESOURCE_TOKEN, abi: ResourceTokenABI, functionName: 'balanceOf', args: [userAddress] })
```

### Contract writes (useWriteContract)
```typescript
// claim
writeContract({ address: GAME_CONTRACT, abi: GameABI, functionName: 'claim', args: [territoryId] })

// invest
writeContract({ address: GAME_CONTRACT, abi: GameABI, functionName: 'invest', args: [territoryId, parseUnits(amount, 18)] })

// attack
writeContract({ address: GAME_CONTRACT, abi: GameABI, functionName: 'attack', args: [fromId, toId, force] })

// resolveCrisis
writeContract({ address: GAME_CONTRACT, abi: GameABI, functionName: 'resolveCrisis', args: [territoryId, choice] })
```

### Event watching (useWatchContractEvent)
```typescript
useWatchContractEvent({
  address: GAME_CONTRACT,
  abi: GameABI,
  eventName: 'AttackResolved',
  onLogs: (logs) => refetchTerritories()  // refresh map on any attack
})
```

### Chain config
```typescript
// src/config/chains.ts
export const monadTestnet = defineChain({
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
  rpcUrls: { default: { http: [import.meta.env.VITE_MONAD_RPC_URL] } },
})
```

---

## Map Grid Component

```typescript
// TerritoryCell.tsx
const ownerToColor = (owner: string): string => {
  if (owner === NEUTRAL_ADDRESS) return '#888'
  if (owner === ZERO_ADDRESS) return '#333'
  // hash address to hue
  const hue = parseInt(owner.slice(2, 8), 16) % 360
  return `hsl(${hue}, 70%, 50%)`
}

// Cell shows:
// - background color (owner)
// - top-right badge: yieldRate
// - bottom bar: garrison/maxGarrison (visual only)
// - border: highlighted if selected or attackable
```

---

## Story Feed Component

```typescript
// StoryFeed.tsx
// Polls GET /api/stories?limit=20 every 5 seconds
// Displays newest at top with timestamp
// Auto-scrolls to top on new entry
// Max visible: 8 entries (scroll for more)
```

---

## Action Bar Logic

```typescript
// Show only valid actions based on ownership
if (territory.owner === userAddress) {
  // Show: CLAIM, INVEST, ATTACK
  // CLAIM: disabled if accrued < 1 token
  // INVEST: text input for token amount, min 5
  // ATTACK: click → enter attack mode (select adjacent target)
} else {
  // Show: territory info only (can be attack target if in attack mode)
}
```

---

## Crisis Modal Logic

```typescript
// Check for active crisis on each territory poll
// If activeCrisis[selectedTerritory] = true → show modal
// Modal shows crisis type and 3 options
// On confirm: call resolveCrisis(id, choice)
// Dismiss modal after tx confirmed
```

---

## Polling Strategy (keep it simple)

- Territory state: `useReadContracts` polling every 10s (or on tx confirm)
- Story feed: fetch `/api/stories` every 5s
- Crisis: check `activeCrisis` mapping every 10s

**No WebSockets needed for hackathon.** Polling is fine.

---

## env vars
```env
VITE_MONAD_RPC_URL=https://testnet-rpc.monad.xyz
VITE_GAME_CONTRACT=0x...
VITE_TERRITORY_NFT=0x...
VITE_RESOURCE_TOKEN=0x...
VITE_BACKEND_URL=http://localhost:3001
VITE_NEUTRAL_ADDRESS=0x...
```
