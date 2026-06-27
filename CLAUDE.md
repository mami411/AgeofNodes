# DOMINION — Central Context File

## One-line Summary
DOMINION is an idle/semi-automatic on-chain country-conquest game on Monad testnet where every territory is an NFT yielding passive resources, conquest = deterministic NFT transfer, and an AI layer narrates events without ever touching value.

## IMMUTABLE ARCHITECTURE RULE
Two layers. The boundary is absolute.

- **Value layer = deterministic + on-chain.** All numeric outcomes (yield, army, conquest win/lose, tokens) are produced by on-chain Solidity logic + seeded randomness. This is the single source of truth. Reproducible and verifiable.
- **Narrative layer = AI, off-chain.** AI only (a) selects an event from a predefined pool based on current state (effect is fixed) and (b) narrates the result as a story. AI **never** mints/transfers tokens, never fabricates numbers. It only reads what the engine produced and adds color.

**Why this rule exists:** Tokens carry on-chain value; if LLM determines outcomes, players can manipulate narrative to mint value and the "trustless" claim collapses.

## Tech Stack
| Layer | Tech |
|-------|------|
| Chain | Monad testnet (EVM-compatible, ~400ms finality) |
| Contracts | Solidity ^0.8.24, Foundry, OpenZeppelin (ERC721, ERC20) |
| Backend | Node.js + TypeScript, viem, cron keeper loop |
| AI Narration | Anthropic Messages API (off-chain, story only) |
| Frontend | React + Vite + wagmi + viem + RainbowKit |
| Randomness | `keccak256(block.prevrandao, territoryId, nonce)` — hackathon-grade |

## Directory Structure
```
dominion/
├── contracts/               # Foundry project
│   ├── src/
│   │   ├── TerritoryNFT.sol
│   │   ├── ResourceToken.sol
│   │   └── Game.sol
│   ├── script/
│   │   └── Deploy.s.sol
│   ├── test/
│   └── foundry.toml
├── backend/                 # Node.js + TypeScript keeper + AI
│   ├── src/
│   │   ├── keeper.ts        # tick() loop
│   │   ├── neutral.ts       # neutral AI faction logic
│   │   └── narration.ts     # LLM narration service
│   ├── package.json
│   └── .env
├── frontend/                # React + Vite
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map.tsx
│   │   │   ├── StoryFeed.tsx
│   │   │   └── CrisisModal.tsx
│   │   ├── hooks/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── CLAUDE.md
├── ARCHITECTURE.md
├── CONTRACTS.md
├── GAME_DESIGN.md
├── BACKEND.md
├── FRONTEND.md
├── BUILD_PLAN.md
└── PITCH.md
```

## Run Commands
```bash
# Contracts
cd contracts && forge build
cd contracts && forge test
cd contracts && forge script script/Deploy.s.sol --rpc-url $MONAD_RPC --broadcast

# Backend
cd backend && npm install && npm run dev

# Frontend
cd frontend && npm install && npm run dev
```

## Monad Testnet Config
- RPC: `https://testnet-rpc.monad.xyz`
- Chain ID: 10143
- Explorer: `https://testnet.monadexplorer.com`

## Deployed Contracts (Monad Testnet — chain 10143)

| Contract | Address | Deploy Tx |
|----------|---------|-----------|
| TerritoryNFT | `0x7097ed0d9e52D7E7c532c1A31BE88AA1645B506a` | `0x17a77828bbfecc44ef30011a3e7cb6848e6f0659ff4530c96c1456d2f16f67b7` |
| ResourceToken | `0x680e67D13fa96DA8179656d0ac16292DaAbE2575` | `0xf7cd2c0761be04e994600e9ce949db90f7a743bbf8b17e9be3784ba227377e4c` |
| Game | `0x2C71F28340267F36180a9F3e5c7f1e6EfaB55815` | (see broadcast/Deploy.s.sol/10143/run-latest.json) |

**Deploy date:** 2026-06-27 v2 (+claimStarter for player onboarding)  
**Gas used:** ~9.0M gas (~2.0 MON at ~222 gwei)  
**16 territories** minted to neutral faction on deploy.

## In Scope (6 hours)
- 3 contracts: TerritoryNFT, ResourceToken, Game
- 10–20 territory map, single region
- claim / invest / attack actions
- On-chain deterministic conquest resolution
- Keeper tick loop
- Single neutral AI faction
- AI story feed
- Single crisis type + 2-3 choices → deterministic outcome
- Working frontend demo

## Out of Scope (backlog — do NOT implement)
- Marketplace, multi-region, complex diplomacy
- Multiple crisis types, mobile, real VRF
- Comprehensive tests, token economy fine-tuning, auth
