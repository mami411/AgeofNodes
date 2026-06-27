# ARCHITECTURE — DOMINION

## IMMUTABLE ARCHITECTURE RULE
Value layer = deterministic + on-chain. Narrative layer = AI, off-chain. This boundary is never crossed.

---

## System Diagram (ASCII)

```
┌─────────────────────────────────────────────────────────────┐
│                        PLAYER (Browser)                      │
│   Wallet (RainbowKit) → wagmi/viem → Contract calls         │
└────────────────────┬────────────────────────────────────────┘
                     │ tx: claim / invest / attack
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   MONAD TESTNET (EVM)                        │
│                                                             │
│  ┌─────────────────┐   ┌──────────────┐  ┌──────────────┐  │
│  │  TerritoryNFT   │   │ResourceToken │  │     Game     │  │
│  │  (ERC721)       │◄──│  (ERC20)     │◄─│  (controller)│  │
│  │                 │   │  mint/burn   │  │              │  │
│  │  - owner        │   │  only Game   │  │  claim()     │  │
│  │  - yieldRate    │   │  can call    │  │  invest()    │  │
│  │  - garrison     │   └──────────────┘  │  attack()    │  │
│  │  - region       │                     │  tick()      │  │
│  └─────────────────┘                     └──────┬───────┘  │
│                                                 │ events    │
└─────────────────────────────────────────────────┼───────────┘
                     ▲                            │
                     │ tick() every N seconds     │ TerritoryConquered
                     │ neutral attack()           │ ResourceClaimed
                     │                            │ CrisisTriggered
┌────────────────────┴────────────────────────────▼───────────┐
│                     BACKEND (Node.js + TS)                   │
│                                                             │
│  ┌─────────────────────┐    ┌──────────────────────────┐   │
│  │   Keeper Loop        │    │   Neutral Faction         │   │
│  │   (keeper.ts)        │    │   (neutral.ts)            │   │
│  │   - calls tick()     │    │   - picks target          │   │
│  │   - every 30s        │    │   - calls attack()        │   │
│  └─────────────────────┘    └──────────────────────────┘   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │              AI Narration (narration.ts)              │   │
│  │  INPUT: event data + territory state (from chain)     │   │
│  │  OUTPUT: short story string (off-chain only)          │   │
│  │  → Anthropic Messages API                             │   │
│  │  → Result stored in-memory / JSON (hackathon)         │   │
│  │  NEVER writes to chain                                │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                     │ story via WebSocket / polling
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   FRONTEND (React + Vite)                    │
│  - Map grid (territory = cell, ownership = color)           │
│  - Story feed panel (AI narration strings)                  │
│  - Crisis modal (player picks option → tx → deterministic)  │
└─────────────────────────────────────────────────────────────┘
```

---

## On-chain ↔ Off-chain Boundary

| Component | On-chain | Off-chain |
|-----------|----------|-----------|
| Territory ownership | ✅ | |
| Resource balances | ✅ | |
| Garrison amounts | ✅ | |
| Conquest outcome | ✅ (Solidity + seeded rand) | |
| Event selection | ✅ (event emitted by contract) | |
| Crisis choice → effect | ✅ (Solidity switch) | |
| Story text | | ✅ (LLM output) |
| Event narrative | | ✅ (LLM output) |
| Player preferences | | ✅ (local state) |

---

## Full Data Flow

```
1. Player Decision
   └─ Player sets investment distribution (economic/military/infra)
   └─ Player selects crisis option when prompted

2. On-chain Execution (Value Layer)
   └─ tx sent via wagmi → Game contract
   └─ claim(id): yield accumulated since lastClaim → ResourceToken.mint()
   └─ invest(id, amount): ResourceToken.burn() → garrison++
   └─ attack(fromId, toId, force): seeded roll → if win → NFT transfer
   └─ tick() [keeper]: yield accumulate + neutral AI faction moves

3. Event Emission
   └─ Contract emits: TerritoryConquered(from, to, winner, loser, roll)
   └─ Contract emits: ResourceClaimed(territory, amount)
   └─ Contract emits: CrisisTriggered(territory, crisisType)

4. Backend Reads Events (viem watchEvent)
   └─ Keeper parses event data
   └─ Fetches current territory state from chain

5. AI Narration (Narrative Layer)
   └─ Event data + state → Anthropic API prompt
   └─ Returns: short story string (max 3 sentences)
   └─ Stored in narration[] array (in-memory)

6. Frontend Update
   └─ Polls /api/stories or WebSocket push
   └─ Updates map colors, garrison bars, story feed
   └─ If CrisisTriggered: shows CrisisModal with options
```

---

## Seeded Randomness Approach

```solidity
// In Game.sol
uint256 seed = uint256(keccak256(abi.encodePacked(
    block.prevrandao,
    territoryId,
    nonce++
)));
uint256 roll = seed % 100; // 0–99
// attack wins if: force * roll_modifier > garrison
```

**Hackathon note:** `block.prevrandao` is manipulable by validators. For production, use Chainlink VRF or Pyth Entropy. Documented in CONTRACTS.md invariants.

---

## Why Monad

- **Parallel execution:** Different territory regions touch different state → no conflicts → Monad executes them concurrently.
- **~400ms finality:** Game feels responsive; keeper tick is meaningful.
- **Low gas:** Frequent small transactions (claim, invest) are economically viable.
- A game at this scale (many concurrent territory ticks) cannot run on non-parallel EVM chains at acceptable cost/latency.
