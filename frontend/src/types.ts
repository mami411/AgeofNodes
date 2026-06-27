export interface Territory {
  id: number;
  owner: string;
  garrison: bigint;
  yieldRate: bigint;
  lastClaim: bigint;
  region: number;
  claimCount: bigint;
  initialized: boolean;
  crisisType: number;
  crisisActive: boolean;
}
