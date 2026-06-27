# BACKEND — DOMINION

## IMMUTABLE ARCHITECTURE RULE
Backend reads chain state and emitted events. It calls `tick()` and `neutralAttack()` (deterministic Solidity logic). The AI narration service reads event data → calls LLM → stores story string. It never writes to chain.

---

## Environment Variables (.env)

```env
MONAD_RPC_URL=https://testnet-rpc.monad.xyz
KEEPER_PRIVATE_KEY=0x...       # hackathon test wallet only — keeper address
NEUTRAL_PRIVATE_KEY=0x...      # hackathon test wallet only — neutral faction address
GAME_CONTRACT=0x...
TERRITORY_NFT=0x...
RESOURCE_TOKEN=0x...
ANTHROPIC_API_KEY=sk-ant-...
PORT=3001
TICK_INTERVAL_MS=30000         # 30 seconds
```

---

## Project Structure

```
backend/
├── src/
│   ├── keeper.ts       # tick() loop
│   ├── neutral.ts      # neutral faction decision logic
│   ├── narration.ts    # AI narration service
│   ├── eventWatcher.ts # viem watchEvent wrapper
│   ├── state.ts        # in-memory story store + territory cache
│   └── server.ts       # Express API for frontend polling
├── abi/
│   ├── Game.json
│   ├── TerritoryNFT.json
│   └── ResourceToken.json
├── package.json
└── .env
```

---

## Keeper Loop (keeper.ts)

### Responsibilities
- Call `Game.tick()` every `TICK_INTERVAL_MS`
- Watch for tick failures (gas, nonce issues) and retry once
- Log tick result

### Implementation
```typescript
import { createWalletClient, http, publicActions } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { monadTestnet } from './chains'

const keeperAccount = privateKeyToAccount(process.env.KEEPER_PRIVATE_KEY as `0x${string}`)
const client = createWalletClient({ account: keeperAccount, chain: monadTestnet, transport: http(process.env.MONAD_RPC_URL) }).extend(publicActions)

async function runTick() {
  try {
    const hash = await client.writeContract({
      address: process.env.GAME_CONTRACT as `0x${string}`,
      abi: GameABI,
      functionName: 'tick',
    })
    console.log(`[Keeper] tick() sent: ${hash}`)
  } catch (e) {
    console.error('[Keeper] tick() failed:', e)
  }
}

setInterval(runTick, Number(process.env.TICK_INTERVAL_MS))
runTick() // immediate first tick
```

---

## Neutral Faction Decision Logic (neutral.ts)

### Rule (deterministic code — NOT an LLM)
```typescript
// 1. Read all territories from chain
// 2. Find neutral-owned territories with garrison > 0 (attackers)
// 3. Find player-owned territories (targets)
// 4. Score targets: weakest = lowest garrison/yieldRate ratio
// 5. If player holds > 10 territories: increase attack probability to 50%
// 6. Call Game.neutralAttack(fromId, toId) with the chosen pair
```

### Implementation
```typescript
async function runNeutralTurn() {
  const territories = await readAllTerritories()
  const neutralOwned = territories.filter(t => t.owner === NEUTRAL_ADDRESS && t.garrison > 0n)
  const playerOwned = territories.filter(t => t.owner !== NEUTRAL_ADDRESS && t.owner !== ZERO_ADDRESS)

  if (neutralOwned.length === 0 || playerOwned.length === 0) return

  // Pick weakest player territory
  const target = playerOwned.sort((a, b) =>
    Number(a.garrison) / Number(a.yieldRate) - Number(b.garrison) / Number(b.yieldRate)
  )[0]

  // Pick adjacent neutral territory as attacker (or any neutral if no adjacency logic)
  const attacker = neutralOwned[0]

  // Probabilistic: base 30% per tick
  if (Math.random() > 0.3) return

  const hash = await neutralClient.writeContract({
    address: GAME_CONTRACT,
    abi: GameABI,
    functionName: 'neutralAttack',
    args: [attacker.id, target.id],
  })
  console.log(`[Neutral] attack ${attacker.id} → ${target.id}: ${hash}`)
}
```

**Note:** This is pure TypeScript decision logic. Not an LLM. The AI model only narrates the result.

---

## Event Watcher (eventWatcher.ts)

```typescript
// Watch Game contract events
publicClient.watchContractEvent({
  address: GAME_CONTRACT,
  abi: GameABI,
  eventName: 'AttackResolved',
  onLogs: async (logs) => {
    for (const log of logs) {
      const { fromId, toId, attacker, defender, roll, attackPower, won } = log.args
      const story = await generateNarration('attack', log.args)
      storeStory(story)
    }
  }
})

// Also watch: ResourceClaimed, CrisisTriggered, CrisisResolved, TickExecuted, NeutralAttack
```

---

## AI Narration Service (narration.ts)

### Responsibilities
- Receive event data + current territory state
- Call Anthropic Messages API
- Return a short story string (max 3 sentences)
- Store result in-memory

### Input Schema
```typescript
interface NarrationInput {
  eventType: 'attack' | 'claim' | 'crisis_triggered' | 'crisis_resolved' | 'neutral_attack' | 'tick'
  eventData: Record<string, unknown>   // from contract event args
  territoryState: {
    id: number
    owner: string
    garrison: bigint
    yieldRate: bigint
    region: number
  }[]
}
```

### LLM Prompt Template
```
System: You are the chronicler of DOMINION, a world of warring territories on the Monad blockchain. 
You narrate events in 1-3 sentences. Dramatic, medieval-fantasy tone. 
CRITICAL RULES:
- You narrate ONLY what the game engine has already decided. Numbers come from the contract. Do not invent outcomes.
- Output: plain text only. No JSON, no markdown, no brackets.
- Max 3 sentences.

User: Event: {eventType}
Data: {JSON.stringify(eventData)}
Territory context: {JSON.stringify(territoryState.slice(0, 5))}  // limit context size

Narrate this event in 1-3 sentences.
```

### Response Handling
```typescript
const response = await anthropic.messages.create({
  model: 'claude-haiku-4-5-20251001',   // fast + cheap for narration
  max_tokens: 150,
  messages: [{ role: 'user', content: prompt }]
})
const story = response.content[0].type === 'text' ? response.content[0].text : ''
```

### Latency / Caching
- Use `claude-haiku-4-5-20251001` for speed (~300ms typical)
- Batch multiple events from same tick into one API call if >3 events per tick
- If Anthropic API is slow/down: fall back to pre-written template strings (see `fallbackNarration()`)
- Do NOT block the keeper loop waiting for narration. Fire-and-forget: `narrate(event).then(storeStory)`

### In-memory Story Store (state.ts)
```typescript
const stories: { timestamp: number; text: string; eventType: string }[] = []

export function storeStory(text: string, eventType: string) {
  stories.unshift({ timestamp: Date.now(), text, eventType })
  if (stories.length > 100) stories.pop()  // cap at 100
}

export function getRecentStories(limit = 20) {
  return stories.slice(0, limit)
}
```

---

## Express API Server (server.ts)

```typescript
// GET /api/stories?limit=20
// Returns: { stories: [{ timestamp, text, eventType }] }

// GET /api/territories
// Returns: all 16 territories' current state (read from chain via publicClient)

// GET /api/health
// Returns: { keeper: 'ok', lastTick: timestamp }
```

CORS enabled for frontend dev server.

---

## Fallback Narration Templates

Pre-written strings used if Anthropic API is unavailable:

```typescript
const FALLBACK: Record<string, string[]> = {
  attack: [
    "The armies clashed at the border. Steel met steel and fate was decided.",
    "War drums echoed across the plains as territory changed hands.",
  ],
  claim: [
    "The harvest is brought in. The treasury swells.",
    "Resources flow from the land to fill the coffers of its ruler.",
  ],
  crisis_triggered: [
    "Calamity strikes. The people look to their ruler for guidance.",
    "Dark clouds gather over the territory.",
  ],
  neutral_attack: [
    "The Unclaimed surge forward, hungry for land.",
    "Gray banners advance across the frontier.",
  ],
}
```

---

## Startup Sequence

```
1. Validate env vars
2. Start event watchers (eventWatcher.ts)
3. Start Express server (server.ts)
4. Start keeper loop (keeper.ts) — immediate first tick
5. Start neutral faction loop — offset by 15s from keeper
```
