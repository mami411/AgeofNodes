// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/TerritoryNFT.sol";
import "../src/ResourceToken.sol";
import "../src/Game.sol";

contract DeployDominion is Script {
    function run() external {
        address keeper         = vm.envAddress("KEEPER_ADDRESS");
        address neutralFaction = vm.envAddress("NEUTRAL_ADDRESS");

        vm.startBroadcast();

        // msg.sender inside broadcast = the account from --private-key
        address deployer = msg.sender;

        TerritoryNFT nft = new TerritoryNFT(deployer);
        console.log("TerritoryNFT deployed:", address(nft));

        ResourceToken res = new ResourceToken(deployer);
        console.log("ResourceToken deployed:", address(res));

        Game game = new Game(
            address(nft),
            address(res),
            keeper,
            neutralFaction,
            deployer
        );
        console.log("Game deployed:", address(game));

        nft.setGameContract(address(game));
        console.log("TerritoryNFT.setGameContract done");

        res.setGameContract(address(game));
        console.log("ResourceToken.setGameContract done");

        game.initializeMap();
        console.log("Map initialized: 16 territories minted to neutral faction");

        vm.stopBroadcast();

        console.log("\n=== DEPLOYED ADDRESSES ===");
        console.log("TERRITORY_NFT=", address(nft));
        console.log("RESOURCE_TOKEN=", address(res));
        console.log("GAME_CONTRACT=", address(game));
    }
}
