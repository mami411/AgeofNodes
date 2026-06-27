import { publicClient, walletClient } from './clients';
import { config } from './config';
import { GameABI } from './abis';
import { generateNarration } from './narration';

interface TerritoryState {
  id: number;
  owner: string;
  garrison: bigint;
  yieldRate: bigint;
  initialized: boolean;
}

async function readAllTerritories(): Promise<TerritoryState[]> {
  // Monad testnet doesn't have Multicall3 — read sequentially in batches
  const out: TerritoryState[] = [];
  for (let i = 0; i < 16; i++) {
    try {
      const t = await publicClient.readContract({
        address: config.gameContract,
        abi: GameABI as any,
        functionName: 'territories',
        args: [BigInt(i)],
      }) as any;
      out.push({
        id:          i,
        owner:       t[0] as string,
        garrison:    t[1] as bigint,
        yieldRate:   t[2] as bigint,
        initialized: t[6] as boolean,
      });
    } catch {
      // skip on read error
    }
  }
  return out;
}

export async function runNeutralTurn(): Promise<void> {
  try {
    const territories = await readAllTerritories();
    const neutral = config.neutralAddress.toLowerCase();

    const neutralOwned = territories.filter(
      t => t.owner.toLowerCase() === neutral && t.garrison > 0n,
    );
    const playerOwned = territories.filter(
      t => t.initialized && t.owner.toLowerCase() !== neutral,
    );

    if (neutralOwned.length === 0 || playerOwned.length === 0) return;

    // Base 30% attack probability per cycle
    if (Math.random() > 0.3) {
      console.log('[Neutral] Skipped this cycle (30% gate)');
      return;
    }

    // Pick weakest player territory (lowest garrison/yieldRate ratio)
    const target = [...playerOwned].sort((a, b) => {
      const ra = a.yieldRate > 0n ? Number(a.garrison) / Number(a.yieldRate) : 999;
      const rb = b.yieldRate > 0n ? Number(b.garrison) / Number(b.yieldRate) : 999;
      return ra - rb;
    })[0];

    // Pick neutral attacker with enough garrison
    const attacker = neutralOwned.find(t => t.garrison >= 4n);
    if (!attacker) {
      console.log('[Neutral] No attacker with sufficient garrison');
      return;
    }

    console.log(`[Neutral] Attacking territory ${target.id} from ${attacker.id}`);

    const hash = await walletClient.writeContract({
      address: config.gameContract,
      abi: GameABI as any,
      functionName: 'neutralAttack',
      args: [BigInt(attacker.id), BigInt(target.id)],
    });

    console.log(`[Neutral] neutralAttack tx: ${hash}`);

    // Narrate asynchronously — don't block
    generateNarration('neutral_attack', {
      fromId: attacker.id,
      toId: target.id,
      attackerGarrison: attacker.garrison.toString(),
      targetGarrison: target.garrison.toString(),
    }).catch(() => {});
  } catch (err) {
    console.error('[Neutral] Error in neutral turn:', (err as Error).message);
  }
}
