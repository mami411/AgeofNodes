// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract TerritoryNFT is ERC721, Ownable {
    address public gameContract;

    modifier onlyGame() {
        require(msg.sender == gameContract, "TerritoryNFT: caller is not Game");
        _;
    }

    constructor(address initialOwner)
        ERC721("DOMINION Territory", "DTRR")
        Ownable(initialOwner)
    {}

    function setGameContract(address _game) external onlyOwner {
        require(_game != address(0), "TerritoryNFT: zero address");
        gameContract = _game;
    }

    /// @dev Called by Game.initializeMap() only — no public minting ever.
    function mint(address to, uint256 tokenId) external onlyGame {
        _safeMint(to, tokenId);
    }

    /// @dev Game calls this during conquest — transfers NFT between players.
    function gameTransfer(address from, address to, uint256 tokenId) external onlyGame {
        _transfer(from, to, tokenId);
    }
}
