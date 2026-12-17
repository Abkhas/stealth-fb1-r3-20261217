// The campaign: 48 named carriages, each with 8 stops, giving 384 levels and 3 medal slots
// per level (1,152 medals in all). Everything here is data; level-generator.js turns a level
// index into a playable carriage.

export const CARRIAGE_COUNT = 48;
export const STOP_COUNT = 8;
export const LEVEL_COUNT = CARRIAGE_COUNT * STOP_COUNT;
export const MEDALS_PER_LEVEL = 3;
export const MEDAL_COUNT = LEVEL_COUNT * MEDALS_PER_LEVEL;

export const STOP_NAMES = [
  'Hollow Mile',
  'Cinder Row',
  'Glass Quay',
  'Moth Market',
  'Old Viaduct',
  'Lantern Yard',
  'Fog Basin',
  'Last Platform',
];

export const CARRIAGE_NAMES = [
  'Ash Sleeper', 'Brass Sleeper', 'Cinder Sleeper', 'Dusk Sleeper',
  'Ember Sleeper', 'Fog Sleeper', 'Gilt Sleeper', 'Hollow Sleeper',
  'Iron Sleeper', 'Juniper Sleeper', 'Kettle Sleeper', 'Lantern Sleeper',
  'Moth Sleeper', 'Nickel Sleeper', 'Ochre Sleeper', 'Parcel Sleeper',
  'Quill Sleeper', 'Rook Sleeper', 'Saffron Sleeper', 'Thistle Sleeper',
  'Umber Sleeper', 'Velvet Sleeper', 'Willow Sleeper', 'Yarrow Sleeper',
  'Zephyr Sleeper', 'Amber Sleeper', 'Bramble Sleeper', 'Copper Sleeper',
  'Drizzle Sleeper', 'Elder Sleeper', 'Flint Sleeper', 'Garnet Sleeper',
  'Harrow Sleeper', 'Ivory Sleeper', 'Jasper Sleeper', 'Kestrel Sleeper',
  'Linden Sleeper', 'Marble Sleeper', 'Nettle Sleeper', 'Opal Sleeper',
  'Pewter Sleeper', 'Quartz Sleeper', 'Russet Sleeper', 'Sable Sleeper',
  'Tallow Sleeper', 'Ultra Sleeper', 'Vesper Sleeper', 'Wren Sleeper',
];

export function levelIndexFrom(carriage, stop) {
  // carriage and stop are 1-based.
  return (carriage - 1) * STOP_COUNT + (stop - 1);
}

export function levelMeta(index) {
  const safe = Math.max(0, Math.min(LEVEL_COUNT - 1, Math.floor(index)));
  const carriage = Math.floor(safe / STOP_COUNT) + 1;
  const stop = (safe % STOP_COUNT) + 1;
  const carriageName = CARRIAGE_NAMES[carriage - 1];
  const stopName = STOP_NAMES[stop - 1];
  return {
    index: safe,
    id: safe + 1,
    carriage,
    stop,
    carriageName,
    stopName,
    name: `${carriageName} · ${stopName}`,
    code: `CAR ${String(carriage).padStart(2, '0')} · STOP ${stop}/8`,
  };
}

export function allLevelMeta() {
  const out = [];
  for (let index = 0; index < LEVEL_COUNT; index += 1) out.push(levelMeta(index));
  return out;
}

export function nextLevelIndex(index) {
  return (index + 1) % LEVEL_COUNT;
}
