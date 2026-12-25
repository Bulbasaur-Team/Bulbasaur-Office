import Phaser from "phaser";
import { isNewYearSeason } from "../data/newYearSeason";
import {
  formatGiftCountdown,
  giftPhaseAt,
  NY_GIFT_AT,
  NY_GIFT_FILE,
  NY_GIFT_TEXTURE,
  NY_TREE_AT,
  NY_TREE_REACH,
  type GiftPhase,
  type NewYearGiftState,
} from "../data/newYearGift";
import { WARDROBE_ITEMS } from "../data/wardrobe";
import * as api from "../net/api";
import { publicPath } from "../publicPath";
import { BC_COIN_SRC } from "./BulbaCoins";
import { isTouch } from "./TouchControls";

interface ConfettiBit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
}

const CONFETTI_COLORS = ["#e23b3b", "#f2c14e", "#3d9a4a", "#fff6d8", "#7ec8e3", "#f07a3a"];

// Подарок под ёлкой: спрайт только у того, кто ещё не забрал, кнопка у ёлки
// и модалка с содержимым после «Забрать подарок».
export class NewYearGift {
  isOpen = false;

  private state: NewYearGiftState | null = null;
  private clockOffset = 0;
  private locationId: string | null = null;
  private sprite: Phaser.GameObjects.Image | null = null;
  private error: string | null = null;
  private claiming = false;
  private hintText: string | null = null;
  private wardrobeRewardCodes: string[] = [];

  private root = document.getElementById("nyGift")!;
  private greetingEl = document.getElementById("nyGiftGreeting")!;
  private rewardsEl = document.getElementById("nyGiftRewards")!;
  private button = document.getElementById("treeGiftBtn") as HTMLButtonElement;
  private equipButton = document.getElementById("nyGiftEquip") as HTMLButtonElement;
  private confetti = document.getElementById("nyGiftConfetti") as HTMLCanvasElement | null;
  private confettiBits: ConfettiBit[] = [];
  private confettiRaf = 0;
  private confettiLast = 0;

  constructor(
    private scene: Phaser.Scene,
    private onBalance: (balance: number) => void,
    private onAppearance: (appearance: import("../data/wardrobe").PlayerAppearance) => void,
  ) {
    (document.getElementById("nyGiftImg") as HTMLImageElement).src = publicPath(NY_GIFT_FILE);
    document.getElementById("nyGiftClose")!.onclick = () => this.close();
    document.getElementById("nyGiftOk")!.onclick = () => this.close();
    this.equipButton.onclick = () => void this.equipPajama();
    this.button.onclick = () => {
      if (this.phase() === "ready" && !this.claiming && !this.isOpen) void this.claim();
    };
  }

  onLocation(locationId: string): void {
    this.locationId = locationId;
    this.hideButton();
    this.syncSprite();
    if (locationId === "main-office" && isNewYearSeason() && api.isAuthenticated()) {
      void this.refresh();
    }
  }

  syncSprite(): void {
    const show = this.atTree() && this.phase() === "ready";
    if (!show) {
      this.sprite?.setVisible(false);
      return;
    }
    if (!this.scene.textures.exists(NY_GIFT_TEXTURE)) return;
    if (!this.sprite) {
      this.sprite = this.scene.add
        .image(NY_GIFT_AT.x, NY_GIFT_AT.y, NY_GIFT_TEXTURE)
        .setOrigin(0.5, 1)
        .setDepth(NY_GIFT_AT.y);
    }
    this.sprite.setVisible(true);
  }

  /**
   * Игрок у ёлки в сезон, и ей есть что сказать (отсчёт или кнопка).
   * Кнопку «Забрать подарок» показывает сама.
   */
  engage(x: number, y: number): boolean {
    if (!this.near(x, y)) {
      this.hideButton();
      this.hintText = null;
      return false;
    }
    const phase = this.phase();
    if (phase === "countdown") {
      this.hideButton();
      const left = Date.parse(this.state!.availableAt) - this.now();
      this.hintText = formatGiftCountdown(left);
      return true;
    }
    if (phase === "ready") {
      this.showButton();
      this.hintText = this.error;
      return true;
    }
    this.hideButton();
    this.hintText = null;
    return false;
  }

  hint(): string | null {
    return this.hintText;
  }

  /** Space/Enter у ёлки. true — клавиша съедена (отсчёт или забор). */
  tryActivate(x: number, y: number): boolean {
    if (!this.near(x, y) || this.isOpen) return false;
    const phase = this.phase();
    if (phase === "countdown") return true;
    if (phase !== "ready" || this.claiming) return phase === "ready";
    void this.claim();
    return true;
  }

  hideButton(): void {
    this.button.classList.add("hidden");
  }

  private async refresh(): Promise<void> {
    try {
      this.apply(await api.fetchNewYearGift());
    } catch {
      // без статуса подарок просто не показываем
    }
  }

  private async claim(): Promise<void> {
    this.claiming = true;
    this.button.disabled = true;
    this.error = null;
    try {
      const state = await api.claimNewYearGift();
      this.apply(state);
      this.onBalance(state.balance);
      this.hideButton();
      this.open(state);
    } catch (e) {
      await this.refresh();
      if (this.phase() !== "claimed") {
        this.error = e instanceof Error ? e.message : "Не удалось забрать подарок";
      }
    } finally {
      this.claiming = false;
      this.button.disabled = false;
    }
  }

  private apply(state: NewYearGiftState): void {
    this.state = state;
    const serverNow = Date.parse(state.serverNow);
    if (!Number.isNaN(serverNow)) this.clockOffset = serverNow - Date.now();
    this.syncSprite();
  }

  private open(state: NewYearGiftState): void {
    this.greetingEl.textContent = state.greeting;
    this.rewardsEl.replaceChildren();
    this.wardrobeRewardCodes = state.rewards.filter((reward) => reward.kind === "WARDROBE").map((reward) => reward.code);
    for (const reward of state.rewards) {
      const row = document.createElement("li");
      row.className = `ny-gift-reward ${reward.kind === "WARDROBE" ? "ny-gift-clothing" : "ny-gift-coins"}`;
      if (reward.kind === "COINS") {
        const img = document.createElement("img");
        img.className = "ny-gift-coin";
        img.src = BC_COIN_SRC;
        img.alt = "";
        row.append(img);
      } else if (reward.kind === "WARDROBE") {
        const file = WARDROBE_ITEMS.find((item) => item.code === reward.code)?.file;
        if (file) {
          const img = document.createElement("img");
          img.src = publicPath(`assets/${file}`);
          img.alt = "";
          row.append(img);
        }
        const badge = document.createElement("span");
        badge.className = "ny-gift-exclusive";
        badge.textContent = "Эксклюзив";
        const details = document.createElement("div");
        details.className = "ny-gift-reward-details";
        details.append(badge);
        row.append(details);
      }
      const title = document.createElement("span");
      title.className = "ny-gift-reward-title";
      title.textContent = reward.title;
      if (reward.kind === "WARDROBE") {
        row.querySelector(".ny-gift-reward-details")!.append(title);
      } else {
        row.append(title);
      }
      this.rewardsEl.append(row);
    }
    this.equipButton.classList.toggle("hidden", this.wardrobeRewardCodes.length === 0);
    this.isOpen = true;
    this.root.classList.remove("hidden");
    this.launchConfetti();
    window.addEventListener("keydown", this.onKey, true);
  }

  close(): void {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.stopConfetti();
    this.root.classList.add("hidden");
    window.removeEventListener("keydown", this.onKey, true);
  }

  private async equipPajama(): Promise<void> {
    this.equipButton.disabled = true;
    try {
      let appearance: import("../data/wardrobe").PlayerAppearance | null = null;
      for (const code of this.wardrobeRewardCodes) {
        const category = WARDROBE_ITEMS.find((item) => item.code === code)?.category;
        if (!category) continue;
        const result = await api.equipWardrobeItem(category, code);
        appearance = result.appearance;
      }
      if (appearance) this.onAppearance(appearance);
      this.equipButton.textContent = "Надето!";
    } finally {
      this.equipButton.disabled = false;
    }
  }

  private launchConfetti(): void {
    const canvas = this.confetti;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const w = (canvas.width = this.root.clientWidth);
    const h = (canvas.height = this.root.clientHeight);
    const cx = w / 2;
    const cy = h * 0.38;
    this.confettiBits = [];
    for (let i = 0; i < 160; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 9;
      this.confettiBits.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.4,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      });
    }
    this.confettiLast = performance.now();
    cancelAnimationFrame(this.confettiRaf);
    const loop = (): void => {
      const now = performance.now();
      const frame = Math.min((now - this.confettiLast) / 16.67, 3);
      this.confettiLast = now;
      ctx.clearRect(0, 0, w, h);
      const alive: ConfettiBit[] = [];
      for (const bit of this.confettiBits) {
        bit.vy += 0.28 * frame;
        bit.vx *= 0.99;
        bit.x += bit.vx * frame;
        bit.y += bit.vy * frame;
        bit.rot += bit.vrot * frame;
        if (bit.y - bit.size > h) continue;
        alive.push(bit);
        ctx.save();
        ctx.translate(bit.x, bit.y);
        ctx.rotate(bit.rot);
        ctx.fillStyle = bit.color;
        ctx.fillRect(-bit.size / 2, -bit.size / 2, bit.size, bit.size * 0.62);
        ctx.restore();
      }
      this.confettiBits = alive;
      if (alive.length && this.isOpen) this.confettiRaf = requestAnimationFrame(loop);
      else ctx.clearRect(0, 0, w, h);
    };
    this.confettiRaf = requestAnimationFrame(loop);
  }

  private stopConfetti(): void {
    cancelAnimationFrame(this.confettiRaf);
    this.confettiRaf = 0;
    this.confettiBits = [];
    const canvas = this.confetti;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
  }

  private onKey = (e: KeyboardEvent): void => {
    if (!this.isOpen) return;
    if (e.key === "Escape" || e.key === "Enter" || e.code === "Space") {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    }
  };

  private showButton(): void {
    this.button.classList.remove("hidden");
    if (isTouch()) {
      this.button.style.left = "";
      this.button.style.top = "";
      return;
    }
    const canvas = this.scene.game.canvas;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const x = NY_GIFT_AT.x;
    const y = NY_GIFT_AT.y - 36;
    this.button.style.left = `${r.left + (x / this.scene.scale.width) * r.width}px`;
    this.button.style.top = `${r.top + (y / this.scene.scale.height) * r.height}px`;
  }

  private atTree(): boolean {
    return this.locationId === "main-office" && isNewYearSeason();
  }

  private near(x: number, y: number): boolean {
    if (!this.atTree() || !this.state) return false;
    const dx = x - NY_TREE_AT.x;
    const dy = y - NY_TREE_AT.y;
    return dx * dx + dy * dy < NY_TREE_REACH * NY_TREE_REACH;
  }

  private phase(): GiftPhase | null {
    if (!this.state) return null;
    return giftPhaseAt(this.state, this.now());
  }

  private now(): number {
    return Date.now() + this.clockOffset;
  }
}
