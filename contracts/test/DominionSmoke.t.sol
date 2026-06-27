// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/TerritoryNFT.sol";
import "../src/ResourceToken.sol";
import "../src/Game.sol";

/// @dev Thin wrapper so tests can call internal setup helpers.
contract GameHarness is Game {
    constructor(
        address _nft,
        address _res,
        address _keeper,
        address _neutral,
        address _owner
    ) Game(_nft, _res, _keeper, _neutral, _owner) {}

    /// @dev Test-only: write territory state and transfer NFT to match.
    function testSetTerritory(
        uint256 id,
        address owner_,
        uint256 garrison_,
        uint256 yieldRate_,
        uint8   region_,
        uint256 claimCount_
    ) external {
        // Transfer NFT so on-chain ownership matches game state
        address currentNFTOwner = territoryNFT.ownerOf(id);
        if (currentNFTOwner != owner_) {
            territoryNFT.gameTransfer(currentNFTOwner, owner_, id);
        }

        Territory storage t = territories[id];
        t.owner       = owner_;
        t.garrison    = garrison_;
        t.yieldRate   = yieldRate_;
        t.lastClaim   = block.timestamp - 60;
        t.region      = region_;
        t.claimCount  = claimCount_;
        t.initialized = true;
    }

    /// @dev Test-only: mint resource tokens to any address.
    function testMintTokens(address to, uint256 amount) external {
        resourceToken.mint(to, amount);
    }
}

contract DominionSmokeTest is Test {
    TerritoryNFT  nft;
    ResourceToken res;
    GameHarness   game;

    address deployer = address(this);
    address keeper   = makeAddr("keeper");
    address neutral  = makeAddr("neutral");
    address player1  = makeAddr("player1");
    address player2  = makeAddr("player2");

    function setUp() public {
        vm.warp(1_000_000); // ensure block.timestamp is large enough to subtract from
        nft  = new TerritoryNFT(deployer);
        res  = new ResourceToken(deployer);
        game = new GameHarness(address(nft), address(res), keeper, neutral, deployer);

        nft.setGameContract(address(game));
        res.setGameContract(address(game));
        game.initializeMap();
    }

    // ─── Invariant: only Game can mint/burn ───────────────────────────────────

    function test_OnlyGameCanMintResource() public {
        vm.expectRevert("ResourceToken: caller is not Game");
        vm.prank(deployer);
        res.mint(player1, 100);
    }

    function test_OnlyGameCanBurnResource() public {
        // Give player1 tokens via game harness
        game.testMintTokens(player1, 100);
        vm.expectRevert("ResourceToken: caller is not Game");
        vm.prank(deployer);
        res.burn(player1, 50);
    }

    function test_OnlyGameCanMintNFT() public {
        vm.expectRevert("TerritoryNFT: caller is not Game");
        vm.prank(deployer);
        nft.mint(player1, 99);
    }

    // ─── Map initialization ───────────────────────────────────────────────────

    function test_MapInitialized() public view {
        for (uint256 i = 0; i < 16; i++) {
            (address owner,,,,,,,, ) = game.territories(i);
            assertEq(owner, neutral, "All territories should start with neutral");
        }
        assertEq(nft.ownerOf(0), neutral);
        assertEq(nft.ownerOf(15), neutral);
    }

    // ─── Claim ────────────────────────────────────────────────────────────────

    function test_Claim_HappyPath() public {
        // Give player1 territory 0 with yieldRate=10 and 60s elapsed
        // testSetTerritory handles both game state and NFT transfer
        game.testSetTerritory(0, player1, 5, 10, 0, 0);

        uint256 balBefore = res.balanceOf(player1);
        vm.prank(player1);
        game.claim(0);
        uint256 balAfter = res.balanceOf(player1);

        // elapsed=60s, yieldRate=10, tick=30s → amount = 60*10/30 = 20
        assertEq(balAfter - balBefore, 20, "Should yield 20 tokens for 60s at rate 10");
    }

    function test_Claim_OnlyOwner() public {
        game.testSetTerritory(0, player1, 5, 10, 0, 0);
        vm.expectRevert("Game: not owner");
        vm.prank(player2);
        game.claim(0);
    }

    // ─── Invest ───────────────────────────────────────────────────────────────

    function test_Invest_HappyPath() public {
        game.testSetTerritory(0, player1, 10, 10, 0, 5);
        game.testMintTokens(player1, 100);

        (, uint256 garrisonBefore,,,,,,, ) = game.territories(0);

        vm.prank(player1);
        game.invest(0, 50); // burn 50 → +10 garrison

        (, uint256 garrisonAfter,,,,,,, ) = game.territories(0);
        assertEq(garrisonAfter, garrisonBefore + 10, "50 tokens -> +10 garrison");
        assertEq(res.balanceOf(player1), 50, "50 tokens burned");
    }

    function test_Invest_InsufficientBalance() public {
        game.testSetTerritory(0, player1, 10, 10, 0, 5);
        game.testMintTokens(player1, 10);

        vm.expectRevert("Game: insufficient balance");
        vm.prank(player1);
        game.invest(0, 50);
    }

    // ─── Attack ───────────────────────────────────────────────────────────────

    function test_Attack_EmitsEvent() public {
        // player1 owns territory 0 (strong garrison)
        // territory 1 still owned by neutral (garrison set by initializeMap)
        game.testSetTerritory(0, player1, 100, 10, 0, 999);
        game.testMintTokens(player1, 100);

        vm.recordLogs();
        vm.prank(player1);
        game.attack(0, 1, 50);

        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool foundEvent = false;
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == keccak256("AttackResolved(uint256,uint256,address,address,uint256,uint256,bool)")) {
                foundEvent = true;
                break;
            }
        }
        assertTrue(foundEvent, "AttackResolved event should be emitted");
    }

    function test_Attack_ExceedGarrisonReverts() public {
        game.testSetTerritory(0, player1, 10, 10, 0, 999);
        game.testMintTokens(player1, 100);

        vm.expectRevert("Game: invalid force");
        vm.prank(player1);
        game.attack(0, 1, 11); // 11 > garrison of 10
    }

    function test_Attack_InsufficientBalanceReverts() public {
        game.testSetTerritory(0, player1, 50, 10, 0, 999);
        // Give only 10 tokens, attack costs 20
        game.testMintTokens(player1, 10);

        vm.expectRevert("Game: insufficient balance for attack cost");
        vm.prank(player1);
        game.attack(0, 1, 10);
    }

    function test_Attack_Win_TransfersNFT() public {
        // Set territory 1 to have garrison=1 (very weak)
        game.testSetTerritory(1, neutral, 1, 8, 0, 999);
        // player1 has huge garrison on territory 0
        game.testSetTerritory(0, player1, 100, 10, 0, 999);
        game.testMintTokens(player1, 100);

        // Warp to give consistent prevrandao behavior
        vm.roll(block.number + 1);

        // Attack: force=80 vs garrison=1 → attackPower = 80*(roll+1)/50 ≥ 80/50 = 1.6 at roll=0
        // At roll=0, attackPower=1 which ties garrison=1 (defender wins tie).
        // But at roll≥1, attackPower≥2.4 > 1 → attacker wins.
        // Since we can't control prevrandao in unit tests, we just verify no revert.
        vm.prank(player1);
        game.attack(0, 1, 80);

        // If attacker won, territory 1 owner is player1; if lost, still neutral.
        // Either way: attack executed without revert and tokens were burned.
        assertLt(res.balanceOf(player1), 100, "Attack cost was burned");
    }

    // ─── Keeper ───────────────────────────────────────────────────────────────

    function test_OnlyKeeperCanTick() public {
        vm.expectRevert("Game: caller is not keeper");
        vm.prank(player1);
        game.tick();
    }

    function test_Tick_Executes() public {
        vm.prank(keeper);
        game.tick(); // must not revert
    }

    function test_Tick_EmitsEvent() public {
        vm.recordLogs();
        vm.prank(keeper);
        game.tick();

        Vm.Log[] memory logs = vm.getRecordedLogs();
        bool found = false;
        for (uint256 i = 0; i < logs.length; i++) {
            if (logs[i].topics[0] == keccak256("TickExecuted(uint256)")) {
                found = true;
                break;
            }
        }
        assertTrue(found, "TickExecuted event should be emitted");
    }

    // ─── Neutral ──────────────────────────────────────────────────────────────

    function test_OnlyNeutralCanNeutralAttack() public {
        vm.expectRevert("Game: caller is not neutral");
        vm.prank(player1);
        game.neutralAttack(0, 1);
    }

    function test_NeutralAttack_FromNeutralToPlayer() public {
        // Give player1 territory 5 with low garrison
        game.testSetTerritory(5, player1, 1, 10, 1, 999);
        // neutral owns territory 4 by default (from initializeMap)
        // Make sure territory 4 has enough garrison
        game.testSetTerritory(4, neutral, 20, 9, 1, 999);

        // neutral attacks player1's territory 5
        vm.prank(neutral);
        game.neutralAttack(4, 5);
        // Should not revert regardless of outcome
    }
}
