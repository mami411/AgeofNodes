import { defineChain } from 'viem';

export const monadTestnet = defineChain({
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://testnet-rpc.monad.xyz'] },
  },
  blockExplorers: {
    default: { name: 'MonadExplorer', url: 'https://testnet.monadexplorer.com' },
  },
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 0,
    },
  },
  testnet: true,
});

export const CONTRACTS = {
  game:         '0x2C71F28340267F36180a9F3e5c7f1e6EfaB55815' as `0x${string}`,
  territoryNFT: '0x7097ed0d9e52D7E7c532c1A31BE88AA1645B506a' as `0x${string}`,
  resourceToken:'0x680e67D13fa96DA8179656d0ac16292DaAbE2575' as `0x${string}`,
} as const;

export const BACKEND_URL = 'http://localhost:3001';
export const TOTAL_TERRITORIES = 16;
