// The 20 kinds of carriage cover. Each kind has a footprint, a short in-world label and the
// palette and motif the playfield renderer uses to draw it. Every footprint is at least 36px
// on both sides and every label fits at 12px.

export const COVER_KINDS = [
  { id: 'seat', label: 'SEAT', w: 68, h: 44, color: '#8d3f3a', trim: '#d9a441', motif: 'seat' },
  { id: 'trunk', label: 'TRUNK', w: 56, h: 48, color: '#5a3a2a', trim: '#c99a4a', motif: 'trunk' },
  { id: 'crate', label: 'CRATE', w: 48, h: 48, color: '#7a5a34', trim: '#e0b45a', motif: 'crate' },
  { id: 'trolley', label: 'TROLLEY', w: 64, h: 72, color: '#3f4c5c', trim: '#d9a441', motif: 'trolley' },
  { id: 'bags', label: 'BAGS', w: 52, h: 44, color: '#6b3f52', trim: '#e0b45a', motif: 'bags' },
  { id: 'mail', label: 'MAIL', w: 50, h: 46, color: '#7a6a4a', trim: '#f0d080', motif: 'mail' },
  { id: 'bench', label: 'BENCH', w: 76, h: 40, color: '#7d3b36', trim: '#d9a441', motif: 'bench' },
  { id: 'barrel', label: 'BARREL', w: 46, h: 46, color: '#5c4630', trim: '#b98a4a', motif: 'barrel' },
  { id: 'cabinet', label: 'CABINET', w: 58, h: 60, color: '#4a3d5c', trim: '#d9a441', motif: 'cabinet' },
  { id: 'table', label: 'TABLE', w: 64, h: 44, color: '#6f4a30', trim: '#d9a441', motif: 'table' },
  { id: 'piano', label: 'PIANO', w: 80, h: 52, color: '#2f2a3a', trim: '#e6d8b8', motif: 'piano' },
  { id: 'safe', label: 'SAFE', w: 48, h: 48, color: '#3b4658', trim: '#d9a441', motif: 'safe' },
  { id: 'rack', label: 'RACK', w: 56, h: 40, color: '#5a4a3a', trim: '#d9a441', motif: 'rack' },
  { id: 'cot', label: 'COT', w: 72, h: 42, color: '#4b5a4a', trim: '#d9c08a', motif: 'cot' },
  { id: 'stove', label: 'STOVE', w: 48, h: 48, color: '#3a3a44', trim: '#e08a3a', motif: 'stove' },
  { id: 'locker', label: 'LOCKER', w: 48, h: 64, color: '#3f4d58', trim: '#d9a441', motif: 'locker' },
  { id: 'parcel', label: 'PARCEL', w: 54, h: 46, color: '#7a5a3a', trim: '#f0d080', motif: 'parcel' },
  { id: 'drape', label: 'DRAPE', w: 44, h: 76, color: '#5a2f4a', trim: '#d9a441', motif: 'drape' },
  { id: 'screen', label: 'SCREEN', w: 48, h: 84, color: '#4a3a2a', trim: '#d9a441', motif: 'screen' },
  { id: 'cart', label: 'CART', w: 60, h: 50, color: '#4a5566', trim: '#d9a441', motif: 'cart' },
];

export const COVER_KIND_BY_ID = new Map(COVER_KINDS.map((kind) => [kind.id, kind]));
export const COVER_KIND_COUNT = COVER_KINDS.length;
