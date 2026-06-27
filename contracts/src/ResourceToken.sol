// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @dev Invariant: only Game contract can mint or burn. Deployer cannot.
contract ResourceToken is ERC20, Ownable {
    address public gameContract;

    modifier onlyGame() {
        require(msg.sender == gameContract, "ResourceToken: caller is not Game");
        _;
    }

    constructor(address initialOwner)
        ERC20("DOMINION Resource", "RES")
        Ownable(initialOwner)
    {}

    function setGameContract(address _game) external onlyOwner {
        require(_game != address(0), "ResourceToken: zero address");
        gameContract = _game;
    }

    /// @dev Yield payout and test setup — Game only.
    function mint(address to, uint256 amount) external onlyGame {
        _mint(to, amount);
    }

    /// @dev Upkeep, invest cost, attack cost — Game only.
    function burn(address from, uint256 amount) external onlyGame {
        _burn(from, amount);
    }
}
