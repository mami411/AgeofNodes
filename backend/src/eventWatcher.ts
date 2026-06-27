import { publicClient } from './clients';
import { config } from './config';
import { GameABI } from './abis';
import { generateNarration } from './narration';

export function startEventWatcher(): void {
  // Watch AttackResolved
  publicClient.watchContractEvent({
    address: config.gameContract,
    abi: GameABI as any,
    eventName: 'AttackResolved',
    onLogs: (logs) => {
      for (const log of logs) {
        const args = (log as any).args ?? {};
        console.log(`[Event] AttackResolved: from=${args.fromId} to=${args.toId} won=${args.won} roll=${args.roll}`);
        generateNarration('attack', {
          fromId:      args.fromId?.toString(),
          toId:        args.toId?.toString(),
          attacker:    args.attacker,
          defender:    args.defender,
          roll:        args.roll?.toString(),
          attackPower: args.attackPower?.toString(),
          won:         args.won,
        }).catch(() => {});
      }
    },
    onError: (err) => console.error('[EventWatcher] AttackResolved error:', err.message),
  });

  // Watch NeutralAttack
  publicClient.watchContractEvent({
    address: config.gameContract,
    abi: GameABI as any,
    eventName: 'NeutralAttack',
    onLogs: (logs) => {
      for (const log of logs) {
        const args = (log as any).args ?? {};
        console.log(`[Event] NeutralAttack: from=${args.fromId} to=${args.toId} won=${args.won}`);
        generateNarration('neutral_attack', {
          fromId: args.fromId?.toString(),
          toId:   args.toId?.toString(),
          won:    args.won,
        }).catch(() => {});
      }
    },
    onError: (err) => console.error('[EventWatcher] NeutralAttack error:', err.message),
  });

  // Watch CrisisTriggered
  publicClient.watchContractEvent({
    address: config.gameContract,
    abi: GameABI as any,
    eventName: 'CrisisTriggered',
    onLogs: (logs) => {
      for (const log of logs) {
        const args = (log as any).args ?? {};
        console.log(`[Event] CrisisTriggered: territory=${args.territoryId} type=${args.crisisType}`);
        generateNarration('crisis_triggered', {
          territoryId: args.territoryId?.toString(),
          crisisType:  args.crisisType,
        }).catch(() => {});
      }
    },
    onError: (err) => console.error('[EventWatcher] CrisisTriggered error:', err.message),
  });

  // Watch CrisisResolved
  publicClient.watchContractEvent({
    address: config.gameContract,
    abi: GameABI as any,
    eventName: 'CrisisResolved',
    onLogs: (logs) => {
      for (const log of logs) {
        const args = (log as any).args ?? {};
        console.log(`[Event] CrisisResolved: territory=${args.territoryId} choice=${args.choice}`);
        generateNarration('crisis_resolved', {
          territoryId: args.territoryId?.toString(),
          choice:      args.choice,
          effect:      args.effect?.toString(),
        }).catch(() => {});
      }
    },
    onError: (err) => console.error('[EventWatcher] CrisisResolved error:', err.message),
  });

  // Watch ResourceClaimed
  publicClient.watchContractEvent({
    address: config.gameContract,
    abi: GameABI as any,
    eventName: 'ResourceClaimed',
    onLogs: (logs) => {
      for (const log of logs) {
        const args = (log as any).args ?? {};
        console.log(`[Event] ResourceClaimed: territory=${args.territoryId} amount=${args.amount}`);
        generateNarration('claim', {
          territoryId: args.territoryId?.toString(),
          owner:       args.owner,
          amount:      args.amount?.toString(),
        }).catch(() => {});
      }
    },
    onError: (err) => console.error('[EventWatcher] ResourceClaimed error:', err.message),
  });

  console.log('[EventWatcher] Watching 5 events on Game contract');
}
