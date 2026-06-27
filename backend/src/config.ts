import * as fs from 'fs';
import * as path from 'path';

// Load .env from project root
const envPath = path.resolve(__dirname, '../../.env');
const lines = fs.readFileSync(envPath, 'utf8').split('\n');
for (const line of lines) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) continue;
  const idx = trimmed.indexOf('=');
  if (idx > 0) {
    const k = trimmed.slice(0, idx).trim();
    const v = trimmed.slice(idx + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

function required(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Missing env var: ${key}`);
  return v;
}

const rawKey = required('PRIVATE_KEY');

export const config = {
  rpcUrl:          required('MONAD_RPC_URL'),
  privateKey:      (rawKey.startsWith('0x') ? rawKey : `0x${rawKey}`) as `0x${string}`,
  keeperAddress:   required('KEEPER_ADDRESS') as `0x${string}`,
  neutralAddress:  required('NEUTRAL_ADDRESS') as `0x${string}`,
  gameContract:    required('GAME_CONTRACT') as `0x${string}`,
  territoryNFT:    required('TERRITORY_NFT') as `0x${string}`,
  resourceToken:   required('RESOURCE_TOKEN') as `0x${string}`,
  anthropicKey:    process.env['ANTHROPIC_API_KEY'] ?? '',
  port:            parseInt(process.env['PORT'] ?? '3001', 10),
  tickIntervalMs:  parseInt(process.env['TICK_INTERVAL_MS'] ?? '30000', 10),
};
