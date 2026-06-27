# GAME DESIGN — DOMINION

## IMMUTABLE ARCHITECTURE RULE
All numeric outcomes (yield, garrison, conquest) are determined by Solidity + seeded randomness. AI selects narrative events and narrates results. AI never sets numbers.

---

## Core Loop

```
Every 30 seconds (keeper tick):
  ├─ Each territory accrues yield (proportional to yieldRate)
  ├─ Upkeep burned from each owner (superlinear — punishes overexpansion)
  ├─ Neutral AI faction considers attacking weak player territories
  └─ Possible crisis trigger (seeded, ~10% per tick per territory)

Player decisions (anytime):
  ├─ claim(id)         → collect accrued ResourceTokens
  ├─ invest(id, amt)   → burn tokens → increase garrison (defense)
  ├─ attack(from, to)  → burn tokens + spend garrison → deterministic resolution
  └─ resolveCrisis(id, choice) → pick option from 2-3 → deterministic effect applied
```

---

## Map

- **Size:** 4×4 grid = 16 territories
- **Regions:** 4 regions (quadrants, 4 territories each), labeled 0–3
- **Visual:** Each cell colored by owner; neutral = gray, player colors by address
- **Yield rates:** Vary by territory (inner territories higher yield, border lower)
  ```
  Region 0 (top-left):  yieldRate 8–10
  Region 1 (top-right): yieldRate 10–14
  Region 2 (bot-left):  yieldRate 7–9
  Region 3 (bot-right): yieldRate 11–15
  ```
- **Adjacency:** Attack only allowed from adjacent territory (Manhattan distance = 1)

---

## Player Role: Head of State

Player is NOT a passive observer. Player controls:

1. **Investment doctrine** — when to invest (burn tokens → garrison) vs. save for attacks
2. **Attack decisions** — choose which territory to attack, how much force to commit
3. **Crisis responses** — when a crisis triggers, pick from 2-3 options

AI handles: micro-event narration, neutral faction behavior. Player controls: strategy, doctrine, crisis calls.

---

## Investment Knobs

```
invest(territoryId, tokenAmount):
  tokenAmount burned → garrisonAdded = tokenAmount / INVEST_RATIO (5)
  
  Example: burn 50 tokens → +10 garrison
```

Player decides allocation per tick:
- More garrison = harder to conquer (defensive)
- Less garrison = more tokens saved for attacks (offensive)
- Zero investment = territory slowly softens via upkeep drain

---

## Crisis Mechanic

### Trigger
- Each tick: `_seededRoll(id) < 10` → crisis fires for that territory
- Only one active crisis per territory at a time
- Crisis presented to player via CrisisTriggered event → frontend shows modal

### Crisis Type: Drought (single type in 6-hour scope)

**Description:** "Drought has struck your territory. Food stores are depleted."

| Choice | Label | Deterministic Effect |
|--------|-------|---------------------|
| 0 | "Import Grain" | Pay 30 tokens → garrison -0, yield +2 for 3 ticks |
| 1 | "Raise Taxes" | Pay 0 tokens → garrison -3 (unrest), yield +5 for 3 ticks (extraction) |
| 2 | "Attack Neighbor" | Pay 0 tokens → immediately trigger attack(this, adjacent, garrison/2) |

All effects are calculated in Solidity `switch(choice)` — no AI involvement in the numbers. AI narrates the result after the fact.

---

## Conquest Resolution

```
attack(fromId, toId, force):
  
  1. Cost: burn ATTACK_COST (20) tokens from attacker
  2. Roll: roll = keccak256(prevrandao, toId, nonce++) % 100
  3. Power: attackPower = force * (roll + 1) / 50
             → roll=0: power = force*1/50 (weak)
             → roll=99: power = force*2/50 (max ~2x)
  4. Resolution:
     if attackPower > defender.garrison:
       → ATTACKER WINS
       → NFT transferred: toId.owner = attacker
       → Attacker installs: toId.garrison = force / 2
       → Attacker loses: fromId.garrison -= force
     else:
       → DEFENDER WINS  
       → No NFT transfer
       → Attacker loses: fromId.garrison -= force
       → Defender takes damage: toId.garrison -= attackPower / 2
```

**Key property:** Same inputs → same output. Reproducible on-chain. No AI involvement.

---

## Faucet / Sink Balance

### Faucet (tokens IN)
- Territory yield: `yieldRate * elapsed / TICK_INTERVAL` per claim
- Average territory: ~10 tokens per tick

### Sink (tokens OUT)
- Upkeep: `UPKEEP_BASE * count^2 / 10` per tick per player
  - 1 territory: 2 * 1 / 10 = 0.2/tick (negligible)
  - 4 territories: 2 * 16 / 10 = 3.2/tick
  - 8 territories: 2 * 64 / 10 = 12.8/tick (exceeds per-territory yield)
  - 12 territories: 2 * 144 / 10 = 28.8/tick (unsustainable without high-yield lands)
- Attack cost: 20 tokens per attack
- Investment: variable (player choice)
- Crisis: 0–30 tokens (choice-dependent)

**Sink ≥ Faucet target:** At >8 territories, upkeep exceeds average yield → expansion is punished. Optimal holding ~4–6 territories.

---

## Whale Controls

1. **Superlinear upkeep** — holding more territories costs disproportionately more
2. **Diminishing yield** — inner territories have higher yield; once taken, marginal territories yield less
3. **AI-driven rebellion** — if a player holds >10 territories, neutral faction preferentially attacks their weakest territory next tick (50% chance vs. 10% base)
4. **New player shield** — territories with <3 claims (newly started player) cannot be attacked by other players (contract enforces `require(territory.claimCount >= 3)`)

---

## Neutral AI Faction

- **Name:** "The Unclaimed" (gray on map)
- **Starts with:** All 16 territories at game init
- **Behavior (backend logic, NOT AI model):** Every tick, pick the player territory with lowest `garrison / yieldRate` ratio → call `neutralAttack(fromId, toId)`
- **Purpose:** Map is never empty; demo always has active conflict even with 1 player
- **Force used:** Neutral always commits `garrison / 2` → doesn't suicide
- **AI model role:** Narrates neutral faction moves (story only). Decision logic is deterministic code in `neutral.ts`.

---

## Progression Feel (Demo Arc)

```
T+0:00  Player claims 1 territory from neutral
T+0:30  First yield arrives; player invests some garrison
T+1:00  Neutral attacks neighbor; AI narrates "The Unclaimed push south"
T+2:00  Player attacks second territory; dice roll decides fate; AI narrates battle
T+3:00  Crisis: Drought hits player territory; modal appears
T+4:00  Player picks "Raise Taxes" → garrison drops but yield spikes
T+5:00  Neutral faction retaliates on weakened garrison territory
T+6:00  Player has 3–4 territories, upkeep kicks in, strategic pressure mounts
```
