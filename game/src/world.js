// Run state for one chart: the maze, the cartographer and her lantern, the
// brass key, the lighthouse gate, the cells inked onto the chart so far,
// and the timer and step count the run is scored by.
import { LEVELS } from './config.js';
import { DIRS, canWalk, cellIndex, findPath, generateMaze, placeKey } from './maze.js';

export const LANTERN_RADIUS = 3.4;

export function createWorld(levelIndex = 0, seedOverride = null) {
  const level = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
  const maze = generateMaze(level.cols, level.rows, seedOverride ?? level.seed);
  const start = { x: 1, y: level.rows - 2 };
  const exit = { x: level.cols - 2, y: 1 };
  const world = {
    levelIndex,
    level,
    maze,
    start,
    exit,
    key: placeKey(maze, start, exit),
    player: { x: start.x, y: start.y, renderX: start.x, renderY: start.y, facing: 'east' },
    explored: new Set(),
    trail: [{ ...start }],
    hasKey: false,
    gateOpen: false,
    steps: 0,
    seconds: 0,
    started: false,
    paused: false,
    won: false,
    toast: 'Find the brass key, then reach the lighthouse.',
    toastSeconds: 5,
    queue: [],
    moveCooldown: 0,
    bump: 0,
    sparkles: [],
  };
  revealAround(world, start);
  return world;
}

// Lantern light inks every cell within its radius onto the chart.
export function revealAround(world, cell) {
  const reach = Math.ceil(LANTERN_RADIUS);
  for (let y = cell.y - reach; y <= cell.y + reach; y += 1) {
    for (let x = cell.x - reach; x <= cell.x + reach; x += 1) {
      if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) continue;
      if (Math.hypot(x - cell.x, y - cell.y) <= LANTERN_RADIUS) {
        world.explored.add(cellIndex(world.maze, x, y));
      }
    }
  }
}

export function isCharted(world, cell) {
  return world.explored.has(cellIndex(world.maze, cell.x, cell.y));
}

export function chartedPercent(world) {
  return Math.round((world.explored.size / (world.maze.cols * world.maze.rows)) * 100);
}

export function sparkBurst(world, cellX, cellY, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
    const speed = 0.8 + ((i * 37) % 10) / 6;
    world.sparkles.push({
      x: cellX + 0.5,
      y: cellY + 0.5,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      life: 0.9 + ((i * 13) % 10) / 18,
      size: 2 + (i % 3),
    });
  }
}

function onArrive(world, events) {
  const { player } = world;
  revealAround(world, player);
  world.trail.push({ x: player.x, y: player.y });
  if (!world.hasKey && player.x === world.key.x && player.y === world.key.y) {
    world.hasKey = true;
    world.gateOpen = true;
    world.toast = 'Brass key found. The lighthouse gate is open.';
    world.toastSeconds = 4;
    events.push('key');
    sparkBurst(world, player.x, player.y, 26);
  }
  if (player.x === world.exit.x && player.y === world.exit.y && world.gateOpen) {
    world.won = true;
    world.toast = '';
    events.push('win');
    sparkBurst(world, player.x, player.y, 60);
  }
}

// Step one cell in a named direction. Returns the events caused (step, bump,
// key, locked, win) so the caller can answer with sound and announcements.
export function stepDirection(world, name) {
  const events = [];
  if (world.won || world.paused) return events;
  const dir = DIRS.find((d) => d.name === name);
  if (!dir) return events;
  world.player.facing = name;
  const { player, maze } = world;
  const next = { x: player.x + dir.dx, y: player.y + dir.dy };
  const intoLockedGate =
    next.x === world.exit.x && next.y === world.exit.y && !world.gateOpen;
  if (!canWalk(maze, player.x, player.y, dir) || intoLockedGate) {
    world.bump = 0.18;
    if (intoLockedGate) {
      world.toast = 'The lighthouse gate is locked. Find the brass key first.';
      world.toastSeconds = 3.5;
      events.push('locked');
    } else {
      events.push('bump');
    }
    return events;
  }
  player.x = next.x;
  player.y = next.y;
  world.steps += 1;
  world.started = true;
  events.push('step');
  onArrive(world, events);
  return events;
}

// Click-to-walk, chart-bound: a click only walks to a cell the lantern has
// already revealed, along a route through revealed cells, so clicking can
// never chart a path through the dark or past the locked gate. Uncharted
// clicks are refused with a hint instead of leaking the maze.
export function queuePathTo(world, goal) {
  if (world.won || world.paused) return false;
  if (goal.x === world.exit.x && goal.y === world.exit.y && !world.gateOpen) {
    world.toast = 'The lighthouse gate is locked. Find the brass key first.';
    world.toastSeconds = 3.5;
    return false;
  }
  if (!isCharted(world, goal)) {
    world.toast = 'That cell is still uncharted. Walk there by lantern light first.';
    world.toastSeconds = 3.5;
    return false;
  }
  const path = findPath(world.maze, world.player, goal, (cell) => isCharted(world, cell));
  if (!path || path.length === 0) return false;
  world.queue = path;
  return true;
}

// The honest optimal route: start to key, key to gate. Used to stage the
// deterministic screenshot scenes by walking the real rules.
export function solutionPath(world) {
  const toKey = findPath(world.maze, world.start, world.key) ?? [];
  const toGate = findPath(world.maze, world.key, world.exit) ?? [];
  return [...toKey, ...toGate];
}

export function starsFor(world) {
  let stars = 1;
  if (world.steps <= world.level.parSteps * 1.35) stars += 1;
  if (world.seconds <= world.level.parSeconds && world.steps <= world.level.parSteps) stars += 1;
  return Math.min(3, stars);
}

export function formatTime(seconds) {
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  const tenths = Math.floor((seconds - whole) * 10);
  return `${minutes}:${String(rest).padStart(2, '0')}.${tenths}`;
}
