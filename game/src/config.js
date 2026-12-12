// Lantern Cartographer — shared layout, level table and palette.
// A cartographer charts three night mazes by lantern light: fetch the brass
// key from its dead end, open the lighthouse gate, and ink the parchment
// chart panel cell by cell as the lantern reveals the maze.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 24, y: 24, width: 864, height: 672 };
export const PANEL = { x: 912, y: 24, width: 344, height: 672 };

// Seeds are fixed so every run of a level charts the same maze, and the
// screenshot scenes render the same frame every time. Par is set above the
// optimal key-then-gate route (74 / 134 / 194 steps) so three stars reward
// a clean chart, not a lucky one.
export const LEVELS = [
  { name: 'Level 1 · The Saltwood Rows', cols: 23, rows: 17, seed: 1207, parSteps: 95, parSeconds: 75 },
  { name: 'Level 2 · The Drowned Archive', cols: 27, rows: 19, seed: 3411, parSteps: 170, parSeconds: 120 },
  { name: 'Level 3 · The Lighthouse Deep', cols: 31, rows: 21, seed: 9021, parSteps: 230, parSeconds: 165 },
];

export const PALETTE = {
  night: '#081a1e',
  board: '#0d2b30',
  floorDimA: '#14505a',
  floorDimB: '#11464f',
  floorLitA: '#1d6a72',
  floorLitB: '#185e66',
  wallFace: '#e8b15a',
  wallShade: '#9a6a2e',
  parchment: '#f4e7c8',
  parchmentEdge: '#e2cf9f',
  chartPaper: '#e9d9ae',
  cardPaper: '#fff8e2',
  ink: '#20303a',
  inkSoft: '#5a6a66',
  lantern: '#ffd97a',
  cloak: '#c94f3d',
  cloakShade: '#9c3627',
  brass: '#ffcf4d',
  lampLight: '#fff3c4',
  gateOpen: '#2a9d8f',
  skin: '#f2c79b',
  towerWhite: '#f7f2df',
};
