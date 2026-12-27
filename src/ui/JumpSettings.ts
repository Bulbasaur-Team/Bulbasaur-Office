import { changeJumpStyle, fetchJumpSettings, type JumpSettings, type JumpStyle } from "../net/api";
import { background, gear, platform, rocket, wing } from "./JumpArt";

const names: Record<JumpStyle, string> = {
  default: "Default", space: "Space", doodle: "Doodle Jump", "new-year": "New Year", cyberpunk: "Cyberpunk",
};

export class JumpOptions {
  private panel = document.getElementById("bjOptions")!;
  private choices = document.getElementById("bjChoices")!;
  private message = document.getElementById("bjMessage")!;
  private balance = document.getElementById("bjBalance")!;
  private done = document.getElementById("bjDone")!;
  private data?: JumpSettings;
  private busy = false;
  private request = 0;
  style: JumpStyle = "default";

  constructor(private apply: (data: JumpSettings) => void, private resume: () => void) {
    this.done.onclick = () => this.resume();
    this.panel.onclick = e => { if (e.target === this.panel) this.resume(); };
  }

  get visible() { return !this.panel.classList.contains("hidden"); }

  load() {
    this.data = undefined;
    this.style = "default";
    void this.update(fetchJumpSettings());
  }

  open() {
    this.panel.classList.remove("hidden");
    this.done.focus();
    if (!this.data && !this.busy) this.load();
    else this.render();
  }

  hide() {
    this.panel.classList.add("hidden");
  }

  private async update(result: Promise<JumpSettings>) {
    const id = ++this.request;
    this.busy = true;
    this.render();
    let error = "";
    try {
      const data = await result;
      if (id !== this.request) return;
      this.data = data;
      this.style = data.selected;
      this.apply(data);
    } catch (e) {
      error = e instanceof Error ? e.message : "Не удалось загрузить стили";
    } finally {
      if (id === this.request) {
        this.busy = false;
        this.render(error);
      }
    }
  }

  private render(error = "") {
    if (!this.visible) return;
    this.choices.replaceChildren();
    const data = this.data;
    this.balance.textContent = data ? data.balance.toLocaleString("ru") + " BC" : "";
    this.message.textContent = error || (this.busy ? "Загрузка…" : "");
    if (!data) return;
    for (const style of Object.keys(names) as JumpStyle[]) {
      const row = document.createElement("button");
      const action = document.createElement("span");
      const owned = style === "default" || data.purchased.includes(style);
      const current = style === this.style;
      const price = data.price.toLocaleString("ru") + " BC";
      row.disabled = this.busy;
      row.setAttribute("aria-pressed", String(current));
      action.textContent = current ? "✓" : owned ? "Выбрать" : price;
      if (!owned) action.className = "bj-cost";
      row.append(preview(style), names[style], action);
      row.onclick = () => {
        if (this.busy || current) return;
        if (style !== "default" && !owned) {
          this.confirmPurchase(style, price, data.balance >= data.price);
        } else {
          void this.update(changeJumpStyle(style, "select"));
        }
      };
      this.choices.append(row);
    }
  }

  private confirmPurchase(style: Exclude<JumpStyle, "default">, price: string, affordable: boolean) {
    const title = document.createElement("strong");
    title.textContent = names[style];
    const back = document.createElement("button");
    back.textContent = "Назад";
    back.onclick = () => this.render();
    const buy = document.createElement("button");
    buy.className = "bj-buy";
    buy.textContent = `Купить и включить за ${price}`;
    buy.disabled = !affordable;
    buy.onclick = () => void this.update(changeJumpStyle(style, "buy"));
    this.message.textContent = affordable ? "" : "Недостаточно BC для покупки.";
    this.choices.replaceChildren(title, showcase(style), back, buy);
    back.focus();
  }
}

function showcase(style: Exclude<JumpStyle, "default">) {
  const tile = document.createElement("canvas");
  tile.className = "bj-showcase";
  tile.width = 352;
  tile.height = 184;
  const c = tile.getContext("2d")!;
  background(c, style, tile.width, tile.height);
  c.save();
  c.translate(280, 100);
  rocket(c, style);
  c.beginPath();
  c.arc(0, 0, 28, 0, 2*Math.PI);
  c.fillStyle = "#294561";
  c.fill();
  c.strokeStyle = "#bceeff";
  c.stroke();
  c.restore();
  gear(c, style, "heli", 28, 30, 42);
  gear(c, style, "jet", 98, 102, 42);
  c.save();
  c.translate(185, 56);
  wing(c, style);
  c.scale(-1, 1);
  wing(c, style);
  c.restore();
  for (const [x, y] of [[15, 75], [85, 148], [151, 75]]) {
    c.save();
    c.translate(x, y);
    platform(c, style, 68, "normal");
    c.restore();
  }
  return tile;
}

function preview(style: JumpStyle) {
  const tile = document.createElement("canvas");
  tile.width = 92;
  tile.height = 54;
  const c = tile.getContext("2d")!;
  background(c, style, 92, 54);
  c.translate(12, 33);
  if (style === "default") {
    c.fillStyle = "#c8965a";
    c.fillRect(0, 0, 68, 16);
    c.fillStyle = "#efe2c0";
    c.fillRect(29, 0, 10, 16);
    const img = document.querySelector<HTMLImageElement>("#bjHeli img")!;
    if (img.complete && img.naturalWidth) c.drawImage(img, 20, -30, 28, 28);
  } else {
    platform(c, style, 68, "normal");
    gear(c, style, "heli", 20, -30, 28);
  }
  return tile;
}
