// Ember Reach: every tuning number, colour and place in one file. The playfield is a fixed
// 1280x720 chart of one star system; the renderer scales it to the window, so no rule below
// depends on the screen size. Top bar holds the resources, the bottom strip the survey log.

export const FIELD = { width: 1280, height: 720, hudHeight: 56, logHeight: 90 };
export const MAP = { top: 56, bottom: 630, left: 8, right: 1272 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  accel: 260,
  drag: 0.8,
  fuelMax: 100,
  thrustBurn: 6,
  hullMax: 3,
  invulnerable: 1.5,
};

export const SCAN = {
  rangeExtra: 80,
  channelSeconds: 2,
  fuelCost: 3,
};

export const STATION = { x: 640, y: 566, radius: 22, refuelPerSecond: 40, dockRange: 78 };

/** How far a scan's data reaches: the further a site sits from home, the richer its survey. */
export const SITES = [
  {
    id: 'cinder', name: 'Cinder', kind: 'planet', x: 185, y: 185, radius: 44, data: 40,
    blurb: 'Basalt seas under a sulfur sky.',
    palette: { base: '#5a2418', land: '#8a3a20', glow: '#ff7a33', accent: '#ffb347' },
  },
  {
    id: 'grave', name: 'Grave', kind: 'station', x: 640, y: 125, radius: 24, data: 70,
    blurb: 'A derelict ring station, cold for a century.',
    palette: { base: '#3a4152', land: '#565f73', glow: '#9fb4d8', accent: '#d7e3f4' },
  },
  {
    id: 'tide', name: 'Tide', kind: 'planet', x: 1095, y: 160, radius: 50, data: 40,
    blurb: 'One ocean, no shore, and something moving in it.',
    palette: { base: '#123a5e', land: '#1d6fb8', glow: '#4fc3f7', accent: '#bfe9ff' },
  },
  {
    id: 'hollow', name: 'Hollow', kind: 'ringed', x: 1085, y: 520, radius: 62, data: 60, cache: 25,
    blurb: 'A banded giant. Its rings hide ice worth burning.',
    palette: { base: '#6b4d2a', land: '#a67c44', glow: '#e8c07a', accent: '#f7e3b0' },
  },
  {
    id: 'verdant', name: 'Verdant', kind: 'planet', x: 215, y: 520, radius: 48, data: 50, cache: 25,
    blurb: 'Jungle from pole to pole. The ice caps are fuel.',
    palette: { base: '#173d22', land: '#2e7d43', glow: '#7ddb8f', accent: '#d2f7d6' },
  },
  {
    id: 'anomaly', name: 'Pale Anomaly', kind: 'anomaly', x: 875, y: 335, radius: 30, data: 80,
    blurb: 'It hums in no frequency the ship knows.',
    palette: { base: '#2c2140', land: '#5b4480', glow: '#c9a7ff', accent: '#efe6ff' },
  },
];

export const ASTEROIDS = {
  count: 14,
  band: { x0: 250, x1: 1060, y0: 295, y1: 445 },
  minRadius: 10,
  maxRadius: 26,
  maxSpeed: 26,
};

export const SCORE = {
  timeBonusCap: 240,
  fuelBonusPerUnit: 2,
  hullBonusPerHull: 25,
};

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-reach.best';

export const PALETTE = {
  backdrop: '#05070f',
  space: '#0a0f22',
  nebulaA: 'rgba(88, 60, 160, 0.20)',
  nebulaB: 'rgba(16, 120, 130, 0.16)',
  star: '#e8ecff',
  panel: 'rgba(10, 16, 34, 0.88)',
  panelEdge: '#2a3a5e',
  text: '#eef1f5',
  muted: '#93a0bd',
  gold: '#f2c94c',
  fuel: '#58d68d',
  fuelLow: '#e5534b',
  hull: '#ff6b6b',
  data: '#4fc3f7',
  scan: '#7ddb8f',
  ship: '#dfe8ff',
  shipTrim: '#f2c94c',
  rock: '#8a7f70',
  rockDark: '#5c5348',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
