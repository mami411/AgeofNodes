import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract } from 'wagmi';
import { useState, useEffect } from 'react';
import { CONTRACTS } from './config';
import { GameABI } from './abis';
import { useTerritories } from './hooks/useTerritories';
import { useResourceBalance } from './hooks/useResourceBalance';
import { MapGrid } from './components/MapGrid';
import { ActionBar } from './components/ActionBar';
import { StoryFeed } from './components/StoryFeed';
import './App.css';

const NEUTRAL_ADDR = '0xb0f7ed5471c6Ef61d708F465be44Fd45001d1Fa5';

export default function App() {
  const { address, isConnected, chain } = useAccount();
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { territories, isLoading, refetch } = useTerritories();
  const balance = useResourceBalance(address);

  // Auto-select first owned territory when territories load
  useEffect(() => {
    if (territories.length > 0 && selectedId === null && address) {
      const firstMine = territories.find(t => t.owner.toLowerCase() === address.toLowerCase());
      if (firstMine) setSelectedId(firstMine.id);
    }
  }, [territories, address, selectedId]);

  const { data: alreadyStarted } = useReadContract({
    address: CONTRACTS.game,
    abi: GameABI,
    functionName: 'hasStarted',
    args: [address as `0x${string}`],
    query: { enabled: !!address, refetchInterval: 8_000 },
  });

  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const wrongNetwork = isConnected && chain?.id !== 10143;

  function handleClaimStarter(territoryId: number) {
    writeContract({
      address: CONTRACTS.game,
      abi: GameABI,
      functionName: 'claimStarter',
      args: [BigInt(territoryId)],
    });
  }

  const firstNeutral = territories.find(
    t => t.owner.toLowerCase() === NEUTRAL_ADDR.toLowerCase()
  );
  const myCount = territories.filter(
    t => address && t.owner.toLowerCase() === address.toLowerCase()
  ).length;

  const selectedTerritory = selectedId !== null ? territories[selectedId] ?? null : null;
  const isOwnedByMe = selectedTerritory?.owner.toLowerCase() === address?.toLowerCase();

  return (
    <div className="app">
      {/* ── HEADER ── */}
      <header className="header">
        <div className="header-left">
          <div>
            <h1 className="title">Age of Nodes</h1>
            <p className="tagline">On-chain conquest — every territory is an NFT · conquest = ownership transfer on Monad</p>
          </div>
        </div>
        <div className="header-right">
          {isConnected && (
            <div className="balance-chip" title="Your RES token balance">
              <span className="balance-icon">⛏</span>
              <span>{balance.toString()} RES</span>
              {myCount > 0 && <span className="territory-count">· {myCount} territory</span>}
            </div>
          )}
          <ConnectButton chainStatus="icon" showBalance={false} />
        </div>
      </header>

      {/* ── BANNERS ── */}
      {wrongNetwork && (
        <div className="banner banner-warn">
          ⚠ Wrong network — switch to <strong>Monad Testnet</strong> (Chain ID: 10143, RPC: testnet-rpc.monad.xyz) in MetaMask
        </div>
      )}

      {isConnected && !wrongNetwork && alreadyStarted === false && firstNeutral && myCount === 0 && (
        <div className="banner banner-info">
          <span>👋 <strong>New commander!</strong> Claim your first territory for free to start playing.</span>
          <button
            className="btn btn-primary btn-sm"
            disabled={isPending || isConfirming}
            onClick={() => handleClaimStarter(firstNeutral.id)}
          >
            {isPending ? 'Confirm in MetaMask…' : isConfirming ? 'Confirming…' : `⚑ Claim Territory #${firstNeutral.id} (free)`}
          </button>
          {isSuccess && txHash && (
            <span className="tx-success">
              ✓ <a href={`https://testnet.monadexplorer.com/tx/${txHash}`} target="_blank" rel="noreferrer">
                View tx ↗
              </a>
            </span>
          )}
        </div>
      )}

      {isSuccess && txHash && alreadyStarted !== false && (
        <div className="banner banner-success">
          ✓ Transaction confirmed —{' '}
          <a href={`https://testnet.monadexplorer.com/tx/${txHash}`} target="_blank" rel="noreferrer">
            View on Monad Explorer ↗
          </a>
          <button className="btn-link" style={{ marginLeft: 12 }} onClick={reset}>Dismiss</button>
        </div>
      )}

      {/* ── MAIN ── */}
      <main className="main">
        {/* Left: map */}
        <section className="map-section">
          <div className="section-header">
            <h2 className="section-title">Territory Map — 4×4 Grid</h2>
            <span className="section-meta">
              Monad Testnet · Chain 10143 · Refreshes every 10s
            </span>
          </div>

          {isLoading ? (
            <div className="loading">
              <span className="loading-dot" />
              Reading chain state from Monad Testnet…
            </div>
          ) : (
            <MapGrid
              territories={territories}
              selectedId={selectedId}
              playerAddress={address}
              onSelect={setSelectedId}
            />
          )}
        </section>

        {/* Right: action panel + story feed */}
        <aside className="sidebar">
          <ActionBar
            territory={selectedTerritory}
            isOwner={isOwnedByMe}
            territories={territories}
            playerAddress={address}
            balance={balance}
            onTxSent={() => setTimeout(() => refetch(), 3000)}
          />
          <StoryFeed />
        </aside>
      </main>
    </div>
  );
}
