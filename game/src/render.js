// Canvas painting for Lantern Cartographer: the night board under lantern
// light, the parchment panel whose chart inks in as you walk, and the run's
// timer, steps and objective. All shapes, no image assets.
import { BOARD, PALETTE, PANEL, VIEW } from './config.js';
import { WALL, cellIndex } from './maze.js';
import { chartedPercent, formatTime, isCharted, starsFor } from './world.js';

export const BUTTONS = [
  { id: 'restart', label: 'Restart  (R)', x: PANEL.x + 24, y: 612, width: 140, height: 40 },
  { id: 'mute', label: 'Sound  (M)', x: PANEL.x + 180, y: 612, width: 140, height: 40 },
];

export function boardGeometry(world) {
  const cell = Math.floor(
    Math.min(BOARD.width / world.maze.cols, BOARD.height / world.maze.rows),
  );
  const width = cell * world.maze.cols;
  const height = cell * world.maze.rows;
  return {
    cell,
    x: BOARD.x + Math.floor((BOARD.width - width) / 2),
    y: BOARD.y + Math.floor((BOARD.height - height) / 2),
    width,
    height,
  };
}

function rounded(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function paintFloor(ctx, world, geo) {
  const { maze } = world;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const lit = isCharted(world, { x, y });
      const checker = (x + y) % 2 === 0;
      ctx.globalAlpha = lit ? 1 : 0.42;
      ctx.fillStyle = lit
        ? checker
          ? PALETTE.floorLitA
          : PALETTE.floorLitB
        : checker
          ? PALETTE.floorDimA
          : PALETTE.floorDimB;
      ctx.fillRect(geo.x + x * geo.cell, geo.y + y * geo.cell, geo.cell, geo.cell);
    }
  }
  ctx.globalAlpha = 1;
}

function paintTrail(ctx, world, geo) {
  if (world.trail.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(244, 231, 200, 0.5)';
  ctx.lineWidth = Math.max(2, geo.cell * 0.09);
  ctx.setLineDash([1, geo.cell * 0.34]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  world.trail.forEach((cell, i) => {
    const px = geo.x + (cell.x + 0.5) * geo.cell;
    const py = geo.y + (cell.y + 0.5) * geo.cell;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();
}

function wallSegments(world, geo, x, y) {
  const { maze } = world;
  const walls = maze.walls[cellIndex(maze, x, y)];
  const left = geo.x + x * geo.cell;
  const top = geo.y + y * geo.cell;
  const right = left + geo.cell;
  const bottom = top + geo.cell;
  const segments = [];
  if (walls & WALL.north) segments.push([left, top, right, top]);
  if (walls & WALL.west) segments.push([left, top, left, bottom]);
  if (x === maze.cols - 1 && walls & WALL.east) segments.push([right, top, right, bottom]);
  if (y === maze.rows - 1 && walls & WALL.south) segments.push([left, bottom, right, bottom]);
  return segments;
}

function paintWalls(ctx, world, geo) {
  const { maze } = world;
  ctx.save();
  ctx.lineCap = 'round';
  const passes = [
    { color: PALETTE.wallShade, width: Math.max(5, geo.cell * 0.22) },
    { color: PALETTE.wallFace, width: Math.max(3, geo.cell * 0.13) },
  ];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const segments = wallSegments(world, geo, x, y);
      if (segments.length === 0) continue;
      ctx.globalAlpha = isCharted(world, { x, y }) ? 1 : 0.5;
      for (const pass of passes) {
        ctx.strokeStyle = pass.color;
        ctx.lineWidth = pass.width;
        ctx.beginPath();
        for (const [x1, y1, x2, y2] of segments) {
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
        }
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function paintKey(ctx, world, geo, time) {
  if (world.hasKey) return;
  const cx = geo.x + (world.key.x + 0.5) * geo.cell;
  const cy = geo.y + (world.key.y + 0.5) * geo.cell + Math.sin(time * 3) * geo.cell * 0.05;
  const r = geo.cell * 0.34;
  ctx.save();
  ctx.globalAlpha = isCharted(world, world.key) ? 1 : 0.55;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 2.4);
  glow.addColorStop(0, 'rgba(255, 207, 77, 0.55)');
  glow.addColorStop(1, 'rgba(255, 207, 77, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = Math.max(3, geo.cell * 0.11);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - r * 0.45, cy - r * 0.35, r * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.05, cy + r * 0.05);
  ctx.lineTo(cx + r * 0.95, cy + r * 0.85);
  ctx.moveTo(cx + r * 0.55, cy + r * 0.5);
  ctx.lineTo(cx + r * 0.95, cy + r * 0.28);
  ctx.moveTo(cx + r * 0.8, cy + r * 0.72);
  ctx.lineTo(cx + r * 1.15, cy + r * 0.45);
  ctx.stroke();
  ctx.restore();
}

function paintLighthouse(ctx, world, geo, time) {
  const cx = geo.x + (world.exit.x + 0.5) * geo.cell;
  const base = geo.y + (world.exit.y + 0.92) * geo.cell;
  const top = geo.y + (world.exit.y - 0.62) * geo.cell;
  const w = geo.cell * 0.86;
  ctx.save();
  // The beam sweeps the dark: the way out is worth finding.
  const angle = Math.PI * 0.78 + Math.sin(time * 0.7) * 0.38;
  const beam = ctx.createRadialGradient(cx, top + geo.cell * 0.12, 2, cx, top, geo.cell * 4.2);
  beam.addColorStop(0, 'rgba(255, 243, 196, 0.65)');
  beam.addColorStop(1, 'rgba(255, 243, 196, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx, top + geo.cell * 0.12);
  ctx.arc(cx, top + geo.cell * 0.12, geo.cell * 4.2, angle - 0.16, angle + 0.16);
  ctx.closePath();
  ctx.fill();
  if (world.gateOpen) {
    // Open gate glows green at the tower foot so the state reads at a glance.
    const halo = ctx.createRadialGradient(cx, base - geo.cell * 0.3, 2, cx, base, geo.cell * 1.5);
    halo.addColorStop(0, 'rgba(42, 157, 143, 0.55)');
    halo.addColorStop(1, 'rgba(42, 157, 143, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, base - geo.cell * 0.3, geo.cell * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Striped tower.
  ctx.fillStyle = PALETTE.towerWhite;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, base);
  ctx.lineTo(cx - w * 0.34, top + geo.cell * 0.2);
  ctx.lineTo(cx + w * 0.34, top + geo.cell * 0.2);
  ctx.lineTo(cx + w / 2, base);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cloak;
  const bandY = top + geo.cell * 0.72;
  ctx.fillRect(cx - w * 0.42, bandY, w * 0.84, geo.cell * 0.16);
  ctx.fillRect(cx - w * 0.47, bandY + geo.cell * 0.42, w * 0.94, geo.cell * 0.16);
  // Lamp room and cap.
  ctx.fillStyle = PALETTE.lampLight;
  ctx.beginPath();
  ctx.arc(cx, top + geo.cell * 0.12, geo.cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.42, top + geo.cell * 0.02);
  ctx.lineTo(cx, top - geo.cell * 0.14);
  ctx.lineTo(cx + w * 0.42, top + geo.cell * 0.02);
  ctx.closePath();
  ctx.fill();
  // Gate: bars across while locked, doors swung wide once the key turns.
  ctx.lineWidth = Math.max(2, geo.cell * 0.07);
  ctx.lineCap = 'round';
  if (!world.gateOpen) {
    ctx.strokeStyle = '#d9d9d9';
    ctx.beginPath();
    for (let i = -2; i <= 2; i += 1) {
      ctx.moveTo(cx + i * geo.cell * 0.16, base - geo.cell * 0.62);
      ctx.lineTo(cx + i * geo.cell * 0.16, base);
    }
    ctx.moveTo(cx - geo.cell * 0.42, base - geo.cell * 0.62);
    ctx.lineTo(cx + geo.cell * 0.42, base - geo.cell * 0.62);
    ctx.stroke();
  } else {
    ctx.strokeStyle = PALETTE.gateOpen;
    ctx.lineWidth = Math.max(3, geo.cell * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx - geo.cell * 0.1, base);
    ctx.lineTo(cx - geo.cell * 0.78, base - geo.cell * 0.55);
    ctx.moveTo(cx + geo.cell * 0.1, base);
    ctx.lineTo(cx + geo.cell * 0.78, base - geo.cell * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

function paintPlayer(ctx, world, geo, time) {
  const { player } = world;
  const bumpShift = world.bump > 0 ? Math.sin(world.bump * 40) * 2 : 0;
  const cx = geo.x + (player.renderX + 0.5) * geo.cell + bumpShift;
  const cy = geo.y + (player.renderY + 0.5) * geo.cell;
  const r = geo.cell * 0.39;
  const facing = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] }[player.facing];
  ctx.save();
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, geo.cell * 3.6);
  glow.addColorStop(0, 'rgba(255, 217, 122, 0.42)');
  glow.addColorStop(0.55, 'rgba(255, 190, 90, 0.16)');
  glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, geo.cell * 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.95, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Red cloak, hood, face.
  ctx.fillStyle = PALETTE.cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.05);
  ctx.quadraticCurveTo(cx + r * 1.05, cy - r * 0.2, cx + r * 0.82, cy + r * 0.95);
  ctx.quadraticCurveTo(cx, cy + r * 1.15, cx - r * 0.82, cy + r * 0.95);
  ctx.quadraticCurveTo(cx - r * 1.05, cy - r * 0.2, cx, cy - r * 1.05);
  ctx.fill();
  ctx.fillStyle = PALETTE.cloakShade;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.42, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skin;
  ctx.beginPath();
  ctx.arc(cx + facing[0] * r * 0.14, cy - r * 0.36 + facing[1] * r * 0.1, r * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(cx + facing[0] * r * 0.3 - r * 0.16, cy - r * 0.4 + facing[1] * r * 0.16, r * 0.07, 0, Math.PI * 2);
  ctx.arc(cx + facing[0] * r * 0.3 + r * 0.16, cy - r * 0.4 + facing[1] * r * 0.16, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  // The lantern, swinging as she walks.
  const swing = Math.sin(time * 5) * r * 0.12;
  const lx = cx + r * 0.95 + facing[0] * r * 0.25;
  const ly = cy + r * 0.42 + swing;
  ctx.strokeStyle = '#6b4a1f';
  ctx.lineWidth = Math.max(2, geo.cell * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.55, cy + r * 0.1);
  ctx.lineTo(lx, ly - r * 0.42);
  ctx.stroke();
  ctx.fillStyle = PALETTE.lantern;
  rounded(ctx, lx - r * 0.26, ly - r * 0.34, r * 0.52, r * 0.68, r * 0.14);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function paintSparkles(ctx, world, geo) {
  ctx.save();
  ctx.fillStyle = PALETTE.lantern;
  for (const sparkle of world.sparkles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sparkle.life));
    ctx.beginPath();
    ctx.arc(geo.x + sparkle.x * geo.cell, geo.y + sparkle.y * geo.cell, sparkle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintChart(ctx, world) {
  const box = { x: PANEL.x + 24, y: 288, width: PANEL.width - 48, height: 192 };
  ctx.save();
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '600 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('YOUR CHART · fills as you walk', box.x + 2, box.y - 10);
  ctx.fillStyle = PALETTE.chartPaper;
  rounded(ctx, box.x, box.y, box.width, box.height, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const cell = Math.min(box.width / world.maze.cols, box.height / world.maze.rows);
  const ox = box.x + (box.width - cell * world.maze.cols) / 2;
  const oy = box.y + (box.height - cell * world.maze.rows) / 2;
  for (let y = 0; y < world.maze.rows; y += 1) {
    for (let x = 0; x < world.maze.cols; x += 1) {
      if (!isCharted(world, { x, y })) continue;
      ctx.fillStyle = PALETTE.cardPaper;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      const walls = world.maze.walls[cellIndex(world.maze, x, y)];
      ctx.strokeStyle = 'rgba(32, 48, 58, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (walls & WALL.north) { ctx.moveTo(ox + x * cell, oy + y * cell); ctx.lineTo(ox + (x + 1) * cell, oy + y * cell); }
      if (walls & WALL.west) { ctx.moveTo(ox + x * cell, oy + y * cell); ctx.lineTo(ox + x * cell, oy + (y + 1) * cell); }
      if (walls & WALL.east) { ctx.moveTo(ox + (x + 1) * cell, oy + y * cell); ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell); }
      if (walls & WALL.south) { ctx.moveTo(ox + x * cell, oy + (y + 1) * cell); ctx.lineTo(ox + (x + 1) * cell, oy + (y + 1) * cell); }
      ctx.stroke();
    }
  }
  const marker = (pos, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (pos.x + 0.5) * cell, oy + (pos.y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  };
  if (isCharted(world, world.exit)) marker(world.exit, PALETTE.lampLight, Math.max(4, cell * 0.42));
  if (!world.hasKey && isCharted(world, world.key)) marker(world.key, PALETTE.brass, Math.max(3.5, cell * 0.36));
  marker(world.player, PALETTE.cloak, Math.max(4, cell * 0.44));
  ctx.restore();
}

function paintPanel(ctx, world, muted) {
  ctx.save();
  ctx.fillStyle = PALETTE.parchment;
  rounded(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText('Lantern', PANEL.x + 24, PANEL.y + 48);
  ctx.fillText('Cartographer', PANEL.x + 24, PANEL.y + 84);
  ctx.font = '600 16px Georgia, serif';
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.fillText(world.level.name, PANEL.x + 24, PANEL.y + 110);

  const stats = [
    ['Time', formatTime(world.seconds)],
    ['Steps', String(world.steps)],
    ['Charted', `${chartedPercent(world)}%`],
  ];
  stats.forEach(([label, value], i) => {
    const x = PANEL.x + 24 + i * 104;
    ctx.fillStyle = PALETTE.cardPaper;
    rounded(ctx, x, PANEL.y + 126, 96, 62, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.parchmentEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.inkSoft;
    ctx.font = '600 12px Georgia, serif';
    ctx.fillText(label.toUpperCase(), x + 12, PANEL.y + 148);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 24px Georgia, serif';
    ctx.fillText(value, x + 12, PANEL.y + 178);
  });

  ctx.font = '700 17px Georgia, serif';
  ctx.fillStyle = world.gateOpen ? PALETTE.gateOpen : PALETTE.wallShade;
  ctx.fillText(
    world.won
      ? 'Lighthouse lit. Chart complete.'
      : world.gateOpen
        ? 'Gate open · reach the lighthouse'
        : 'Find the brass key',
    PANEL.x + 24,
    PANEL.y + 216,
  );

  paintChart(ctx, world);

  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '15px Georgia, serif';
  [
    'Move · WASD or arrow keys',
    'Walk to a charted cell · click it',
    'Restart · R      Pause · P',
    'Next chart · Enter after a win',
  ].forEach((line, i) => ctx.fillText(line, PANEL.x + 24, 512 + i * 24));

  for (const button of BUTTONS) {
    ctx.fillStyle = PALETTE.cardPaper;
    rounded(ctx, button.x, button.y, button.width, button.height, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.parchmentEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      button.id === 'mute' ? (muted ? 'Muted  (M)' : 'Sound  (M)') : button.label,
      button.x + button.width / 2,
      button.y + 26,
    );
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

function paintToast(ctx, world, geo) {
  if (!world.toast || world.toastSeconds <= 0 || world.won) return;
  ctx.save();
  ctx.font = '600 19px Georgia, serif';
  const width = ctx.measureText(world.toast).width + 44;
  const x = geo.x + (geo.width - width) / 2;
  const y = geo.y + 16;
  ctx.fillStyle = 'rgba(8, 26, 30, 0.88)';
  rounded(ctx, x, y, width, 42, 21);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.parchment;
  ctx.textAlign = 'center';
  ctx.fillText(world.toast, geo.x + geo.width / 2, y + 28);
  ctx.restore();
}

function paintWin(ctx, world, geo) {
  if (!world.won) return;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 26, 30, 0.55)';
  ctx.fillRect(geo.x, geo.y, geo.width, geo.height);
  const box = { width: 460, height: 300 };
  const x = geo.x + (geo.width - box.width) / 2;
  const y = geo.y + (geo.height - box.height) / 2;
  ctx.fillStyle = PALETTE.parchment;
  rounded(ctx, x, y, box.width, box.height, 20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.wallFace;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 36px Georgia, serif';
  ctx.fillText('Chart Complete!', geo.x + geo.width / 2, y + 62);
  const stars = starsFor(world);
  ctx.font = '44px Georgia, serif';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = i < stars ? PALETTE.brass : '#cbbd93';
    ctx.fillText('★', geo.x + geo.width / 2 + (i - 1) * 62, y + 122);
  }
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '600 21px Georgia, serif';
  ctx.fillText(
    `Time ${formatTime(world.seconds)} · ${world.steps} steps · ${chartedPercent(world)}% charted`,
    geo.x + geo.width / 2,
    y + 172,
  );
  const last = world.levelIndex >= 2;
  ctx.fillStyle = PALETTE.inkSoft;
  ctx.font = '17px Georgia, serif';
  ctx.fillText(
    last ? 'All three charts are inked. Press Enter to chart again.' : 'Press Enter or click for the next chart.',
    geo.x + geo.width / 2,
    y + 216,
  );
  ctx.fillStyle = PALETTE.gateOpen;
  rounded(ctx, geo.x + geo.width / 2 - 110, y + 236, 220, 44, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText(last ? 'Chart Again' : 'Next Chart', geo.x + geo.width / 2, y + 265);
  ctx.restore();
}

export function drawGame(ctx, world, time, muted) {
  ctx.save();
  ctx.fillStyle = PALETTE.night;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const geo = boardGeometry(world);
  ctx.fillStyle = PALETTE.board;
  rounded(ctx, BOARD.x, BOARD.y, BOARD.width, BOARD.height, 18);
  ctx.fill();
  ctx.save();
  rounded(ctx, geo.x, geo.y, geo.width, geo.height, 8);
  ctx.clip();
  paintFloor(ctx, world, geo);
  paintTrail(ctx, world, geo);
  paintWalls(ctx, world, geo);
  paintKey(ctx, world, geo, time);
  paintLighthouse(ctx, world, geo, time);
  paintPlayer(ctx, world, geo, time);
  paintSparkles(ctx, world, geo);
  ctx.restore();
  ctx.strokeStyle = 'rgba(232, 177, 90, 0.55)';
  ctx.lineWidth = 3;
  rounded(ctx, geo.x, geo.y, geo.width, geo.height, 8);
  ctx.stroke();
  if (world.paused && !world.won) {
    ctx.fillStyle = 'rgba(8, 26, 30, 0.6)';
    ctx.fillRect(geo.x, geo.y, geo.width, geo.height);
    ctx.fillStyle = PALETTE.parchment;
    ctx.font = '700 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', geo.x + geo.width / 2, geo.y + geo.height / 2);
    ctx.font = '18px Georgia, serif';
    ctx.fillText('Press P to keep charting', geo.x + geo.width / 2, geo.y + geo.height / 2 + 36);
  }
  paintToast(ctx, world, geo);
  paintWin(ctx, world, geo);
  paintPanel(ctx, world, muted);
  ctx.restore();
  return geo;
}
