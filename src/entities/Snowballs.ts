import Phaser from "phaser";
import {
  SNOW_SPLAT_TEXTURE,
  SNOWBALL,
  snowBlockedAt,
  snowMuzzle,
  snowPathHitsWall,
  snowPoint,
  snowVelocity,
} from "../data/snowball";
import type { Rect } from "../scenes/LocationLoader";

/** Чужой игрок для проверки попадания. facingRight — flipX персонажа. */
export interface SnowTarget {
  id: string;
  x: number;
  y: number;
  facingRight: boolean;
}

export interface SnowHooks {
  onLand: (throwId: string, x: number, y: number) => void;
  onHit: (throwId: string, targetId: string, offsetX: number, offsetY: number) => void;
}

interface Flight {
  throwId: string;
  owner: boolean;
  loc: string;
  x0: number;
  y0: number;
  vx: number;
  vz: number;
  elapsed: number;
  acc: number;
  done: boolean;
  sprite: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
}

interface Splat {
  throwId: string;
  loc: string;
  x: number;
  y: number;
  expiresAt: number;
  image: Phaser.GameObjects.Image | null;
}

const STEP = 1 / 90;

/**
 * Снежки: прицел дугой, полёт по параболе, пятна на полу.
 * Попадание в игрока решает бросивший; пятно на теле вешает сцена.
 * В мультиплеере сервер подтверждает пятно и пишет лог.
 */
export class Snowballs {
  private aimed = false;
  private pointerY = 0;
  private viewH = 1;
  private walls: Rect[] = [];
  private loc = "";
  private flights: Flight[] = [];
  private splats: Splat[] = [];
  private preview: Phaser.GameObjects.Graphics;
  private hooks: SnowHooks = { onLand: () => {}, onHit: () => {} };

  constructor(private scene: Phaser.Scene) {
    this.preview = scene.add.graphics().setDepth(1_500_000);
  }

  setHooks(hooks: SnowHooks): void {
    this.hooks = hooks;
  }

  /** Курсор уже двигали — угол берётся с высоты курсора, иначе остаётся 45°. */
  armAim(): void {
    this.aimed = true;
  }

  sample(pointerY: number, viewH: number): void {
    if (!this.aimed) return;
    this.pointerY = pointerY;
    this.viewH = Math.max(1, viewH);
  }

  angleDeg(): number {
    if (!this.aimed) return SNOWBALL.angleDefault;
    const t = Phaser.Math.Clamp(this.pointerY / this.viewH, 0, 1);
    return Phaser.Math.Clamp(SNOWBALL.angleMax - t * (SNOWBALL.angleMax - SNOWBALL.angleMin), SNOWBALL.angleMin, SNOWBALL.angleMax);
  }

  /** Смена локации: свой ещё летящий снежок оседает там, откуда ушли. */
  bind(loc: string, walls: Rect[]): void {
    const flying = this.flights;
    this.flights = [];
    for (const flight of flying) {
      if (flight.owner && !flight.done) {
        const prev = snowPoint(flight.x0, flight.y0, flight.vx, flight.vz, flight.elapsed);
        flight.done = true;
        flight.sprite.destroy();
        flight.shadow.destroy();
        this.addSplat(flight.throwId, prev.x, flight.y0, Date.now() + SNOWBALL.floorTtlMs, flight.loc);
        this.hooks.onLand(flight.throwId, prev.x, flight.y0);
      } else {
        flight.sprite.destroy();
        flight.shadow.destroy();
      }
    }
    this.loc = loc;
    this.walls = walls;
    this.redrawSplats();
  }

  /** Бросок с этой машины. owner — мы сами репортим попадание и пятно. */
  launch(throwId: string, x: number, y: number, facingRight: boolean, angleDeg: number, owner: boolean): void {
    if (!this.scene.textures.exists("item-snowball")) return;
    const origin = snowMuzzle(x, y, facingRight);
    const blocked = snowBlockedAt(x, y, origin.x, origin.y, this.walls);
    if (blocked) {
      if (owner) {
        this.addSplat(throwId, blocked.x, blocked.y, Date.now() + SNOWBALL.floorTtlMs, this.loc);
        this.hooks.onLand(throwId, blocked.x, blocked.y);
      }
      return;
    }
    const { vx, vz } = snowVelocity(angleDeg, facingRight);
    const texW = this.scene.textures.get("item-snowball").getSourceImage().width;
    const sprite = this.scene.add.image(origin.x, origin.y - SNOWBALL.z0, "item-snowball")
      .setScale((SNOWBALL.radius * 2) / texW)
      .setDepth(1_200_000);
    const shadow = this.scene.add.ellipse(origin.x, origin.y + 8, 24, 10, 0x000000, 0.28).setDepth(1_199_000);
    this.flights.push({
      throwId, owner, loc: this.loc, x0: origin.x, y0: origin.y, vx, vz,
      elapsed: 0, acc: 0, done: false, sprite, shadow,
    });
  }

  /** Чужой бросок уже дорисован локально — повторно не запускаем. */
  hasFlight(throwId: string): boolean {
    return this.flights.some((f) => f.throwId === throwId);
  }

  dismissFlight(throwId: string): void {
    const flight = this.flights.find((f) => f.throwId === throwId);
    if (!flight) return;
    flight.done = true;
    flight.sprite.destroy();
    flight.shadow.destroy();
    this.flights = this.flights.filter((f) => f !== flight);
  }

  update(delta: number, players: SnowTarget[]): void {
    this.pruneSplats();
    for (const flight of this.flights) {
      flight.acc += delta / 1000;
      let guard = 0;
      while (flight.acc >= STEP && !flight.done && guard++ < 8) {
        flight.acc -= STEP;
        this.step(flight, players);
      }
    }
    this.flights = this.flights.filter((f) => !f.done);
  }

  showAim(x: number, y: number, facingRight: boolean, players: SnowTarget[]): void {
    this.preview.clear();
    const angle = this.angleDeg();
    const origin = snowMuzzle(x, y, facingRight);
    const { vx, vz } = snowVelocity(angle, facingRight);
    const dt = 0.045;
    const muzzleHit = snowBlockedAt(x, y, origin.x, origin.y, this.walls);
    if (muzzleHit) {
      this.preview.fillStyle(0xffffff, 0.9);
      this.preview.fillCircle(muzzleHit.x, muzzleHit.y, 4);
      return;
    }
    let prevX = origin.x;
    let prevY = origin.y;
    for (let t = dt; t < SNOWBALL.maxSeconds; t += dt) {
      const p = snowPoint(origin.x, origin.y, vx, vz, t);
      if (snowPathHitsWall(prevX, prevY, p.x, p.y, this.walls)) break;
      prevX = p.x;
      prevY = p.y;
      const hit = players.find((pl) => this.hitsBody(p.x, p.y, p.z, pl));
      if (hit) {
        this.preview.fillStyle(0xfff2b0, 0.95);
        this.preview.fillCircle(p.x, p.y - Math.max(p.z, 0), 4);
        break;
      }
      if (p.z <= 0) {
        this.preview.fillStyle(0xffffff, 0.9);
        this.preview.fillCircle(p.x, p.y, 3.5);
        break;
      }
      this.preview.fillStyle(0xffffff, 0.72);
      this.preview.fillCircle(p.x, p.y - p.z, 2.4);
    }
  }

  hideAim(): void {
    this.preview.clear();
  }

  addSplat(throwId: string, x: number, y: number, expiresAt: number, loc = this.loc): void {
    const existing = this.splats.find((s) => s.throwId === throwId);
    if (existing) {
      existing.expiresAt = expiresAt;
      existing.x = x;
      existing.y = y;
      existing.image?.setPosition(x, y).setDepth(SNOWBALL.floorDepth);
      return;
    }
    const splat: Splat = { throwId, loc, x, y, expiresAt, image: null };
    this.splats.push(splat);
    if (loc === this.loc) this.spawnSplatImage(splat);
  }

  /** Снапшот комнаты: пятна этой локации заменяются серверными. */
  applySplatSnapshot(items: { throwId: string; x: number; y: number; expiresAt: number }[]): void {
    for (const splat of this.splats) {
      if (splat.loc === this.loc) splat.image?.destroy();
    }
    this.splats = this.splats.filter((s) => s.loc !== this.loc);
    for (const item of items) this.addSplat(item.throwId, item.x, item.y, item.expiresAt);
  }

  removeSplat(throwId: string): void {
    const splat = this.splats.find((s) => s.throwId === throwId);
    if (!splat) return;
    splat.image?.destroy();
    this.splats = this.splats.filter((s) => s !== splat);
  }

  private step(flight: Flight, players: SnowTarget[]): void {
    const t = flight.elapsed + STEP;
    if (t > SNOWBALL.maxSeconds) {
      const prev = snowPoint(flight.x0, flight.y0, flight.vx, flight.vz, flight.elapsed);
      this.finishLand(flight, prev.x, flight.y0);
      return;
    }
    const prev = snowPoint(flight.x0, flight.y0, flight.vx, flight.vz, flight.elapsed);
    const p = snowPoint(flight.x0, flight.y0, flight.vx, flight.vz, t);
    if (snowPathHitsWall(prev.x, prev.y, p.x, p.y, this.walls)) {
      this.finishLand(flight, prev.x, flight.y0);
      return;
    }
    if (flight.owner) {
      for (const pl of players) {
        if (!this.hitsBody(p.x, p.y, p.z, pl)) continue;
        this.finishHit(flight, pl, p.x, p.z);
        return;
      }
    }
    if (p.z <= 0) {
      this.finishLand(flight, p.x, flight.y0);
      return;
    }
    flight.elapsed = t;
    flight.sprite.setPosition(p.x, p.y - p.z);
    flight.shadow.setPosition(p.x, p.y + 6);
    const squash = Math.max(0.45, 1 - p.z / 220);
    flight.shadow.setScale(squash);
    flight.shadow.setAlpha(0.28 * squash);
  }

  private hitsBody(x: number, y: number, z: number, pl: SnowTarget): boolean {
    if (z < 0 || z > SNOWBALL.hitZ) return false;
    return Math.hypot(x - pl.x, y - pl.y) <= SNOWBALL.bodyReach;
  }

  private finishHit(flight: Flight, pl: SnowTarget, x: number, z: number): void {
    const oxWorld = x - pl.x;
    const oy = (flight.y0 - z) - pl.y;
    const ox = pl.facingRight ? -oxWorld : oxWorld;
    flight.done = true;
    flight.sprite.destroy();
    flight.shadow.destroy();
    this.hooks.onHit(
      flight.throwId,
      pl.id,
      Phaser.Math.Clamp(ox, -28, 28),
      Phaser.Math.Clamp(oy, -40, 32),
    );
  }

  private finishLand(flight: Flight, x: number, y: number): void {
    if (flight.done) return;
    flight.done = true;
    flight.sprite.destroy();
    flight.shadow.destroy();
    if (!flight.owner) return;
    const expiresAt = Date.now() + SNOWBALL.floorTtlMs;
    this.addSplat(flight.throwId, x, y, expiresAt, flight.loc);
    this.hooks.onLand(flight.throwId, x, y);
  }

  private spawnSplatImage(splat: Splat): void {
    if (!this.scene.textures.exists(SNOW_SPLAT_TEXTURE)) return;
    const texW = this.scene.textures.get(SNOW_SPLAT_TEXTURE).getSourceImage().width;
    splat.image = this.scene.add.image(splat.x, splat.y, SNOW_SPLAT_TEXTURE)
      .setOrigin(0.5, 0.65)
      .setScale((SNOWBALL.radius * 2 * 1.35) / texW)
      .setDepth(SNOWBALL.floorDepth);
  }

  private redrawSplats(): void {
    const now = Date.now();
    this.splats = this.splats.filter((s) => now < s.expiresAt);
    for (const splat of this.splats) {
      splat.image?.destroy();
      splat.image = null;
      if (splat.loc === this.loc) this.spawnSplatImage(splat);
    }
  }

  private pruneSplats(): void {
    const now = Date.now();
    for (const splat of this.splats) {
      if (now < splat.expiresAt) continue;
      splat.image?.destroy();
    }
    this.splats = this.splats.filter((s) => now < s.expiresAt);
  }
}
