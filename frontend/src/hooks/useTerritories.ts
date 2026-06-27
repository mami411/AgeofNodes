import { useReadContracts } from 'wagmi';
import { CONTRACTS, TOTAL_TERRITORIES } from '../config';
import { GameABI } from '../abis';
import type { Territory } from '../types';

export function useTerritories() {
  const contracts = Array.from({ length: TOTAL_TERRITORIES }, (_, i) => ({
    address: CONTRACTS.game,
    abi: GameABI,
    functionName: 'territories' as const,
    args: [BigInt(i)] as const,
  }));

  const { data, isLoading, refetch } = useReadContracts({
    contracts,
    query: { refetchInterval: 10_000 },
  });

  const territories: Territory[] = (data ?? []).map((r, i) => {
    if (r.status !== 'success' || !r.result) {
      return { id: i, owner: '', garrison: 0n, yieldRate: 0n, lastClaim: 0n, region: 0, claimCount: 0n, initialized: false, crisisType: 0, crisisActive: false };
    }
    // viem returns a plain array (Array.isArray=true, keys=['0'..'8']) — positional access only
    const t = r.result as readonly [string, bigint, bigint, bigint, number, bigint, boolean, number, boolean];
    return {
      id:          i,
      owner:       (t[0] ?? '').toLowerCase(), // normalize to lowercase at source
      garrison:    t[1] ?? 0n,
      yieldRate:   t[2] ?? 0n,
      lastClaim:   t[3] ?? 0n,
      region:      t[4] ?? 0,
      claimCount:  t[5] ?? 0n,
      initialized: t[6] ?? false,
      crisisType:  t[7] ?? 0,
      crisisActive:t[8] ?? false,
    };
  });

  return { territories, isLoading, refetch };
}
