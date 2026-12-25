import Phaser from "phaser";
import { isNewYearSeason } from "../data/newYearSeason";

/** Лёгкий процедурный снег для главного офиса в новогодний сезон. */
export class Snowfall {
  private readonly scene: Phaser.Scene;
  private readonly emitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private textureReady = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  setVisible(visible: boolean): void {
    for (const emitter of this.emitters) emitter.setVisible(visible);
  }

  forLocation(locationId: string): void {
    this.setVisible(locationId === "main-office" && isNewYearSeason());
  }

  create(): void {
    if (this.textureReady) return;
    const graphics = this.scene.make.graphics({ x: 0, y: 0 });
    graphics.fillStyle(0xffffff, 1);
    graphics.fillCircle(4, 4, 3.2);
    graphics.generateTexture("season-snowflake", 8, 8);
    graphics.destroy();
    this.textureReady = true;

    const width = this.scene.scale.width;
    const makeEmitter = (
      quantity: number,
      lifespan: number,
      speedY: { min: number; max: number },
      scale: { start: number; end: number },
      alpha: { start: number; end: number },
      frequency: number,
    ) => {
      const emitter = this.scene.add.particles(0, -12, "season-snowflake", {
        alpha,
        blendMode: Phaser.BlendModes.SCREEN,
        emitZone: { source: { getRandomPoint: (point: Phaser.Types.Math.Vector2Like) => { point.x = Math.random() * width; point.y = 0; } } },
        frequency,
        lifespan,
        quantity,
        rotate: { min: -25, max: 25 },
        scale,
        speedX: { min: -8, max: 8 },
        speedY,
        tint: [0xffffff, 0xdff4ff, 0xeaf8ff],
      });
      emitter.setScrollFactor(0).setDepth(10000);
      this.emitters.push(emitter);
    };

    makeEmitter(1, 9000, { min: 18, max: 34 }, { start: 0.75, end: 0.45 }, { start: 0.52, end: 0.08 }, 170);
    makeEmitter(1, 6500, { min: 32, max: 58 }, { start: 0.45, end: 0.18 }, { start: 0.7, end: 0.12 }, 95);
    this.forLocation("");
  }

  destroy(): void {
    for (const emitter of this.emitters) emitter.destroy();
    this.emitters.length = 0;
  }
}
