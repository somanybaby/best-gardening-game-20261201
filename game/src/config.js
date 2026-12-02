// Verdant Vale — tuning constants. Pure data, no browser calls.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLS = 6;
export const ROWS_START = 3;
export const ROWS_MAX = 4;
export const PLOT = 92;
export const PLOT_GAP = 14;
export const GRID_X = 64;
export const GRID_Y = 118;

export const DAY_SECONDS = 24; // one in-game day of real time
export const SEASON_DAYS = 7; // days per season
export const CAN_CAPACITY = 6;
export const START_COINS = 60;
export const UNLOCK_ROW_EARNED = 200; // total coins earned to open the 4th bed row
export const MILESTONES = [150, 300, 600];

export const SEASONS = [
  { id: 'spring', name: 'Spring', growth: 1.0, sky: ['#bfe8ff', '#eafbef'], ground: '#8fce6e', accent: '#ff9ecb' },
  { id: 'summer', name: 'Summer', growth: 1.25, sky: ['#8fd4ff', '#e6fbff'], ground: '#7cc75e', accent: '#ffd94d' },
  { id: 'autumn', name: 'Autumn', growth: 0.9, sky: ['#ffd9a0', '#fff3d6'], ground: '#a8b45e', accent: '#ff8c42' },
  { id: 'winter', name: 'Winter', growth: 0.35, sky: ['#cfd8e6', '#f4f8ff'], ground: '#cfe0d8', accent: '#9fd8ff' },
];

// growDays: in-game days from seed to mature at growth rate 1, watered daily.
// fav: season id with a 1.5x growth bonus; slow: season id with a 0.6x penalty.
export const CROPS = [
  { id: 'carrot', name: 'Carrot', growDays: 2, seedCost: 3, sellPrice: 8, fav: 'spring', slow: 'winter', color: '#ff8c42', leaf: '#3f9e4d' },
  { id: 'wheat', name: 'Wheat', growDays: 3, seedCost: 4, sellPrice: 11, fav: 'spring', slow: 'winter', color: '#e8c24a', leaf: '#c9a83c' },
  { id: 'sunflower', name: 'Sunflower', growDays: 3, seedCost: 5, sellPrice: 15, fav: 'summer', slow: 'winter', color: '#ffd94d', leaf: '#4da653' },
  { id: 'tomato', name: 'Tomato', growDays: 4, seedCost: 6, sellPrice: 18, fav: 'summer', slow: 'winter', color: '#e64533', leaf: '#3e8f47' },
  { id: 'berry', name: 'Berry', growDays: 5, seedCost: 8, sellPrice: 26, fav: 'summer', slow: 'autumn', color: '#7a4fd0', leaf: '#357a4a' },
  { id: 'pumpkin', name: 'Pumpkin', growDays: 6, seedCost: 10, sellPrice: 34, fav: 'autumn', slow: 'spring', color: '#f07d1a', leaf: '#4c8a3f' },
];

export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1' },
  { id: 'seeds', name: 'Seeds', key: '2' },
  { id: 'can', name: 'Watering Can', key: '3' },
  { id: 'basket', name: 'Basket', key: '4' },
];

export const START_SEEDS = { carrot: 4, wheat: 3, sunflower: 2 };

export function cropById(id) {
  return CROPS.find((c) => c.id === id) || CROPS[0];
}

export function seasonOf(day) {
  const idx = Math.floor((day - 1) / SEASON_DAYS) % SEASONS.length;
  return SEASONS[idx];
}

export function dayInSeason(day) {
  return ((day - 1) % SEASON_DAYS) + 1;
}

export function growthRate(crop, season) {
  let rate = season.growth;
  if (crop.fav === season.id) rate *= 1.5;
  if (crop.slow === season.id) rate *= 0.6;
  return rate;
}
