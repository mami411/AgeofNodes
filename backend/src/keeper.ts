import { walletClient, publicClient } from './clients';
import { config } from './config';
import { GameABI } from './abis';
import { setLastTick } from './state';
import { runNeutralTurn } from './neutral';

let tickCount = 0;

async function runTick(): Promise<void> {
  tickCount++;
  console.log(`\n[Keeper] ── Tick #${tickCount} ──`);

  try {
    const hash = await walletClient.writeContract({
      address: config.gameContract,
      abi: GameABI as any,
      functionName: 'tick',
    });

    console.log(`[Keeper] tick() sent: ${hash}`);

    // Wait for receipt to confirm on-chain
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    const status = receipt.status === 'success' ? 'confirmed' : 'REVERTED';
    console.log(`[Keeper] tick() ${status} (block ${receipt.blockNumber}, gas ${receipt.gasUsed})`);

    setLastTick(Date.now());
  } catch (err) {
    // Never crash — log and continue
    console.error('[Keeper] tick() failed:', (err as Error).message.slice(0, 200));
  }

  // Neutral faction moves 15s after tick (offset to spread gas)
  setTimeout(async () => {
    await runNeutralTurn();
  }, 15_000);
}

export function startKeeper(): void {
  console.log(`[Keeper] Starting — interval ${config.tickIntervalMs}ms`);
  runTick(); // immediate first tick
  setInterval(runTick, config.tickIntervalMs);
}
