import { useReadContract } from 'wagmi';
import { CONTRACTS } from '../config';
import { ResourceTokenABI } from '../abis';

export function useResourceBalance(address?: string) {
  const { data } = useReadContract({
    address: CONTRACTS.resourceToken,
    abi: ResourceTokenABI,
    functionName: 'balanceOf',
    args: [address as `0x${string}`],
    query: {
      enabled: !!address,
      refetchInterval: 8_000,
    },
  });
  return (data as bigint | undefined) ?? 0n;
}
