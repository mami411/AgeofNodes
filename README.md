# Age of Nodes

**Age of Nodes — on-chain conquest game on Monad, where every territory is an NFT and conquest is an on-chain ownership transfer.**

---

## What It Does

Age of Nodes is a persistent, semi-automatic strategy game where 16 territories compete for resources and dominance.

- **Territories are NFTs.** Each territory is an ERC-721 token. Conquering a territory = the token transfers to the attacker's wallet on-chain. There is no off-chain ownership state.
- **Resources are ERC-20.** `RES` tokens accrue to territory owners every 30-second keeper tick. Players `claim` RES, `invest` RES to build garrison strength, or spend RES to `attack` adjacent territories.
- **All outcomes are deterministic on-chain.** Attack resolution uses `keccak256(block.prevrandao, territoryId, nonce)` — seeded randomness that cannot be influenced by the UI or AI layer.
- **A keeper bot runs the game clock.** Every 30 seconds: yield accrues, the neutral AI faction may attack, and crisis events may trigger.
- **AI narrates, never decides.** Every on-chain event (claim, attack, crisis) is narrated in the **Chronicle** feed by Claude (Anthropic API). The AI reads chain state and adds story flavor. It never mints tokens, never transfers ownership, never fabricates numbers.

---

## Why Monad

The map is divided into **4 regions (shards)**. Transactions within different regions touch different NFT token IDs and different state slots — they have no shared write dependencies.

Monad's parallel execution engine resolves non-conflicting transactions simultaneously in a single block. A 4×4 map with 4 independent regions means up to 4× more throughput compared to sequential EVM execution, with ~400 ms finality and low gas costs.

This concurrency property is what makes an always-on game keeper viable at hackathon scale. On a standard sequential EVM chain, 16 simultaneous territory updates would queue and fan out across multiple blocks. On Monad, they land together.

---

## Architecture

Two layers. The boundary is absolute.

```
┌─────────────────────────────────────────────────────────┐
│  VALUE LAYER  (on-chain, deterministic, verifiable)     │
│  TerritoryNFT · ResourceToken · Game.sol                │
│  All numbers, ownership, yields: produced by Solidity   │
│  Randomness: keccak256(block.prevrandao, id, nonce)     │
└─────────────────────────────────────────────────────────┘
           ↑ reads only — never writes
┌─────────────────────────────────────────────────────────┐
│  NARRATIVE LAYER  (off-chain, AI, no value control)     │
│  keeper.ts tick loop · narration.ts (Claude API)        │
│  AI reads chain state → picks event → narrates result   │
│  AI never mints, never transfers, never fabricates data │
└─────────────────────────────────────────────────────────┘
```

**Why this split matters:** if an LLM could determine game outcomes, players could manipulate narrative prompts to mint value. Keeping the AI strictly in the narration layer preserves the trustless claim.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Smart contracts | Solidity ^0.8.24, Foundry, OpenZeppelin ERC-721 / ERC-20 |
| Game keeper + AI | Node.js, TypeScript, viem, Anthropic Messages API |
| Frontend | React, Vite, wagmi, viem, RainbowKit |
| Chain | Monad Testnet — Chain ID 10143, ~400 ms finality |
| Randomness | `keccak256(block.prevrandao, territoryId, nonce)` (hackathon-grade) |

---

## Deployed Contracts — Monad Testnet (Chain 10143)

| Contract | Address |
|----------|---------|
| TerritoryNFT (ERC-721) | [`0x7097ed0d9e52D7E7c532c1A31BE88AA1645B506a`](https://testnet.monadexplorer.com/address/0x7097ed0d9e52D7E7c532c1A31BE88AA1645B506a) |
| ResourceToken (ERC-20) | [`0x680e67D13fa96DA8179656d0ac16292DaAbE2575`](https://testnet.monadexplorer.com/address/0x680e67D13fa96DA8179656d0ac16292DaAbE2575) |
| Game | [`0x2C71F28340267F36180a9F3e5c7f1e6EfaB55815`](https://testnet.monadexplorer.com/address/0x2C71F28340267F36180a9F3e5c7f1e6EfaB55815) |

RPC: `https://testnet-rpc.monad.xyz`  
Explorer: `https://testnet.monadexplorer.com`

> Deployed 2026-06-27 · 16 territories minted to neutral faction · gas ~9 M (~2 MON at ~222 gwei)

---

## Running Locally

**Prerequisites:** Foundry, Node.js ≥ 20, a funded Monad testnet wallet, an Anthropic API key.

Copy `.env.example` to `.env` in each sub-directory and fill in the values. **Never commit `.env` files** — they are listed in `.gitignore`.

```bash
# 1 — Contracts (optional — already deployed above)
cd contracts
forge build
forge test
forge script script/Deploy.s.sol --rpc-url $MONAD_RPC --broadcast

# 2 — Backend keeper + AI narration
cd backend
npm install
npm run dev          # starts tick loop on :3001

# 3 — Frontend
cd frontend
npm install
npm run dev          # starts Vite dev server on :5173
```

Connect MetaMask to Monad Testnet (Chain ID 10143), then visit `http://localhost:5173`. Claim a free starter territory and start playing.

---

## Roadmap

These are **not** built — honest next steps if the project continues:

- **AI-driven autonomous factions.** The neutral faction currently attacks at random. Next: give it a Claude-powered strategy loop that reads the board state and reasons about expansion targets, truces, and crisis responses.
- **Crisis event system (expanded).** Infrastructure exists (`crisisActive`, `resolveCrisis`). Need: richer event pool, multi-turn crises, player coalition choices.
- **Marketplace.** Territory NFTs are transferable. A simple bid/ask market for territories or resource tokens is a natural next layer.
- **Multi-player onboarding.** `claimStarter` is live — any new wallet can claim a free starting territory. Missing: matchmaking UI, tutorial, push notifications for attacks.
- **Real VRF.** Replace `block.prevrandao` seeded randomness with a verifiable random function for production-grade fairness.
