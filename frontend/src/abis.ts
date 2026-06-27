export const GameABI = [
  { name: 'TOTAL_TERRITORIES', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'ATTACK_COST',       type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'INVEST_RATIO',      type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'MIN_CLAIMS_SHIELD', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { name: 'neutralFaction',    type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'address' }] },
  { name: 'hasStarted',        type: 'function', stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'bool' }]
  },
  {
    name: 'territories', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'id', type: 'uint256' }],
    outputs: [
      { name: 'owner',        type: 'address' },
      { name: 'garrison',     type: 'uint256' },
      { name: 'yieldRate',    type: 'uint256' },
      { name: 'lastClaim',    type: 'uint256' },
      { name: 'region',       type: 'uint8'   },
      { name: 'claimCount',   type: 'uint256' },
      { name: 'initialized',  type: 'bool'    },
      { name: 'crisisType',   type: 'uint8'   },
      { name: 'crisisActive', type: 'bool'    },
    ],
  },
  // Write functions
  { name: 'claimStarter', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'territoryId', type: 'uint256' }], outputs: [] },
  { name: 'claim',  type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'territoryId', type: 'uint256' }], outputs: [] },
  { name: 'invest', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'territoryId', type: 'uint256' }, { name: 'tokenAmount', type: 'uint256' }], outputs: [] },
  { name: 'attack', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'fromId', type: 'uint256' }, { name: 'toId', type: 'uint256' }, { name: 'force', type: 'uint256' }], outputs: [] },
  { name: 'resolveCrisis', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: 'territoryId', type: 'uint256' }, { name: 'choice', type: 'uint8' }], outputs: [] },
  // Events
  { name: 'ResourceClaimed',  type: 'event', inputs: [
    { name: 'territoryId', type: 'uint256', indexed: true },
    { name: 'owner',       type: 'address', indexed: true },
    { name: 'amount',      type: 'uint256', indexed: false },
  ]},
  { name: 'AttackResolved',   type: 'event', inputs: [
    { name: 'fromId',      type: 'uint256', indexed: true },
    { name: 'toId',        type: 'uint256', indexed: true },
    { name: 'attacker',    type: 'address', indexed: false },
    { name: 'defender',    type: 'address', indexed: false },
    { name: 'roll',        type: 'uint256', indexed: false },
    { name: 'attackPower', type: 'uint256', indexed: false },
    { name: 'won',         type: 'bool',    indexed: false },
  ]},
  { name: 'CrisisTriggered', type: 'event', inputs: [
    { name: 'territoryId', type: 'uint256', indexed: true },
    { name: 'crisisType',  type: 'uint8',   indexed: false },
  ]},
] as const;

export const ResourceTokenABI = [
  { name: 'balanceOf', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'uint256' }]
  },
  { name: 'decimals', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint8' }] },
] as const;
