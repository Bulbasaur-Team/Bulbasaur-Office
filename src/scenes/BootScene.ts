import Phaser from "phaser";
import { ALL_SPRITES, SPRITE_FILES } from "../entities/sprites";
import { CLOCK_ASSETS } from "../entities/WallClock";
import { LOCATIONS } from "../data/locations";
import { ITEM_TYPES } from "../data/items";
import {
  BODY_FILE,
  BODY_NO_EARS_FILE,
  BODY_NO_EARS_TEXTURE,
  BODY_TEXTURE,
  textureKeyForItem,
  WARDROBE_ITEMS,
} from "../data/wardrobe";
import { BULBA_CAT } from "../data/bulbaCat";
import { isNewYearSeason } from "../data/newYearSeason";
import { NY_GIFT_FILE, NY_GIFT_TEXTURE } from "../data/newYearGift";
import { publicPath } from "../publicPath";
import { setBootProgress } from "../ui/BootLoader";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload(): void {
    // overlay и коллизии могут появиться позже — их отсутствие не фатально.
    this.load.on("loaderror", () => {});
    this.load.on("progress", (value: number) => setBootProgress(value));

    for (const loc of LOCATIONS) {
      // Парковка — не локация, а способ перемещения: её фон лежит в корне assets.
      if (loc.isParking) {
        this.load.image(loc.bg, publicPath("assets/fastTravel.png"));
        continue;
      }

      // Ассеты каждой локации лежат в assets/locations/<id>/.
      const dir = publicPath(`assets/locations/${loc.id}`);
      // Новогодний фон главного офиса — копия карты, в неё кладётся ёлка.
      const bgFile =
        loc.id === "main-office" && isNewYearSeason() ? "background-ny.png" : "background.png";
      this.load.image(loc.bg, `${dir}/${bgFile}`);
      if (loc.id === "day-x-hall") {
        this.load.image("day-x-hall-bg-watching", `${dir}/background-watching.png`);
        this.load.image("day-x-hall-overlay-watching", `${dir}/overlay-watching.png`);
      }
      if (loc.overlay) {
        this.load.image(loc.overlay, `${dir}/overlay.png`);
      }
      if (loc.map) {
        this.load.tilemapTiledJSON(loc.map, `${dir}/collisions.tmj`);
      }
    }

    for (const key of ALL_SPRITES) {
      this.load.image(key, publicPath(`assets/${SPRITE_FILES[key]}`));
    }
    for (let i = 0; i < BULBA_CAT.textures.length; i++) {
      this.load.image(BULBA_CAT.textures[i], publicPath(BULBA_CAT.files[i]));
    }

    this.load.image(BODY_TEXTURE, publicPath(`assets/${BODY_FILE}`));
    this.load.image(BODY_NO_EARS_TEXTURE, publicPath(`assets/${BODY_NO_EARS_FILE}`));
    for (const item of WARDROBE_ITEMS) {
      this.load.image(textureKeyForItem(item.code), publicPath(`assets/${item.file}`));
    }

    for (const def of Object.values(ITEM_TYPES)) {
      this.load.image(def.texture, publicPath(`assets/items/${def.file}`));
    }
    this.load.image(NY_GIFT_TEXTURE, publicPath(NY_GIFT_FILE));
    this.load.image("snow-splat", publicPath("assets/items/snow-splat.png"));
    this.load.image("snow-hit", publicPath("assets/items/snow-hit.png"));

    for (const { key, file } of CLOCK_ASSETS) {
      this.load.image(key, publicPath(`assets/${file}`));
    }
  }

  create(): void {
    this.scene.start("World");
  }
}
