import { config } from './config';
import { startKeeper } from './keeper';
import { startEventWatcher } from './eventWatcher';
import { startServer } from './server';

console.log('=== DOMINION Backend ===');
console.log(`Chain:    Monad Testnet (10143)`);
console.log(`RPC:      ${config.rpcUrl}`);
console.log(`Game:     ${config.gameContract}`);
console.log(`Keeper:   ${config.keeperAddress}`);
console.log(`Neutral:  ${config.neutralAddress}`);
console.log(`Interval: ${config.tickIntervalMs}ms`);
console.log('========================\n');

startServer();
startEventWatcher();
startKeeper();
