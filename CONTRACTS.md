# CONTRACTS — DOMINION

## IMMUTABLE ARCHITECTURE RULE
AI has zero write access to any contract. All numeric outcomes are produced by Solidity + seeded randomness. The AI reads emitted events only.

---

## Overview

| Contract | Standard | Purpose |
|----------|----------|---------|
| `TerritoryNFT` | ERC721 | Each territory is an NFT; ownership = conquest |
| `ResourceToken` | ERC20 | In-game currency; mint/burn only via Game |
| `Game` | Custom | Core logic: claim, invest, attack, tick |

---

## TerritoryNFT.sol

### State Variables
```solidity
// Inherited from ERC721
address public gameContract;  // only Game can call restricted functions
```

### Structs
```solidity
// Territory metadata stored in Game.sol (not here)
```

### Functions
```solidity
constructor(string memory name, string memory symbol) ERC721(name, symbol)

// Called only by Game contract during initialization
function mint(address to, uint256 tokenId) external onlyGame

// Standard ERC721 transfer — called by Game during conquest
function transferFrom(address from, address to, uint256 tokenId) public override

function setGameContract(address _game) external onlyOwner
```

### Access Control
- `onlyGame` modifier: `require(msg.sender == gameContract)`
- Transfers during conquest are initiated by `Game.attack()` — player does NOT call transferFrom directly

### Events
```solidity
// Standard ERC721 Transfer event
event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
```

---

## ResourceToken.sol

### State Variables
```solidity
address public gameContract;
```

### Functions
```solidity
constructor(string memory name, string memory symbol) ERC20(name, symbol)

// Only Game can mint (yield)
function mint(address to, uint256 amount) external onlyGame

// Only Game can burn (invest cost, attack cost, upkeep)
function burn(address from, uint256 amount) external onlyGame

function setGameContract(address _game) external onlyOwner
```

### Access Control
- `onlyGame`: `require(msg.sender == gameContract)`
- No public mint/burn. Total supply is fully controlled by Game logic.

### Invariant
> AI layer has no reference to this contract. No off-chain code calls mint() or burn() directly. Only Game.sol calls these functions.

---

## Game.sol

### State Variables
```solidity
TerritoryNFT public territoryNFT;
ResourceToken public resourceToken;
address public keeper;          // backend address allowed to call tick()
address public neutralFaction;  // backend address for neutral AI moves
uint256 public nonce;           // incremented each seeded roll

uint256 public constant TICK_INTERVAL = 30;       // seconds
uint256 public constant BASE_YIELD_RATE = 10;     // tokens per tick per territory
uint256 public constant INVEST_RATIO = 5;         // 5 tokens burned → +1 garrison
uint256 public constant ATTACK_COST = 20;         // tokens burned to initiate attack
uint256 public constant UPKEEP_BASE = 2;          // tokens per tick per territory owned
uint256 public constant UPKEEP_SCALE = 3;         // superlinear: upkeep * ownedCount^UPKEEP_SCALE / 10
uint256 public constant TOTAL_TERRITORIES = 16;   // 4x4 map

mapping(uint256 => Territory) public territories;
mapping(address => uint256) public lastUpkeepPaid; // block.timestamp
```

### Structs
```solidity
struct Territory {
    address owner;
    uint256 garrison;    // defensive strength
    uint256 yieldRate;   // ResourceToken per tick (varies by territory)
    uint256 lastClaim;   // block.timestamp of last claim
    uint8   region;      // 0-3, for Monad parallel execution demo
    bool    initialized;
}
```

### Functions

#### Initialization
```solidity
constructor(
    address _territoryNFT,
    address _resourceToken,
    address _keeper,
    address _neutralFaction
)

// Admin: set up map (called once after deploy)
function initializeMap() external onlyOwner
// Mints tokenIds 0–15, assigns to neutralFaction, sets yieldRate per region
```

#### Player Actions
```solidity
// Claim accumulated yield for owned territory
function claim(uint256 territoryId) external
// require: msg.sender == territories[territoryId].owner
// effect: amount = (block.timestamp - lastClaim) * yieldRate / TICK_INTERVAL
//         ResourceToken.mint(msg.sender, amount)
//         territories[territoryId].lastClaim = block.timestamp
// emit: ResourceClaimed(territoryId, msg.sender, amount)

// Burn tokens to increase garrison
function invest(uint256 territoryId, uint256 tokenAmount) external
// require: msg.sender == territories[territoryId].owner
// require: tokenAmount % INVEST_RATIO == 0 (or floor division)
// effect: ResourceToken.burn(msg.sender, tokenAmount)
//         territories[territoryId].garrison += tokenAmount / INVEST_RATIO
// emit: Invested(territoryId, msg.sender, tokenAmount, garrisonAdded)

// Attack another territory
function attack(uint256 fromId, uint256 toId, uint256 force) external
// require: msg.sender == territories[fromId].owner
// require: force <= territories[fromId].garrison
// require: ResourceToken.balanceOf(msg.sender) >= ATTACK_COST
// require: fromId != toId
// effect:
//   ResourceToken.burn(msg.sender, ATTACK_COST)
//   roll = _seededRoll(toId)
//   attackPower = force * roll / 50  // roll: 0-99 → modifier
//   if attackPower > territories[toId].garrison:
//     winner: TerritoryNFT.transferFrom(loser, msg.sender, toId)
//             territories[toId].owner = msg.sender
//             territories[toId].garrison = force / 2  // attacker installs reduced force
//             territories[fromId].garrison -= force   // attacker spent garrison
//   else:
//     loser (attacker): territories[fromId].garrison -= force  // spent force
//     defender: territories[toId].garrison -= attackPower / 2  // took some damage
// emit: AttackResolved(fromId, toId, msg.sender, territories[toId].owner, roll, attackPower, won)

// Player responds to crisis (deterministic effect)
function resolveCrisis(uint256 territoryId, uint8 choice) external
// require: msg.sender == territories[territoryId].owner
// require: activeCrisis[territoryId].active == true
// effect: switch(choice) { case 0: ...; case 1: ...; case 2: ...; }
//         activeCrisis[territoryId].active = false
// emit: CrisisResolved(territoryId, msg.sender, choice, effect)
```

#### Keeper Functions
```solidity
// Called by backend keeper every TICK_INTERVAL seconds
function tick() external onlyKeeper
// effect for each territory:
//   1. Accumulate yield (update lastClaim baseline internally — player must still call claim())
//   2. Apply superlinear upkeep: burn from owner's balance
//   3. Possibly trigger crisis (seeded chance)
//   4. Possibly trigger neutral faction attack
// emit: TickExecuted(block.timestamp, territoriesProcessed)

// Called by neutral faction backend
function neutralAttack(uint256 fromId, uint256 toId) external onlyNeutral
// Same logic as attack() but called by neutral faction address
// emit: NeutralAttack(fromId, toId, won)
```

#### Internal
```solidity
function _seededRoll(uint256 territoryId) internal returns (uint256)
// returns keccak256(block.prevrandao, territoryId, nonce++) % 100

function _upkeepCost(address owner) internal view returns (uint256)
// count = number of territories owned by owner
// return UPKEEP_BASE * count * count / 10  // superlinear
```

### Events
```solidity
event ResourceClaimed(uint256 indexed territoryId, address indexed owner, uint256 amount);
event Invested(uint256 indexed territoryId, address indexed owner, uint256 tokenAmount, uint256 garrisonAdded);
event AttackResolved(uint256 indexed fromId, uint256 indexed toId, address attacker, address defender, uint256 roll, uint256 attackPower, bool won);
event CrisisTriggered(uint256 indexed territoryId, uint8 crisisType);
event CrisisResolved(uint256 indexed territoryId, address indexed owner, uint8 choice, int256 effect);
event TickExecuted(uint256 timestamp, uint256 territoriesProcessed);
event NeutralAttack(uint256 indexed fromId, uint256 indexed toId, bool won);
```

### Access Control
```solidity
modifier onlyGame()       // used in TerritoryNFT, ResourceToken
modifier onlyOwner()      // admin setup
modifier onlyKeeper()     // tick() — backend keeper address only
modifier onlyNeutral()    // neutralAttack() — neutral faction backend address only
```

### Invariants
1. `ResourceToken.mint()` and `.burn()` are only callable from `Game.sol`. Verified by `onlyGame` modifier.
2. AI (narration service) has NO signing key that maps to `keeper` or `neutralFaction`. It only reads event data.
3. `_seededRoll` uses `block.prevrandao` + territory-specific seed. Note: manipulable by validators in production — use VRF for mainnet.
4. Total territory count is fixed at `TOTAL_TERRITORIES`. No new territories can be minted after `initializeMap()`.
5. Conquest is NFT transfer (redistribution), not new mint. Supply of TerritoryNFT is fixed post-init.

---

## Deploy Script (Deploy.s.sol)

```solidity
// 1. Deploy TerritoryNFT
// 2. Deploy ResourceToken
// 3. Deploy Game(territoryNFT, resourceToken, keeper, neutralFaction)
// 4. TerritoryNFT.setGameContract(game)
// 5. ResourceToken.setGameContract(game)
// 6. Game.initializeMap()
// Log all addresses to .env or output
```

## Foundry Config (foundry.toml)
```toml
[profile.default]
src = "src"
out = "out"
libs = ["lib"]
solc = "0.8.24"

[rpc_endpoints]
monad_testnet = "${MONAD_RPC_URL}"
```
