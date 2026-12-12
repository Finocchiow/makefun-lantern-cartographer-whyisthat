// Maze carving and route finding. Each cell stores its walls as a bitmask
// (1 north, 2 east, 4 south, 8 west). Generation walks depth-first to carve
// a perfect maze, then removes a scattering of extra walls so the chart has
// loops and shortcuts instead of a single forced corridor.
import { mulberry32, shuffledCopy } from './random.js';

export const WALL = { north: 1, east: 2, south: 4, west: 8 };
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: WALL.north, opposite: WALL.south },
  { name: 'east', dx: 1, dy: 0, wall: WALL.east, opposite: WALL.west },
  { name: 'south', dx: 0, dy: 1, wall: WALL.south, opposite: WALL.north },
  { name: 'west', dx: -1, dy: 0, wall: WALL.west, opposite: WALL.east },
];

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

export function canWalk(maze, x, y, dir) {
  if (!inside(maze, x + dir.dx, y + dir.dy)) return false;
  return (maze.walls[cellIndex(maze, x, y)] & dir.wall) === 0;
}

function knockWall(maze, x, y, dir) {
  maze.walls[cellIndex(maze, x, y)] &= ~dir.wall;
  maze.walls[cellIndex(maze, x + dir.dx, y + dir.dy)] &= ~dir.opposite;
}

export function generateMaze(cols, rows, seed) {
  const draw = mulberry32(seed);
  const maze = { cols, rows, seed, walls: new Array(cols * rows).fill(15) };
  const visited = new Array(cols * rows).fill(false);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = true;
  while (stack.length > 0) {
    const here = stack[stack.length - 1];
    const options = DIRS.filter(
      (dir) =>
        inside(maze, here.x + dir.dx, here.y + dir.dy) &&
        !visited[cellIndex(maze, here.x + dir.dx, here.y + dir.dy)],
    );
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(draw() * options.length)];
    knockWall(maze, here.x, here.y, dir);
    const next = { x: here.x + dir.dx, y: here.y + dir.dy };
    visited[cellIndex(maze, next.x, next.y)] = true;
    stack.push(next);
  }
  // Roughly one extra opening per fourteen cells: enough loops that a
  // careful cartographer can beat the obvious route.
  const extra = Math.floor((cols * rows) / 14);
  for (let i = 0; i < extra; i += 1) {
    const x = 1 + Math.floor(draw() * (cols - 2));
    const y = 1 + Math.floor(draw() * (rows - 2));
    const dir = DIRS[Math.floor(draw() * DIRS.length)];
    if (inside(maze, x + dir.dx, y + dir.dy)) knockWall(maze, x, y, dir);
  }
  return maze;
}

// Breadth-first distances over open passages; -1 where unreachable.
export function distancesFrom(maze, start) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    const d = dist[cellIndex(maze, here.x, here.y)];
    for (const dir of DIRS) {
      if (!canWalk(maze, here.x, here.y, dir)) continue;
      const next = { x: here.x + dir.dx, y: here.y + dir.dy };
      const idx = cellIndex(maze, next.x, next.y);
      if (dist[idx] !== -1) continue;
      dist[idx] = d + 1;
      queue.push(next);
    }
  }
  return dist;
}

// Shortest open route from start to goal as the cells to step onto, or null.
// The optional passable(cell) gate restricts the search — click-to-walk uses
// it so a route is only ever charted through cells the lantern has revealed.
export function findPath(maze, start, goal, passable = null) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Map([[cellIndex(maze, start.x, start.y), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const here = queue[head];
    for (const dir of DIRS) {
      if (!canWalk(maze, here.x, here.y, dir)) continue;
      const next = { x: here.x + dir.dx, y: here.y + dir.dy };
      const idx = cellIndex(maze, next.x, next.y);
      if (cameFrom.has(idx)) continue;
      if (passable && !passable(next)) continue;
      cameFrom.set(idx, here);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [];
        let node = next;
        while (node && !(node.x === start.x && node.y === start.y)) {
          path.push(node);
          node = cameFrom.get(cellIndex(maze, node.x, node.y));
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}

function openingCount(maze, x, y) {
  return DIRS.filter((dir) => canWalk(maze, x, y, dir)).length;
}

// The brass key waits in a dead end well off the direct start-to-lighthouse
// line, so fetching it is a real detour the chart has to earn.
export function placeKey(maze, start, exit) {
  const fromStart = distancesFrom(maze, start);
  const fromExit = distancesFrom(maze, exit);
  const direct = fromStart[cellIndex(maze, exit.x, exit.y)];
  const candidates = [];
  for (let y = 1; y < maze.rows - 1; y += 1) {
    for (let x = 1; x < maze.cols - 1; x += 1) {
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      const idx = cellIndex(maze, x, y);
      candidates.push({
        x,
        y,
        deadEnd: openingCount(maze, x, y) === 1,
        detour: fromStart[idx] + fromExit[idx] - direct,
        reach: fromStart[idx],
      });
    }
  }
  candidates.sort((a, b) => {
    if (a.deadEnd !== b.deadEnd) return a.deadEnd ? -1 : 1;
    return b.detour + b.reach * 0.35 - (a.detour + a.reach * 0.35);
  });
  const draw = mulberry32(maze.seed * 7 + 13);
  const pool = candidates.slice(0, 6);
  const picked = pool[Math.floor(draw() * pool.length)];
  return { x: picked.x, y: picked.y };
}

export function someDeadEnds(maze, count) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (openingCount(maze, x, y) === 1) ends.push({ x, y });
    }
  }
  return shuffledCopy(ends, mulberry32(maze.seed * 31 + 7)).slice(0, count);
}
