import { useState } from 'react';
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { CONTRACTS } from '../config';
import { GameABI } from '../abis';
import type { Territory } from '../types';
import { ownerType } from './MapGrid';

interface Props {
  territory: Territory | null;
  isOwner: boolean;
  territories: Territory[];
  playerAddress?: string;
  balance: bigint;
  onTxSent: () => void;
}

export function ActionBar({ territory, isOwner, territories, playerAddress, balance, onTxSent }: Props) {
  const [investAmount, setInvestAmount] = useState('5');
  const [attackFrom, setAttackFrom] = useState('');
  const [attackForce, setAttackForce] = useState('1');
  const [crisisChoice, setCrisisChoice] = useState<0 | 1 | 2>(0);
  const [lastAction, setLastAction] = useState('');

  const { writeContract, data: txHash, isPending, reset: _resetTx } = useWriteContract();
  function reset() { _resetTx(); setLastAction(''); }
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  if (isSuccess) { onTxSent(); }

  if (!territory) {
    return (
      <div className="action-bar empty-bar">
        <div className="placeholder-icon">🗺</div>
        <p className="placeholder">Click a territory on the map to select it</p>
      </div>
    );
  }

  const busy = isPending || isConfirming;
  const type = ownerType(territory.owner, playerAddress);

  const myTerritories = territories.filter(
    t => playerAddress && t.owner.toLowerCase() === playerAddress.toLowerCase()
  );

  const investAmt = Math.max(5, Number(investAmount) || 5);
  const garrisonGain = Math.floor(investAmt / 5);
  const canInvest = BigInt(investAmt) <= balance;

  const selectedAttacker = myTerritories.find(t => t.id.toString() === attackFrom);
  const maxForce = selectedAttacker ? Number(selectedAttacker.garrison) : 0;

  const ownerLabel =
    type === 'neutral' ? '~ Neutral' :
    type === 'mine'    ? '★ Yours'  :
    `✗ ${territory.owner.slice(0, 8)}…`;

  const ownerClass =
    type === 'neutral' ? 'badge-neutral' :
    type === 'mine'    ? 'badge-mine'    : 'badge-enemy';

  return (
    <div className="action-bar">
      {/* Territory header */}
      <div className="action-header">
        <h3 className="action-title">Territory #{territory.id}</h3>
        <span className={`owner-badge ${ownerClass}`}>{ownerLabel}</span>
      </div>

      {/* Stats grid */}
      <div className="stats-grid">
        <div className="stat-block">
          <span className="stat-label">Garrison</span>
          <span className="stat-big">⚔ {territory.garrison.toString()}</span>
          <span className="stat-sub">defensive strength</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Yield</span>
          <span className="stat-big">⛏ {territory.yieldRate.toString()}</span>
          <span className="stat-sub">RES per 30s tick</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Region</span>
          <span className="stat-big">🌍 {territory.region}</span>
          <span className="stat-sub">of 4 (Monad shard)</span>
        </div>
        <div className="stat-block">
          <span className="stat-label">Claims</span>
          <span className="stat-big">📜 {territory.claimCount.toString()}</span>
          <span className="stat-sub">shield after 3</span>
        </div>
      </div>

      {territory.crisisActive && (
        <div className="crisis-banner">
          ⚠ <strong>Drought Crisis</strong> — choose a response below
        </div>
      )}

      {/* ── OWNER ACTIONS ── */}
      {isOwner && (
        <>
          <hr className="divider" />
          <div className="action-section">
            <div className="action-section-title">Your Territory Actions</div>

            {/* Claim */}
            <button
              className="btn btn-primary btn-full"
              disabled={busy}
              onClick={() => {
                setLastAction(`Claimed yield from Territory #${territory.id}`);
                writeContract({ address: CONTRACTS.game, abi: GameABI, functionName: 'claim', args: [BigInt(territory.id)] });
              }}
            >
              {busy ? '⏳ Waiting…' : '💰 Claim Yield'}
            </button>
            <p className="action-hint">Collects RES accrued since last claim</p>

            {/* Invest */}
            <div className="invest-row">
              <div className="invest-inputs">
                <label className="invest-label">Burn RES →</label>
                <input
                  type="number" min="5" step="5"
                  value={investAmount}
                  onChange={e => setInvestAmount(e.target.value)}
                  className="input-sm"
                />
                <span className="invest-arrow">→</span>
                <span className="invest-result">+{garrisonGain} ⚔ garrison</span>
              </div>
              <button
                className="btn btn-secondary btn-full"
                disabled={busy || !canInvest || garrisonGain === 0}
                onClick={() => {
                  setLastAction(`Invested ${investAmt} RES on Territory #${territory.id} → +${garrisonGain} garrison`);
                  writeContract({ address: CONTRACTS.game, abi: GameABI, functionName: 'invest', args: [BigInt(territory.id), BigInt(investAmt)] });
                }}
              >
                {!canInvest ? `Need ${investAmt} RES (have ${balance.toString()})` : `Invest ${investAmt} RES`}
              </button>
            </div>
            <p className="action-hint">5 RES burned = +1 garrison · needs {investAmt} RES in wallet</p>
          </div>
        </>
      )}

      {/* ── CRISIS RESOLVE ── */}
      {isOwner && territory.crisisActive && (
        <>
          <hr className="divider" />
          <div className="action-section">
            <div className="action-section-title">⚠ Resolve Drought Crisis</div>
            <div className="crisis-choices">
              {([
                { v: 0 as const, label: 'Import Grain',     cost: '−30 RES',     gain: '+2 yield/tick' },
                { v: 1 as const, label: 'Raise Taxes',      cost: '−3 garrison',  gain: '+5 yield/tick' },
                { v: 2 as const, label: 'Attack Neighbor',  cost: 'free',          gain: `→ auto-attack #${(territory.id + 1) % 16}` },
              ]).map(opt => (
                <label key={opt.v} className={`crisis-option ${crisisChoice === opt.v ? 'active' : ''}`}>
                  <input type="radio" name="crisis" value={opt.v}
                    checked={crisisChoice === opt.v}
                    onChange={() => setCrisisChoice(opt.v)} />
                  <div>
                    <strong>{opt.label}</strong>
                    <span className="crisis-cost">{opt.cost}</span>
                    <span className="crisis-gain">{opt.gain}</span>
                  </div>
                </label>
              ))}
            </div>
            <button
              className="btn btn-warn btn-full"
              disabled={busy}
              onClick={() => {
                setLastAction(`Resolved crisis on Territory #${territory.id}`);
                writeContract({ address: CONTRACTS.game, abi: GameABI, functionName: 'resolveCrisis', args: [BigInt(territory.id), crisisChoice] });
              }}
            >
              Confirm Crisis Choice
            </button>
          </div>
        </>
      )}

      {/* ── ATTACK (enemy/neutral territory) ── */}
      {!isOwner && myTerritories.length > 0 && (
        <>
          <hr className="divider" />
          <div className="action-section">
            <div className="action-section-title">⚔ Attack This Territory</div>
            <div className="attack-row">
              <div className="attack-from">
                <label className="invest-label">From</label>
                <select className="input-sm" value={attackFrom} onChange={e => setAttackFrom(e.target.value)}>
                  <option value="">Pick attacker…</option>
                  {myTerritories.map(t => (
                    <option key={t.id} value={t.id}>
                      #{t.id} · ⚔{t.garrison.toString()} garrison
                    </option>
                  ))}
                </select>
              </div>
              <div className="attack-force">
                <label className="invest-label">Force</label>
                <input
                  type="number" min="1" max={maxForce}
                  value={attackForce}
                  onChange={e => setAttackForce(e.target.value)}
                  className="input-sm"
                  placeholder="1"
                />
              </div>
            </div>
            {selectedAttacker && (
              <p className="action-hint">
                Max force: {maxForce} (attacker's garrison) · defending: ⚔{territory.garrison.toString()}
              </p>
            )}
            <button
              className="btn btn-danger btn-full"
              disabled={busy || !attackFrom || !attackForce || balance < 20n}
              onClick={() => {
                setLastAction(`Attacked Territory #${territory.id} from #${attackFrom} — see Chronicle for outcome`);
                writeContract({ address: CONTRACTS.game, abi: GameABI, functionName: 'attack', args: [BigInt(attackFrom), BigInt(territory.id), BigInt(attackForce)] });
              }}
            >
              {balance < 20n
                ? `Need 20 RES to attack (have ${balance.toString()})`
                : `⚔ Attack #${territory.id} — costs 20 RES`}
            </button>
            <p className="action-hint">Win = NFT transfers to you · Outcome: on-chain seeded roll</p>
          </div>
        </>
      )}

      {!isOwner && myTerritories.length === 0 && (
        <p className="action-hint" style={{ marginTop: 12 }}>
          Claim a starter territory first to be able to attack.
        </p>
      )}

      {/* TX status */}
      {txHash && (
        <div className={`tx-status ${isSuccess ? 'success' : isConfirming ? 'pending' : ''}`}>
          {isConfirming && <span>⏳ Confirming on Monad…</span>}
          {isSuccess && (
            <span>
              ✓ {lastAction || 'Transaction confirmed'}{' — '}
              <a href={`https://testnet.monadexplorer.com/tx/${txHash}`} target="_blank" rel="noreferrer">
                View on Explorer ↗
              </a>
              <button className="btn-link" onClick={reset}> · Dismiss</button>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
