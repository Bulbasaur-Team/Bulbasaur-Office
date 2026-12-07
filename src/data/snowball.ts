import type { Rect } from "../scenes/LocationLoader";

/** Баллистика снежка. Сила фиксирована, игрок выбирает только угол возвышения. */
export const SNOWBALL = {
  speed: 740,          // начальная скорость, px/с
  gravity: 1050,       // ускорение падения по оси z, px/с²
  z0: 18,              // высота вылета над центром спрайта
  radius: 12,          // в полёте, в 1.5 раза больше исходных 8
  hitZ: 52,            // выше этого снежок пролетает над головой
  bodyReach: 44,       // радиус попадания в игрока (тело + снежок)
  muzzle: 28,          // на сколько px впереди игрока снежок вылетает
  maxSeconds: 4,
  maxCarry: 100,
  floorDepth: 1,       // выше фона и ниже любого игрока (их depth — это y или DEPTH.player)
  floorTtlMs: 30 * 60 * 1000,
  playerTtlMs: 30 * 60 * 1000,
  angleMin: 10,
  angleMax: 80,
  angleDefault: 45,
} as const;

export const SNOW_SPLAT_TEXTURE = "snow-splat";
export const SNOW_HIT_TEXTURE = "snow-hit";

export interface SnowPoint {
  x: number;
  y: number;
  z: number;
}

/** Скорость по оси x (куда смотрит персонаж) и по высоте z. */
export function snowVelocity(angleDeg: number, facingRight: boolean): { vx: number; vz: number } {
  const rad = (angleDeg * Math.PI) / 180;
  const dir = facingRight ? 1 : -1;
  return {
    vx: dir * SNOWBALL.speed * Math.cos(rad),
    vz: SNOWBALL.speed * Math.sin(rad),
  };
}

/** Точка вылета: чуть впереди персонажа, чтобы снежок не рождался внутри него. */
export function snowMuzzle(x: number, y: number, facingRight: boolean): { x: number; y: number } {
  return { x: x + (facingRight ? SNOWBALL.muzzle : -SNOWBALL.muzzle), y };
}

/** Положение снежка через t секунд. y не меняется: бросок только влево или вправо. */
export function snowPoint(x0: number, y0: number, vx: number, vz: number, t: number): SnowPoint {
  return {
    x: x0 + vx * t,
    y: y0,
    z: SNOWBALL.z0 + vz * t - 0.5 * SNOWBALL.gravity * t * t,
  };
}

export function circleHitsRect(cx: number, cy: number, r: number, rect: Rect): boolean {
  const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - nx;
  const dy = cy - ny;
  return dx * dx + dy * dy < r * r;
}

export function snowHitsWall(x: number, y: number, walls: Rect[]): boolean {
  for (const wall of walls) {
    if (circleHitsRect(x, y, SNOWBALL.radius, wall)) return true;
  }
  return false;
}

/**
 * Первая точка отрезка, ещё не задевшая стену.
 * null — весь отрезок свободен. Так снежок не стартует уже по ту сторону стены.
 */
export function snowBlockedAt(
  x0: number, y0: number, x1: number, y1: number, walls: Rect[],
): { x: number; y: number } | null {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / (SNOWBALL.radius * 0.5)));
  let lastX = x0;
  let lastY = y0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    if (snowHitsWall(x, y, walls)) return { x: lastX, y: lastY };
    lastX = x;
    lastY = y;
  }
  return null;
}

/** Отрезок полёта: шаг короче радиуса, иначе тонкая стена пропускает снежок. */
export function snowPathHitsWall(x0: number, y0: number, x1: number, y1: number, walls: Rect[]): boolean {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / (SNOWBALL.radius * 0.5)));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (snowHitsWall(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, walls)) return true;
  }
  return false;
}
