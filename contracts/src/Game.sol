// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./TerritoryNFT.sol";
import "./ResourceToken.sol";

/// @dev INVARIANT: AI layer has zero write access. All numeric outcomes are
///      produced by Solidity + seeded randomness. AI reads events only.
contract Game is Ownable {
    // ─── Constants ────────────────────────────────────────────────────────────
    uint256 public constant TOTAL_TERRITORIES  = 16;
    uint256 public constant INVEST_RATIO       = 5;   // tokens burned → +1 garrison
    uint256 public constant ATTACK_COST        = 20;  // tokens burned per attack
    uint256 public constant UPKEEP_BASE        = 2;   // tokens per owned territory per tick
    uint256 public constant MIN_CLAIMS_SHIELD  = 3;   // new-player attack shield

    // ─── External contracts ───────────────────────────────────────────────────
    TerritoryNFT   public immutable territoryNFT;
    ResourceToken  public immutable resourceToken;
    address        public keeper;
    address        public neutralFaction;

    // ─── State ────────────────────────────────────────────────────────────────
    struct Territory {
        address  owner;
        uint256  garrison;
        uint256  yieldRate;   // tokens per tick
        uint256  lastClaim;   // block.timestamp
        uint8    region;      // 0–3 (for Monad parallel execution demo)
        uint256  claimCount;  // shield counter
        bool     initialized;
        uint8    crisisType;  // 0 = none
        bool     crisisActive;
    }

    mapping(uint256 => Territory) public territories;
    mapping(address => bool) public hasStarted;
    uint256 private _nonce;

    // ─── Events ───────────────────────────────────────────────────────────────
    event ResourceClaimed(uint256 indexed territoryId, address indexed owner, uint256 amount);
    event Invested(uint256 indexed territoryId, address indexed owner, uint256 tokenAmount, uint256 garrisonAdded);
    event AttackResolved(
        uint256 indexed fromId,
        uint256 indexed toId,
        address attacker,
        address defender,
        uint256 roll,
        uint256 attackPower,
        bool    won
    );
    event CrisisTriggered(uint256 indexed territoryId, uint8 crisisType);
    event CrisisResolved(uint256 indexed territoryId, address indexed owner, uint8 choice, int256 effect);
    event TickExecuted(uint256 timestamp);
    event NeutralAttack(uint256 indexed fromId, uint256 indexed toId, bool won);

    // ─── Modifiers ────────────────────────────────────────────────────────────
    modifier onlyKeeper() {
        require(msg.sender == keeper, "Game: caller is not keeper");
        _;
    }

    modifier onlyNeutral() {
        require(msg.sender == neutralFaction, "Game: caller is not neutral");
        _;
    }

    // ─── Constructor ──────────────────────────────────────────────────────────
    constructor(
        address _territoryNFT,
        address _resourceToken,
        address _keeper,
        address _neutralFaction,
        address initialOwner
    ) Ownable(initialOwner) {
        territoryNFT  = TerritoryNFT(_territoryNFT);
        resourceToken = ResourceToken(_resourceToken);
        keeper        = _keeper;
        neutralFaction = _neutralFaction;
    }

    // ─── Admin ────────────────────────────────────────────────────────────────
    function setKeeper(address _keeper) external onlyOwner {
        keeper = _keeper;
    }

    function setNeutralFaction(address _neutral) external onlyOwner {
        neutralFaction = _neutral;
    }

    /// @dev One-time setup: mints all 16 territory NFTs to neutral faction.
    function initializeMap() external onlyOwner {
        require(!territories[0].initialized, "Game: already initialized");

        // yieldRate per region: 0=9, 1=12, 2=8, 3=13
        uint256[4] memory yieldByRegion = [uint256(9), 12, 8, 13];

        for (uint256 i = 0; i < TOTAL_TERRITORIES; i++) {
            uint8 region = uint8(i / 4);
            territories[i] = Territory({
                owner:        neutralFaction,
                garrison:     10 + i,    // varied starting garrisons
                yieldRate:    yieldByRegion[region],
                lastClaim:    block.timestamp,
                region:       region,
                claimCount:   999,        // neutral is never shielded
                initialized:  true,
                crisisType:   0,
                crisisActive: false
            });
            territoryNFT.mint(neutralFaction, i);
        }
    }

    // ─── Player Actions ───────────────────────────────────────────────────────

    /// @dev First-time player onboarding: claim one neutral territory for free.
    ///      Each address can call this exactly once.
    function claimStarter(uint256 territoryId) external {
        require(!hasStarted[msg.sender], "Game: already started");
        Territory storage t = territories[territoryId];
        require(t.initialized, "Game: not initialized");
        require(t.owner == neutralFaction, "Game: not a neutral territory");

        hasStarted[msg.sender] = true;
        address prev = t.owner;
        t.owner       = msg.sender;
        t.lastClaim   = block.timestamp;
        t.claimCount  = 0;  // starts at 0 so it can be attacked after MIN_CLAIMS_SHIELD claims

        territoryNFT.gameTransfer(prev, msg.sender, territoryId);
    }

    /// @dev Claim accumulated yield for an owned territory.
    function claim(uint256 territoryId) external {
        Territory storage t = territories[territoryId];
        require(t.initialized, "Game: territory not initialized");
        require(t.owner == msg.sender, "Game: not owner");

        uint256 elapsed = block.timestamp - t.lastClaim;
        uint256 amount  = (elapsed * t.yieldRate) / 30; // 30s per tick
        t.lastClaim  = block.timestamp;
        t.claimCount += 1;

        if (amount > 0) {
            resourceToken.mint(msg.sender, amount);
        }
        emit ResourceClaimed(territoryId, msg.sender, amount);
    }

    /// @dev Burn tokens to increase garrison.
    function invest(uint256 territoryId, uint256 tokenAmount) external {
        Territory storage t = territories[territoryId];
        require(t.initialized, "Game: territory not initialized");
        require(t.owner == msg.sender, "Game: not owner");
        require(tokenAmount >= INVEST_RATIO, "Game: amount too small");
        require(resourceToken.balanceOf(msg.sender) >= tokenAmount, "Game: insufficient balance");

        uint256 garrisonAdded = tokenAmount / INVEST_RATIO;
        resourceToken.burn(msg.sender, tokenAmount);
        t.garrison += garrisonAdded;

        emit Invested(territoryId, msg.sender, tokenAmount, garrisonAdded);
    }

    /// @dev Attack an adjacent territory. Seeded roll decides outcome.
    function attack(uint256 fromId, uint256 toId, uint256 force) external {
        _resolveAttack(msg.sender, fromId, toId, force, false);
    }

    /// @dev Player responds to active crisis with a choice (0, 1, or 2).
    function resolveCrisis(uint256 territoryId, uint8 choice) external {
        Territory storage t = territories[territoryId];
        require(t.initialized, "Game: territory not initialized");
        require(t.owner == msg.sender, "Game: not owner");
        require(t.crisisActive, "Game: no active crisis");
        require(choice <= 2, "Game: invalid choice");

        t.crisisActive = false;
        t.crisisType   = 0;
        int256 effect;

        if (choice == 0) {
            // Import Grain: pay 30 tokens, yield +2 for effect (simulated as garrison +2)
            require(resourceToken.balanceOf(msg.sender) >= 30, "Game: insufficient balance");
            resourceToken.burn(msg.sender, 30);
            t.yieldRate += 2;
            effect = 2;
        } else if (choice == 1) {
            // Raise Taxes: free, garrison -3, yield +5
            if (t.garrison >= 3) {
                t.garrison -= 3;
            } else {
                t.garrison = 0;
            }
            t.yieldRate += 5;
            effect = 5;
        } else {
            // Attack Neighbor: trigger auto-attack against territory toId = (territoryId + 1) % 16
            uint256 targetId = (territoryId + 1) % TOTAL_TERRITORIES;
            uint256 force_ = t.garrison / 2;
            if (force_ > 0 && territories[targetId].owner != msg.sender) {
                _resolveAttack(msg.sender, territoryId, targetId, force_, false);
            }
            effect = 0;
        }

        emit CrisisResolved(territoryId, msg.sender, choice, effect);
    }

    // ─── Keeper ───────────────────────────────────────────────────────────────

    /// @dev Called by backend keeper every 30 seconds.
    function tick() external onlyKeeper {
        for (uint256 i = 0; i < TOTAL_TERRITORIES; i++) {
            Territory storage t = territories[i];
            if (!t.initialized) continue;

            // Superlinear upkeep: burn from owner
            _applyUpkeep(t.owner);

            // Randomly trigger crisis (~10% per territory per tick)
            if (!t.crisisActive && t.owner != neutralFaction) {
                uint256 roll = _seededRoll(i);
                if (roll < 10) {
                    t.crisisActive = true;
                    t.crisisType   = 1; // Drought
                    emit CrisisTriggered(i, 1);
                }
            }
        }
        emit TickExecuted(block.timestamp);
    }

    /// @dev Called by neutral faction backend. Same resolution logic as attack().
    function neutralAttack(uint256 fromId, uint256 toId) external onlyNeutral {
        Territory storage from = territories[fromId];
        require(from.initialized, "Game: from not initialized");
        require(territories[toId].initialized, "Game: to not initialized");
        require(from.owner == neutralFaction, "Game: from not neutral");
        require(territories[toId].owner != neutralFaction, "Game: to is neutral");

        uint256 force = from.garrison / 2;
        if (force == 0) return;

        bool won = _resolveAttack(neutralFaction, fromId, toId, force, true);
        emit NeutralAttack(fromId, toId, won);
    }

    // ─── Internal ─────────────────────────────────────────────────────────────

    function _resolveAttack(
        address attacker,
        uint256 fromId,
        uint256 toId,
        uint256 force,
        bool    isNeutral
    ) internal returns (bool won) {
        Territory storage from = territories[fromId];
        Territory storage to   = territories[toId];

        require(from.initialized && to.initialized, "Game: uninitialized territory");
        require(from.owner == attacker, "Game: not owner of from");
        require(fromId != toId, "Game: same territory");
        require(force > 0 && force <= from.garrison, "Game: invalid force");

        // New player shield (skip for neutral)
        if (!isNeutral) {
            require(
                to.claimCount >= MIN_CLAIMS_SHIELD || to.owner == neutralFaction,
                "Game: target is shielded"
            );
            require(
                resourceToken.balanceOf(attacker) >= ATTACK_COST,
                "Game: insufficient balance for attack cost"
            );
            resourceToken.burn(attacker, ATTACK_COST);
        }

        uint256 roll = _seededRoll(toId);
        // attackPower: force * (roll+1) / 50 → range [force/50 .. force*2/50]
        uint256 attackPower = (force * (roll + 1)) / 50;

        address defender = to.owner;

        if (attackPower > to.garrison) {
            // Attacker wins: transfer NFT + update territory state
            territoryNFT.gameTransfer(defender, attacker, toId);
            to.owner    = attacker;
            to.garrison = force / 2;  // attacker installs reduced garrison
            to.lastClaim = block.timestamp;
            // Attacker spends all committed force (burned/lost in battle)
            from.garrison -= force;
            won = true;
        } else {
            // Defender wins: both sides take losses
            from.garrison -= force;                          // attacker loses all committed force
            uint256 defenderLoss = attackPower / 2;
            if (defenderLoss >= to.garrison) {
                to.garrison = 1; // keep at least 1 so territory remains functional
            } else {
                to.garrison -= defenderLoss;
            }
            won = false;
        }

        emit AttackResolved(fromId, toId, attacker, defender, roll, attackPower, won);
    }

    /// @dev Per-player upkeep; called once per tick. Superlinear cost.
    mapping(address => uint256) private _upkeepPaidAt;

    function _applyUpkeep(address owner) internal {
        if (owner == neutralFaction) return;
        if (_upkeepPaidAt[owner] == block.timestamp) return; // deduplicate within same tick
        _upkeepPaidAt[owner] = block.timestamp;

        uint256 count = _ownedCount(owner);
        if (count == 0) return;

        // superlinear: UPKEEP_BASE * count^2 / 10
        uint256 cost = (UPKEEP_BASE * count * count) / 10;
        uint256 balance = resourceToken.balanceOf(owner);
        if (balance < cost) {
            cost = balance; // burn whatever they have (can't go negative)
        }
        if (cost > 0) {
            resourceToken.burn(owner, cost);
        }
    }

    function _ownedCount(address owner) internal view returns (uint256 count) {
        for (uint256 i = 0; i < TOTAL_TERRITORIES; i++) {
            if (territories[i].owner == owner) count++;
        }
    }

    /// @dev keccak256(prevrandao, territoryId, nonce) % 100. Hackathon-grade.
    ///      Production: replace with Chainlink VRF or Pyth Entropy.
    function _seededRoll(uint256 territoryId) internal returns (uint256) {
        uint256 seed = uint256(keccak256(abi.encodePacked(
            block.prevrandao,
            territoryId,
            _nonce++
        )));
        return seed % 100;
    }
}
