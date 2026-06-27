import type { Territory } from '../types';

export const NEUTRAL_ADDR = '0xb0f7ed5471c6Ef61d708F465be44Fd45001d1Fa5'.toLowerCase();

// Conquest map palette — base colors per owner type
const NEUTRAL_BG   = '#0f1308';
const NEUTRAL_BDR  = '#1e2618';
const MY_BG        = '#1a1300';
const MY_BORDER    = '#c9a433';
const ENEMY_BG     = '#130808';
const ENEMY_BORDER = '#7a1c1c';

// Region tint colors (R, G, B) — forest / amber / ocean / crimson
const REGION_TINT: [number, number, number][] = [
  [ 64, 130,  10],   // 0: forest green
  [140,  80,  10],   // 1: earth amber
  [ 10,  80, 160],   // 2: ocean blue
  [160,  10,  40],   // 3: crimson
];

// Blend base hex color with region tint at 38% — applied directly as backgroundColor
function tintedBg(hex: string, region: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const [tr, tg, tb] = REGION_TINT[region] ?? [0, 0, 0];
  const a = 0.38;
  const nr = Math.round(r * (1 - a) + tr * a);
  const ng = Math.round(g * (1 - a) + tg * a);
  const nb = Math.round(b * (1 - a) + tb * a);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

// Compute an 8-point polygon clip-path shaped like an island tile.
// Corners facing ocean (no same-owner neighbor) are cut diagonally.
// Corners shared with a same-owner neighbor extend to 100%/0% — seamless join.
function cellClipPath(sT: boolean, sR: boolean, sB: boolean, sL: boolean): string {
  const c = 16; // corner cut size in %
  // Each corner: cut only when BOTH adjacent sides face different owner/ocean
  const tl = (!sT && !sL) ? c : 0;
  const tr = (!sT && !sR) ? c : 0;
  const br = (!sB && !sR) ? c : 0;
  const bl = (!sB && !sL) ? c : 0;
  // 8-point clockwise polygon starting from top-left
  return (
    `polygon(` +
    `${tl}% 0%, ${100 - tr}% 0%, ` +   // top edge
    `100% ${tr}%, 100% ${100 - br}%, ` + // right edge
    `${100 - br}% 100%, ${bl}% 100%, ` + // bottom edge
    `0% ${100 - bl}%, 0% ${tl}%` +       // left edge
    `)`
  );
}

export type OwnerType = 'neutral' | 'mine' | 'enemy';
export function ownerType(owner: string, player?: string): OwnerType {
  const o = owner.toLowerCase();
  if (!o || o === '0x0000000000000000000000000000000000000000') return 'neutral';
  if (o === NEUTRAL_ADDR) return 'neutral';
  if (player && o === player.toLowerCase()) return 'mine';
  return 'enemy';
}

const OWNER_LABELS: Record<OwnerType, string> = {
  neutral: 'WILDS',
  mine:    '⚑ MINE',
  enemy:   '✖ ENEMY',
};
const OWNER_LABEL_CLASS: Record<OwnerType, string> = {
  neutral: 'tag-neutral',
  mine:    'tag-mine',
  enemy:   'tag-enemy',
};

interface Props {
  territories: Territory[];
  selectedId: number | null;
  playerAddress?: string;
  onSelect: (id: number) => void;
}

export function MapGrid({ territories, selectedId, playerAddress, onSelect }: Props) {
  return (
    <div>
      <div className="map-grid">
        {territories.map((t) => {
          const type = ownerType(t.owner, playerAddress);
          const isSelected = t.id === selectedId;

          const baseBg = type === 'mine' ? MY_BG : type === 'enemy' ? ENEMY_BG : NEUTRAL_BG;
          const border = type === 'mine' ? MY_BORDER : type === 'enemy' ? ENEMY_BORDER : NEUTRAL_BDR;
          const bg = tintedBg(baseBg, t.region);

          const col = t.id % 4;
          const row = Math.floor(t.id / 4);
          const sameRight  = col < 3 && territories[t.id + 1]?.owner === t.owner;
          const sameBottom = row < 3 && territories[t.id + 4]?.owner === t.owner;
          const sameLeft   = col > 0 && territories[t.id - 1]?.owner === t.owner;
          const sameTop    = row > 0 && territories[t.id - 4]?.owner === t.owner;

          const cp = cellClipPath(sameTop, sameRight, sameBottom, sameLeft);

          // box-shadow is clipped by clip-path — use filter:drop-shadow for glows
          const cellStyle = isSelected
            ? {
                backgroundColor: bg,
                border: '2px solid #c9a433',
                borderRadius: 0,
                clipPath: cp,
                filter: 'drop-shadow(0 0 10px rgba(201,164,51,0.75))',
              }
            : {
                backgroundColor: bg,
                borderTopColor:    sameTop    ? bg : border,
                borderRightColor:  sameRight  ? bg : border,
                borderBottomColor: sameBottom ? bg : border,
                borderLeftColor:   sameLeft   ? bg : border,
                borderRadius: 0,
                clipPath: cp,
              };

          return (
            <button
              key={t.id}
              data-region={t.region}
              className={`territory-cell ${isSelected ? 'selected' : ''} ${t.crisisActive ? 'crisis' : ''}`}
              style={cellStyle}
              onClick={() => onSelect(t.id)}
              title={`Territory #${t.id} — ${OWNER_LABELS[type]} | ⚔ ${t.garrison} troops | ⛏ ${t.yieldRate} tribute/tick | Region ${t.region}`}
            >
              {t.crisisActive && <span className="crisis-dot" title="Crisis active!">⚠</span>}
              <span className="cell-id">#{t.id}</span>
              <span className={`cell-tag ${OWNER_LABEL_CLASS[type]}`}>
                {OWNER_LABELS[type]}
              </span>
              <div className="cell-stats">
                <span className="cell-stat-item">
                  <span className="stat-icon">⚔</span>
                  <span>{t.garrison.toString()}</span>
                </span>
                <span className="cell-stat-item">
                  <span className="stat-icon">⛏</span>
                  <span>{t.yieldRate.toString()}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="map-legend">
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: tintedBg(MY_BG, 0), borderColor: MY_BORDER }} />
          ⚑ Your domain
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: tintedBg(NEUTRAL_BG, 1), borderColor: NEUTRAL_BDR }} />
          Unclaimed wilds
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: tintedBg(ENEMY_BG, 3), borderColor: ENEMY_BORDER }} />
          ✖ Enemy held
        </span>
        <span className="legend-item">
          <span className="legend-swatch" style={{ background: '#1a1300', borderColor: '#c9a433' }} />
          Selected
        </span>
      </div>

      <p className="map-hint">Click to select · ⚔ troops · ⛏ tribute/tick · ⚑ = your domain</p>
    </div>
  );
}
