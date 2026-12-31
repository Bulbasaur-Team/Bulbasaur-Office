import { confirmDeck, fetchDeckDevices, getLogin, revokeDeck, revokeDecks, type DeckDevice } from "../net/api";

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
});

export class DeckManager {
  isOpen = false;
  private root = document.getElementById("deckManager")!;
  private form = document.getElementById("deckForm") as HTMLFormElement;
  private code = document.getElementById("deckCode") as HTMLInputElement;
  private status = document.getElementById("deckStatus")!;
  private list = document.getElementById("deckList")!;
  private info = document.getElementById("deckInfo")!;
  private all = document.getElementById("deckRevoke") as HTMLButtonElement;
  private busy = false;
  private login = getLogin();
  private revision = 0;
  private timer?: number;

  constructor() {
    document.getElementById("deckClose")!.onclick = () => this.close();
    this.form.onsubmit = e => {
      e.preventDefault();
      void this.update("link");
    };
    this.all.onclick = () => void this.update("all");
  }

  open() {
    this.isOpen = true;
    this.root.classList.remove("hidden");
    document.getElementById("deckScroll")!.scrollTop = 0;
    window.addEventListener("keydown", this.onKey, true);
    document.getElementById("deckClose")!.focus({preventScroll:true});
    if (this.busy) return;
    this.form.reset();
    this.status.textContent = "";
    this.list.replaceChildren();
    this.all.hidden = true;
    this.info.textContent = "Загружаем консоли…";
    void this.refresh();
  }

  private cancelRefresh() {
    this.revision++;
    window.clearTimeout(this.timer);
  }

  private close() {
    this.isOpen = false;
    this.cancelRefresh();
    this.root.classList.add("hidden");
    window.removeEventListener("keydown", this.onKey, true);
  }

  private onKey = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === "Escape") this.close();
  };

  private sameAccount() {
    if (this.login && this.login === getLogin()) return true;
    this.list.replaceChildren();
    this.all.hidden = true;
    this.info.textContent = "Аккаунт изменился. Обнови страницу.";
    return false;
  }

  private row(device: DeckDevice) {
    const row = document.createElement("li");
    const details = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = device.model;
    const date = document.createElement("small");
    date.textContent = "Привязана " + dateFormat.format(new Date(device.linkedAt));
    details.append(name, date);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "hud-btn hud-btn-danger";
    button.textContent = "Отвязать";
    button.setAttribute("aria-label", "Отвязать " + device.model + " · " + date.textContent);
    button.onclick = () => void this.update(device);
    row.append(details, button);
    return row;
  }

  private async refresh() {
    this.cancelRefresh();
    if (!this.isOpen || !this.sameAccount()) return;
    const revision = this.revision;
    try {
      const {devices, pending} = await fetchDeckDevices();
      if (revision !== this.revision || !this.sameAccount()) return;
      this.list.replaceChildren(...devices.map(d => this.row(d)));
      this.all.hidden = devices.length < 2;
      this.info.textContent = pending ? "Ждём подключения консоли…" :
        devices.length ? "" : "Пока нет привязанных консолей.";
      // The console collects its key on the next poll after the browser confirms.
      if (pending) this.timer = window.setTimeout(() => void this.refresh(), 2500);
    } catch {
      if (revision !== this.revision || !this.sameAccount()) return;
      this.info.textContent = "Не удалось загрузить список. ";
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = "Повторить";
      retry.onclick = () => void this.refresh();
      this.info.append(retry);
    }
  }

  private async update(action: "link" | "all" | DeckDevice) {
    if (this.busy || !this.sameAccount()) return;
    const value = this.code.value.trim().toUpperCase();
    if (action === "link" && !/^[0-9A-F]{8}$/.test(value)) {
      this.status.classList.add("error");
      this.status.textContent = "Введи восемь символов с экрана консоли.";
      return;
    }
    if (action !== "link") {
      const target = action === "all" ? "все консоли" :
        action.model + " (" + dateFormat.format(new Date(action.linkedAt)) + ")";
      if (!confirm("Отвязать " + target + "? При следующей синхронизации с отвязанных устройств удалятся локальный профиль и история попыток.")) return;
    }
    this.cancelRefresh();
    this.busy = true;
    const controls = this.root.querySelectorAll<HTMLButtonElement | HTMLInputElement>("#deckScroll button,input");
    controls.forEach(el => el.disabled = true);
    this.status.classList.remove("error");
    this.status.textContent = "Подожди…";
    try {
      if (action === "link") await confirmDeck(value);
      else if (action === "all") await revokeDecks();
      else await revokeDeck(action.id);
      if (action === "link") this.form.reset();
      this.status.textContent = action === "link" ? "Код принят. Дождись ONLINE на консоли." :
        action === "all" ? "Все консоли отвязаны." : "Консоль отвязана.";
    } catch (error) {
      this.status.classList.add("error");
      this.status.textContent = error instanceof Error ? error.message : "Не удалось связаться с офисом.";
    } finally {
      this.busy = false;
      controls.forEach(el => el.disabled = false);
      void this.refresh();
    }
  }
}
