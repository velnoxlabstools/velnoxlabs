export type ShapeMode = 'circle' | 'square' | 'triangle';

export type RankTierKey = 'worldRecord' | 'grandmaster' | 'pro' | 'good' | 'keepTrying';

export type StrokeErrorReason = 'tooSmall' | 'incomplete' | 'tooClose' | null;

export interface StrokePoint {
  x: number;
  y: number;
  errorNorm: number; // 0 = perfect, 1 = off-track
}

export interface EvaluationResult {
  valid: boolean;
  errorReason: StrokeErrorReason;
  scorePercent: number;
  shapeScore: number;
  symmetryScore: number;
  closureScore: number;
  estimatedScale: number;
  bestTiltRad: number;
  rankKey: RankTierKey;
  coloredPoints: StrokePoint[];
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a < -Math.PI) a += Math.PI * 2;
  if (a > Math.PI) a -= Math.PI * 2;
  return a;
}

/**
 * Exact polar radial multiplier r(theta) / apothem for a regular N-gon centered at origin.
 */
function polygonRadialUnit(phi: number, sides: number, rotOffsetRad: number): number {
  const sector = (Math.PI * 2) / sides;
  const shifted = phi - rotOffsetRad;
  // Angle offset from nearest face normal, constrained to [-sector/2, sector/2]
  const wrapped = normalizeAngle(shifted);
  const k = Math.round(wrapped / sector);
  const delta = wrapped - k * sector;
  const safeCos = Math.max(0.25, Math.cos(delta));
  return 1 / safeCos;
}

function getRankTier(scorePercent: number): RankTierKey {
  if (scorePercent >= 97.0) return 'worldRecord';
  if (scorePercent >= 93.5) return 'grandmaster';
  if (scorePercent >= 88.0) return 'pro';
  if (scorePercent >= 78.0) return 'good';
  return 'keepTrying';
}

export function accuracyToStrokeColor(errorNorm: number): string {
  const t = clamp(errorNorm, 0, 1);
  if (t <= 0.35) {
    // Vivid emerald -> lime-amber
    return '#10b981';
  }
  if (t <= 0.68) {
    return '#f59e0b';
  }
  return '#ef4444';
}

export function evaluateStroke(
  rawPoints: { x: number; y: number }[],
  center: { x: number; y: number },
  mode: ShapeMode,
  isFinal: boolean
): EvaluationResult {
  if (rawPoints.length < 4) {
    return {
      valid: false,
      errorReason: isFinal ? 'tooSmall' : null,
      scorePercent: 0,
      shapeScore: 0,
      symmetryScore: 0,
      closureScore: 0,
      estimatedScale: 100,
      bestTiltRad: 0,
      rankKey: 'keepTrying',
      coloredPoints: rawPoints.map((p) => ({ ...p, errorNorm: 0 })),
    };
  }

  let tooCloseHit = false;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const sectorCount = 36;
  const sectors = new Uint8Array(sectorCount);

  const polar = rawPoints.map((p) => {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    const dist = Math.hypot(dx, dy);
    const phi = Math.atan2(dy, dx);

    if (dist < 18) tooCloseHit = true;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;

    const sIdx = Math.floor(((phi + Math.PI) / (Math.PI * 2)) * sectorCount) % sectorCount;
    sectors[sIdx] = 1;

    return { dist, phi, dx, dy };
  });

  if (tooCloseHit) {
    return {
      valid: false,
      errorReason: 'tooClose',
      scorePercent: 0,
      shapeScore: 0,
      symmetryScore: 0,
      closureScore: 0,
      estimatedScale: 100,
      bestTiltRad: 0,
      rankKey: 'keepTrying',
      coloredPoints: rawPoints.map((p) => ({ ...p, errorNorm: 1 })),
    };
  }

  let covered = 0;
  for (let i = 0; i < sectorCount; i += 1) {
    if (sectors[i] === 1) covered += 1;
  }
  const angularCoverage = covered / sectorCount;

  const bboxSpan = Math.max(maxX - minX, maxY - minY);
  if (isFinal && bboxSpan < 56) {
    return {
      valid: false,
      errorReason: 'tooSmall',
      scorePercent: 0,
      shapeScore: 0,
      symmetryScore: 0,
      closureScore: 0,
      estimatedScale: 80,
      bestTiltRad: 0,
      rankKey: 'keepTrying',
      coloredPoints: rawPoints.map((p) => ({ ...p, errorNorm: 0.9 })),
    };
  }

  if (isFinal && angularCoverage < 0.78) {
    return {
      valid: false,
      errorReason: 'incomplete',
      scorePercent: 0,
      shapeScore: 0,
      symmetryScore: 0,
      closureScore: 0,
      estimatedScale: 100,
      bestTiltRad: 0,
      rankKey: 'keepTrying',
      coloredPoints: rawPoints.map((p) => ({ ...p, errorNorm: 0.8 })),
    };
  }

  const n = polar.length;
  let bestScale = 100;
  let bestRmsRel = 1;
  let bestTiltRad = 0;
  let bestExpected: number[] = [];

  if (mode === 'circle') {
    let sumR = 0;
    for (const pt of polar) sumR += pt.dist;
    const meanR = sumR / n;
    bestScale = meanR;

    let sumSq = 0;
    bestExpected = new Array(n).fill(meanR);
    for (let i = 0; i < n; i += 1) {
      const diff = polar[i].dist - meanR;
      sumSq += diff * diff;
    }
    bestRmsRel = Math.sqrt(sumSq / n) / Math.max(meanR, 1);
  } else {
    const sides = mode === 'square' ? 4 : 3;
    // Standard face normal orientation: square edges parallel to axes (0 deg), triangle pointing up (bottom face normal = +90 deg = PI/2)
    const baseRot = mode === 'square' ? 0 : Math.PI / 2;
    const tiltSteps = [-15, -12, -9, -6, -3, 0, 3, 6, 9, 12, 15];

    for (const deg of tiltSteps) {
      const tiltRad = (deg * Math.PI) / 180;
      const rot = baseRot + tiltRad;
      const unitFactors = new Array<number>(n);
      let sumApothem = 0;

      for (let i = 0; i < n; i += 1) {
        const uf = polygonRadialUnit(polar[i].phi, sides, rot);
        unitFactors[i] = uf;
        sumApothem += polar[i].dist / uf;
      }

      const apothem = sumApothem / n;
      let sumSq = 0;
      const expArr = new Array<number>(n);
      for (let i = 0; i < n; i += 1) {
        const expD = apothem * unitFactors[i];
        expArr[i] = expD;
        const diff = polar[i].dist - expD;
        sumSq += diff * diff;
      }
      const rmsRel = Math.sqrt(sumSq / n) / Math.max(apothem, 1);
      if (rmsRel < bestRmsRel) {
        bestRmsRel = rmsRel;
        bestScale = apothem;
        bestTiltRad = tiltRad;
        bestExpected = expArr;
      }
    }
  }

  // Center symmetry check via sampled centroid
  let sumX = 0;
  let sumY = 0;
  for (const pt of polar) {
    sumX += pt.dx;
    sumY += pt.dy;
  }
  const centroidOffset = Math.hypot(sumX / n, sumY / n) / Math.max(bestScale, 1);

  // Closure check
  const startPt = rawPoints[0];
  const endPt = rawPoints[n - 1];
  const gapRel = Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y) / Math.max(2 * bestScale, 1);

  const shapeSensitivity = mode === 'circle' ? 1.85 : 2.15;
  const shapeScore = clamp(100 * Math.exp(-shapeSensitivity * bestRmsRel), 0, 100);
  const symmetryScore = clamp(100 * Math.exp(-1.45 * centroidOffset), 0, 100);
  const closureScore = isFinal
    ? clamp(100 * (angularCoverage * 0.72 + Math.max(0, 1 - gapRel * 1.15) * 0.28), 0, 100)
    : clamp(shapeScore * 0.96, 0, 100);

  let rawPercent = isFinal
    ? shapeScore * 0.66 + symmetryScore * 0.19 + closureScore * 0.15
    : shapeScore * 0.8 + symmetryScore * 0.2;

  // Gentle anti-tilt penalty on polygons so upside-down triangles don't inflate
  if (mode !== 'circle') {
    const tiltPenalty = Math.abs(bestTiltRad) * 8;
    rawPercent = clamp(rawPercent - tiltPenalty, 0, 99.9);
  }

  const scorePercent = Number(clamp(rawPercent, 0, 99.9).toFixed(1));

  const coloredPoints: StrokePoint[] = rawPoints.map((p, idx) => {
    const exp = bestExpected[idx] ?? bestScale;
    const relErr = Math.abs(polar[idx].dist - exp) / Math.max(exp * 0.17, 10);
    return {
      x: p.x,
      y: p.y,
      errorNorm: clamp(relErr, 0, 1),
    };
  });

  return {
    valid: true,
    errorReason: null,
    scorePercent,
    shapeScore: Number(shapeScore.toFixed(1)),
    symmetryScore: Number(symmetryScore.toFixed(1)),
    closureScore: Number(closureScore.toFixed(1)),
    estimatedScale: bestScale,
    bestTiltRad,
    rankKey: getRankTier(scorePercent),
    coloredPoints,
  };
}
