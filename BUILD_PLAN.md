# BUILD PLAN — DOMINION (6 hours)

## Critical Path
**Contracts → Keeper → Frontend → AI Narration → Crisis flow → Demo seed**

If you fall behind: cut AI narration first, then crisis flow. Deliver: working contracts + keeper + map frontend.

---

## Block 0: Setup (0:00–0:30) — 30 min

### Output: Pipeline verified, "hello world" contract deployed to Monad testnet

**Steps:**
```bash
# 1. Foundry init
mkdir contracts && cd contracts
forge init --no-commit
forge install OpenZeppelin/openzeppelin-contracts

# 2. Frontend scaffold
cd ..
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
npm install wagmi viem @rainbow-me/rainbowkit @tanstack/react-query

# 3. Backend scaffold
mkdir backend && cd backend
npm init -y
npm install typescript viem @anthropic-ai/sdk express dotenv
npm install -D @types/node @types/express ts-node-dev
npx tsc --init

# 4. Monad testnet config
# Add to foundry.toml: rpc_endpoints + etherscan (if needed)
# Get test MON from faucet
# Verify RPC: cast chain-id --rpc-url $MONAD_RPC_URL

# 5. Hello World deploy (verify pipeline)
# Write a minimal HelloWorld.sol, deploy, confirm it shows up
forge script script/HelloWorld.s.sol --rpc-url $MONAD_RPC_URL --broadcast

# 6. Create .env files (contracts, backend, frontend)
```

**Fallback (if Foundry setup slow):** Use Remix IDE to verify Monad testnet accepts deploys, then switch to Foundry.

---

## Block 1: Contracts (0:30–2:00) — 90 min

### Output: 3 contracts deployed to Monad testnet; smoke test passes

**Steps:**

```
0:30–1:00 Write TerritoryNFT.sol + ResourceToken.sol (30 min)
  - ERC721 with onlyGame mint
  - ERC20 with onlyGame mint/burn
  - Simple, no extras

1:00–1:30 Write Game.sol (30 min)
  - struct Territory, state vars
  - claim(), invest(), attack()
  - _seededRoll() 
  - tick() + neutralAttack() stubs (can be no-op initially)
  - initializeMap() sets up 16 territories, mints to neutralFaction

1:30–1:45 Write Deploy.s.sol, deploy all 3 contracts
  forge script script/Deploy.s.sol --rpc-url $MONAD_RPC_URL --broadcast
  # Save addresses to .env

1:45–2:00 Smoke test (cast calls)
  cast call $GAME claim(0) --from $TEST_WALLET --rpc-url $MONAD_RPC_URL
  # Or write a quick test script
  # Verify: mint, claim, invest, attack all execute without revert
```

**Fallback:** If attack() logic is buggy at 2:00, deploy with stub attack (always returns winner=attacker). Fix during Block 3.

**Contracts complete signal:** `forge test` passes 3 basic tests (claim, invest, attack).

---

## Block 2: Keeper (2:00–3:00) — 60 min

### Output: tick() running every 30s, neutral faction attacking, events logged

**Steps:**
```
2:00–2:20 keeper.ts
  - viem walletClient with KEEPER_PRIVATE_KEY
  - setInterval → writeContract tick()
  - Log tx hash per tick

2:20–2:40 eventWatcher.ts
  - watchContractEvent for AttackResolved, ResourceClaimed, CrisisTriggered
  - Log to console (narration hooked in Block 3)

2:40–3:00 neutral.ts
  - Read all 16 territories
  - Pick weakest player territory
  - Call neutralAttack(fromId, toId)
  - 30% probability per tick cycle
  - Test: run backend, wait 60s, confirm neutral attack tx on explorer
```

**Fallback:** If neutral logic is complex, simplify to: neutral always attacks territory #0 if player-owned. Upgrade later.

**Keeper complete signal:** Backend running, explorer shows tick() txs every 30s.

---

## Block 3: AI Narration (3:00–4:00) — 60 min

### Output: Events → LLM → story strings stored in memory → GET /api/stories returns them

**Steps:**
```
3:00–3:20 narration.ts
  - Anthropic client setup
  - generateNarration(eventType, eventData, territoryState) function
  - Prompt template (see BACKEND.md)
  - Test with hardcoded event data

3:20–3:40 Hook narration into eventWatcher
  - On each AttackResolved event: call narration → store
  - On NeutralAttack: call narration → store
  - Fire-and-forget (don't block keeper)

3:40–4:00 server.ts
  - Express app
  - GET /api/stories
  - GET /api/territories (reads chain)
  - GET /api/health
  - Test with curl
```

**Fallback:** If Anthropic API key unavailable, skip LLM call and use fallback template strings from BACKEND.md. Frontend story feed still works with static text. Cut narration entirely if it blocks progress.

**Narration complete signal:** `curl localhost:3001/api/stories` returns at least 1 story after a neutral attack.

---

## Block 4: Frontend (4:00–5:00) — 60 min

### Output: Map renders with territory colors, wallet connects, claim/invest/attack work

**Steps:**
```
4:00–4:15 Chain config + providers
  - monadTestnet chain definition
  - RainbowKit + wagmi providers in main.tsx
  - ConnectButton renders and wallet connects

4:15–4:30 MapGrid component
  - 4×4 grid, each cell = TerritoryCell
  - Reads territories[] from Game contract (useReadContracts)
  - Colors by owner address
  - Click → set selectedTerritory

4:30–4:45 ActionBar + ResourceBalance
  - Show garrison, yieldRate, accrued yield for selected territory
  - CLAIM button → writeContract(claim)
  - INVEST form → writeContract(invest)
  - Basic ATTACK button (target hardcoded to adjacent for now)

4:45–5:00 StoryFeed
  - Polls /api/stories every 5s
  - Renders newest at top
  - Basic styling (colored by event type)
```

**Fallback:** If wagmi reads are slow, hardcode territory state for demo and wire up write calls only.

**Frontend complete signal:** Browser shows 4×4 map, wallet connected, one successful claim tx.

---

## Block 5: Crisis Flow (5:00–5:30) — 30 min

### Output: Crisis triggers, modal appears, player picks option, deterministic effect applied

**Steps:**
```
5:00–5:10 Add crisis state to Game.sol (if not already)
  - mapping(uint256 => CrisisState) public activeCrisis
  - CrisisState { bool active; uint8 crisisType; }
  - tick() has 10% chance to set activeCrisis[id] = true
  - resolveCrisis() clears it + applies switch(choice) effect

5:10–5:20 CrisisModal in frontend
  - Check activeCrisis for owned territories on poll
  - Show modal if active crisis found
  - 3 option buttons (Drought crisis)
  - writeContract(resolveCrisis, [id, choice]) on confirm

5:20–5:30 Test crisis end-to-end
  - Manually trigger crisis (admin function or wait for tick)
  - Modal appears, choice resolves, effect visible on map
```

**Fallback:** If crisis is buggy, show the modal as UI-only (no contract call). Demo the UX flow without the tx.

---

## Block 6: Demo Polish + Backup (5:30–6:00) — 30 min

### Output: Demo state seeded, pitch rehearsed, backup video recorded

**Steps:**
```
5:30–5:40 Seed demo state
  - Ensure 3-4 territories are player-owned (run claims)
  - Ensure neutral faction has attacked at least once
  - Ensure story feed has visible entries
  - Ensure garrison bars show meaningful numbers

5:40–5:50 Run through pitch (PITCH.md)
  - Practice 60-second narrative
  - Have browser tab open with map visible
  - Have Monad explorer open showing recent txs

5:50–6:00 Record backup demo video (screen record)
  - Record: wallet connect → map → claim → invest → attack → story feed → crisis modal
  - Save MP4 locally
  - USE THIS if live demo fails
```

**Fallback order (if short on time):**
1. Cut crisis flow (Block 5) → still have full game loop
2. Cut AI narration (Block 3) → use template strings
3. Cut frontend polish → use browser console for demo
4. Cut neutral faction complexity → neutral never attacks (just show map + manual actions)

---

## Contract Address Tracking

After deploy, update these everywhere:
```
GAME_CONTRACT=
TERRITORY_NFT=
RESOURCE_TOKEN=
KEEPER_ADDRESS=
NEUTRAL_ADDRESS=
DEPLOY_TX=
BLOCK_NUMBER=
```

---

## Monad Testnet Resources
- RPC: `https://testnet-rpc.monad.xyz`
- Explorer: `https://testnet.monadexplorer.com` (verify URL)
- Faucet: from Monad Discord / docs
- Chain ID: 10143 (verify from docs)
