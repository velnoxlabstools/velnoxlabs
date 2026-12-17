export type WatermelonMode = 'classic' | 'blitz' | 'kids';

export type FruitKey =
  | 'cherry'
  | 'strawberry'
  | 'grape'
  | 'clementine'
  | 'orange'
  | 'apple'
  | 'pear'
  | 'peach'
  | 'pineapple'
  | 'melon'
  | 'watermelon';

export interface FruitTier {
  level: number;
  key: FruitKey;
  radius: number;
  color: string;
  highlight: string;
  stroke: string;
  mergePoints: number;
}

export interface FruitBody {
  id: number;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  angle: number;
  angVel: number;
  age: number;
}

export interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MergeEvent {
  newLevel: number;
  doubleWatermelon: boolean;
  points: number;
  comboCount: number;
  x: number;
  y: number;
}

export interface PhysicsWorld {
  mode: WatermelonMode;
  width: number;
  height: number;
  dangerY: number;
  dropY: number;
  bodies: FruitBody[];
  particles: BurstParticle[];
  floaters: FloatingScore[];
  nextId: number;
  dangerElapsed: number;
  isDanger: boolean;
  isGameOver: boolean;
  comboCount: number;
  comboTimer: number;
  maxCombo: number;
  watermelonsCreated: number;
  largestLevel: number;
  score: number;
}

export const WORLD_WIDTH = 400;
export const WORLD_HEIGHT = 520;
export const DANGER_LINE_Y = 96;
export const DROP_LINE_Y = 44;

export const FRUIT_TIERS: FruitTier[] = [
  {
    level: 0,
    key: 'cherry',
    radius: 14,
    color: '#e11d48',
    highlight: '#fda4af',
    stroke: '#9f1239',
    mergePoints: 2,
  },
  {
    level: 1,
    key: 'strawberry',
    radius: 19,
    color: '#f43f5e',
    highlight: '#fecdd3',
    stroke: '#be123c',
    mergePoints: 6,
  },
  {
    level: 2,
    key: 'grape',
    radius: 24,
    color: '#8b5cf6',
    highlight: '#ddd6fe',
    stroke: '#5b21b6',
    mergePoints: 12,
  },
  {
    level: 3,
    key: 'clementine',
    radius: 29,
    color: '#f59e0b',
    highlight: '#fde68a',
    stroke: '#b45309',
    mergePoints: 20,
  },
  {
    level: 4,
    key: 'orange',
    radius: 35,
    color: '#f97316',
    highlight: '#fed7aa',
    stroke: '#c2410c',
    mergePoints: 30,
  },
  {
    level: 5,
    key: 'apple',
    radius: 42,
    color: '#ef4444',
    highlight: '#fca5a5',
    stroke: '#b91c1c',
    mergePoints: 44,
  },
  {
    level: 6,
    key: 'pear',
    radius: 49,
    color: '#a3e635',
    highlight: '#ecfccb',
    stroke: '#4d7c0f',
    mergePoints: 62,
  },
  {
    level: 7,
    key: 'peach',
    radius: 56,
    color: '#fb7185',
    highlight: '#ffe4e6',
    stroke: '#be185d',
    mergePoints: 84,
  },
  {
    level: 8,
    key: 'pineapple',
    radius: 64,
    color: '#eab308',
    highlight: '#fef9c3',
    stroke: '#a16207',
    mergePoints: 112,
  },
  {
    level: 9,
    key: 'melon',
    radius: 74,
    color: '#4ade80',
    highlight: '#dcfce7',
    stroke: '#15803d',
    mergePoints: 150,
  },
  {
    level: 10,
    key: 'watermelon',
    radius: 86,
    color: '#16a34a',
    highlight: '#86efac',
    stroke: '#14532d',
    mergePoints: 250,
  },
];

const DROP_WEIGHTS = [32, 26, 20, 14, 8];

export function nextPrng(state: number): { value: number; nextState: number } {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function hashSeedString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pickNextDropLevel(rngState: number): { level: number; nextRngState: number } {
  const roll = nextPrng(rngState);
  const total = DROP_WEIGHTS.reduce((a, b) => a + b, 0);
  let target = roll.value * total;
  for (let i = 0; i < DROP_WEIGHTS.length; i += 1) {
    target -= DROP_WEIGHTS[i];
    if (target <= 0) {
      return { level: i, nextRngState: roll.nextState };
    }
  }
  return { level: 0, nextRngState: roll.nextState };
}

export function getFruitRadius(level: number, mode: WatermelonMode): number {
  const base = FRUIT_TIERS[level]?.radius ?? 14;
  return mode === 'kids' ? Math.round(base * 0.87) : base;
}

export function createPhysicsWorld(mode: WatermelonMode): PhysicsWorld {
  return {
    mode,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    dangerY: DANGER_LINE_Y,
    dropY: DROP_LINE_Y,
    bodies: [],
    particles: [],
    floaters: [],
    nextId: 1,
    dangerElapsed: 0,
    isDanger: false,
    isGameOver: false,
    comboCount: 0,
    comboTimer: 0,
    maxCombo: 1,
    watermelonsCreated: 0,
    largestLevel: 0,
    score: 0,
  };
}

export function clampDropX(x: number, level: number, mode: WatermelonMode): number {
  const r = getFruitRadius(level, mode);
  const margin = r + 6;
  return Math.max(margin, Math.min(WORLD_WIDTH - margin, x));
}

export function spawnFruit(world: PhysicsWorld, level: number, rawX: number): FruitBody {
  const r = getFruitRadius(level, world.mode);
  const x = clampDropX(rawX, level, world.mode);
  const body: FruitBody = {
    id: world.nextId++,
    level,
    x,
    y: world.dropY,
    vx: 0,
    vy: world.mode === 'blitz' ? 120 : 40,
    radius: r,
    mass: r * r,
    angle: 0,
    angVel: 0,
    age: 0,
  };
  world.bodies.push(body);
  if (level > world.largestLevel) {
    world.largestLevel = level;
  }
  return body;
}

export function shakeWorldJar(world: PhysicsWorld): void {
  for (let i = 0; i < world.bodies.length; i += 1) {
    const b = world.bodies[i];
    const dir = i % 2 === 0 ? 1 : -1;
    b.vx += dir * (95 + ((i * 37) % 75));
    b.vy -= 145 + ((i * 29) % 85);
    b.angVel += dir * 2.2;
  }
}

function addBurst(world: PhysicsWorld, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i += 1) {
    const theta = (Math.PI * 2 * i) / count + (i % 3) * 0.15;
    const speed = 75 + (i % 4) * 42;
    world.particles.push({
      x,
      y,
      vx: Math.cos(theta) * speed,
      vy: Math.sin(theta) * speed - 35,
      radius: 2.5 + (i % 3) * 1.5,
      color,
      life: 0.48,
      maxLife: 0.48,
    });
  }
}

export function stepPhysicsWorld(world: PhysicsWorld, dtSec: number): MergeEvent[] {
  if (world.isGameOver) return [];

  const dt = Math.min(dtSec, 1 / 30);
  const substeps = 8;
  const subDt = dt / substeps;

  const gravity = world.mode === 'blitz' ? 1280 : world.mode === 'kids' ? 820 : 1020;
  const restitution = world.mode === 'kids' ? 0.14 : world.mode === 'blitz' ? 0.24 : 0.18;
  const wallMargin = 6;
  const floorY = world.height - 8;

  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) {
      world.comboCount = 0;
      world.comboTimer = 0;
    }
  }

  for (const b of world.bodies) {
    b.age += dt;
  }

  const mergeEvents: MergeEvent[] = [];

  for (let step = 0; step < substeps; step += 1) {
    // 1. Integrate forces & positions
    for (const b of world.bodies) {
      b.vy += gravity * subDt;
      b.vx *= 0.9985;
      b.vy *= 0.9985;
      b.angVel *= 0.985;

      b.x += b.vx * subDt;
      b.y += b.vy * subDt;
      b.angle += b.angVel * subDt;

      // Floor collision
      if (b.y + b.radius > floorY) {
        b.y = floorY - b.radius;
        if (b.vy > 0) {
          b.vy = Math.abs(b.vy) < 18 ? 0 : -b.vy * restitution;
        }
        b.vx *= 0.92;
        b.angVel = (b.vx / Math.max(1, b.radius)) * 0.45;
      }

      // Left / Right jar walls
      if (b.x - b.radius < wallMargin) {
        b.x = wallMargin + b.radius;
        if (b.vx < 0) b.vx = -b.vx * restitution;
      } else if (b.x + b.radius > world.width - wallMargin) {
        b.x = world.width - wallMargin - b.radius;
        if (b.vx > 0) b.vx = -b.vx * restitution;
      }
    }

    // 2. Circle-circle collision & same-tier merge check
    const removedIds = new Set<number>();
    const newlyCreated: FruitBody[] = [];

    for (let i = 0; i < world.bodies.length; i += 1) {
      const a = world.bodies[i];
      if (removedIds.has(a.id)) continue;

      for (let j = i + 1; j < world.bodies.length; j += 1) {
        const b = world.bodies[j];
        if (removedIds.has(b.id)) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;

        if (distSq >= minDist * minDist) continue;

        // Same level -> Merge!
        if (a.level === b.level) {
          removedIds.add(a.id);
          removedIds.add(b.id);

          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;

          const comboWindow = world.mode === 'blitz' ? 1.85 : 1.35;
          world.comboCount += 1;
          world.comboTimer = comboWindow;
          if (world.comboCount > world.maxCombo) {
            world.maxCombo = world.comboCount;
          }

          if (a.level >= 10) {
            // Double Watermelon Super Pop!
            const bonus = 1000 * Math.max(1, world.comboCount);
            world.score += bonus;
            world.watermelonsCreated += 1;
            addBurst(world, mx, my, '#facc15', 22);
            world.floaters.push({
              x: mx,
              y: my,
              text: `+${bonus} ★`,
              color: '#facc15',
              life: 1.1,
              maxLife: 1.1,
            });
            mergeEvents.push({
              newLevel: 10,
              doubleWatermelon: true,
              points: bonus,
              comboCount: world.comboCount,
              x: mx,
              y: my,
            });
          } else {
            const nextLevel = a.level + 1;
            const tier = FRUIT_TIERS[nextLevel];
            const nextRadius = getFruitRadius(nextLevel, world.mode);
            const pts = tier.mergePoints * Math.max(1, world.comboCount);
            world.score += pts;

            if (nextLevel === 10) {
              world.watermelonsCreated += 1;
            }
            if (nextLevel > world.largestLevel) {
              world.largestLevel = nextLevel;
            }

            const clampedX = Math.max(
              wallMargin + nextRadius,
              Math.min(world.width - wallMargin - nextRadius, mx)
            );
            const clampedY = Math.min(floorY - nextRadius, my);

            newlyCreated.push({
              id: world.nextId++,
              level: nextLevel,
              x: clampedX,
              y: clampedY,
              vx: (a.vx + b.vx) * 0.25,
              vy: Math.min(-35, (a.vy + b.vy) * 0.25 - 25),
              radius: nextRadius,
              mass: nextRadius * nextRadius,
              angle: 0,
              angVel: 0,
              age: 0.9,
            });

            addBurst(world, clampedX, clampedY, tier.color, 10);
            world.floaters.push({
              x: clampedX,
              y: clampedY - nextRadius * 0.5,
              text: world.comboCount >= 2 ? `+${pts} x${world.comboCount}` : `+${pts}`,
              color: tier.highlight,
              life: 0.75,
              maxLife: 0.75,
            });
            mergeEvents.push({
              newLevel: nextLevel,
              doubleWatermelon: false,
              points: pts,
              comboCount: world.comboCount,
              x: clampedX,
              y: clampedY,
            });
          }
          break;
        }

        // Standard elastic + positional separation
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;

        const invMassA = 1 / a.mass;
        const invMassB = 1 / b.mass;
        const invMassSum = invMassA + invMassB;

        const slop = 0.02;
        if (overlap > slop) {
          const corr = ((overlap - slop) * 0.82) / invMassSum;
          a.x -= nx * corr * invMassA;
          a.y -= ny * corr * invMassA;
          b.x += nx * corr * invMassB;
          b.y += ny * corr * invMassB;
        }

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal < 0) {
          const jImpulse = (-(1 + restitution) * velAlongNormal) / invMassSum;
          const ix = jImpulse * nx;
          const iy = jImpulse * ny;

          a.vx -= ix * invMassA;
          a.vy -= iy * invMassA;
          b.vx += ix * invMassB;
          b.vy += iy * invMassB;

          // Tangential friction for natural rolling
          const tx = -ny;
          const ty = nx;
          const vt = rvx * tx + rvy * ty;
          const jt = (-vt * 0.14) / invMassSum;
          a.vx -= jt * tx * invMassA;
          a.vy -= jt * ty * invMassA;
          b.vx += jt * tx * invMassB;
          b.vy += jt * ty * invMassB;

          a.angVel -= (jt / a.radius) * 0.05;
          b.angVel += (jt / b.radius) * 0.05;
        }
      }
    }

    if (removedIds.size > 0 || newlyCreated.length > 0) {
      world.bodies = world.bodies.filter((body) => !removedIds.has(body.id)).concat(newlyCreated);

      // Gentle pop expansion around merged fruits for fun chain reactions
      for (const created of newlyCreated) {
        for (const other of world.bodies) {
          if (other.id === created.id) continue;
          const dx = other.x - created.x;
          const dy = other.y - created.y;
          const d = Math.hypot(dx, dy);
          if (d > 0.1 && d < created.radius + other.radius + 22) {
            other.vx += (dx / d) * 55;
            other.vy += (dy / d) * 45 - 20;
          }
        }
      }
    }
  }

  // Update particles & floating score callouts
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);

  for (const f of world.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);

  // Check overflow above danger line
  let crossing = false;
  for (const b of world.bodies) {
    if (b.age > 0.85 && b.y - b.radius < world.dangerY && Math.abs(b.vy) < 95) {
      crossing = true;
      break;
    }
  }

  world.isDanger = crossing;
  if (crossing) {
    world.dangerElapsed += dt;
    const gracePeriod = world.mode === 'kids' ? 3.2 : 2.3;
    if (world.dangerElapsed >= gracePeriod) {
      world.isGameOver = true;
    }
  } else {
    world.dangerElapsed = Math.max(0, world.dangerElapsed - dt * 2.5);
  }

  return mergeEvents;
}

export function drawFruitSprite(
  ctx: CanvasRenderingContext2D,
  level: number,
  x: number,
  y: number,
  radius: number,
  angle: number
): void {
  const tier = FRUIT_TIERS[level] ?? FRUIT_TIERS[0];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Glossy spherical gradient
  const grad = ctx.createRadialGradient(-radius * 0.32, -radius * 0.34, radius * 0.1, 0, 0, radius);
  grad.addColorStop(0, tier.highlight);
  grad.addColorStop(0.55, tier.color);
  grad.addColorStop(1, tier.stroke);

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, radius * 0.05);
  ctx.strokeStyle = tier.stroke;
  ctx.stroke();

  // Watermelon dark stripes
  if (level === 10) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = Math.max(4, radius * 0.11);
    ctx.globalAlpha = 0.55;
    for (const offset of [-0.52, -0.18, 0.18, 0.52]) {
      ctx.beginPath();
      ctx.moveTo(offset * radius, -radius);
      ctx.quadraticCurveTo((offset + 0.12) * radius, 0, offset * radius, radius);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pineapple subtle diamond grid
  if (level === 8) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1.5, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(161, 98, 7, 0.35)';
    ctx.lineWidth = 1.5;
    const step = radius * 0.45;
    for (let k = -radius * 2; k <= radius * 2; k += step) {
      ctx.beginPath();
      ctx.moveTo(k, -radius);
      ctx.lineTo(k + radius, radius);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(k + radius, -radius);
      ctx.lineTo(k, radius);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Stem / leaf accent on top
  if (level === 0 || level === 1 || level === 5 || level === 6 || level === 8) {
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(radius * 0.18, -radius * 0.88, radius * 0.24, radius * 0.11, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Minimalist cute eyes & smile (proportionally scaled)
  if (radius >= 16) {
    const eyeY = -radius * 0.06;
    const eyeX = radius * 0.28;
    const eyeR = Math.max(1.6, radius * 0.075);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();

    // Eye catchlight
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eyeX - eyeR * 0.25, eyeY - eyeR * 0.25, eyeR * 0.35, 0, Math.PI * 2);
    ctx.arc(eyeX - eyeR * 0.25, eyeY - eyeR * 0.25, eyeR * 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Smile curve
    ctx.beginPath();
    ctx.arc(0, eyeY + radius * 0.1, radius * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.lineWidth = Math.max(1.3, radius * 0.05);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
  }

  // Specular shine spot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.35, -radius * 0.38, radius * 0.22, radius * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
