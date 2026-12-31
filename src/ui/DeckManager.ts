import { confirmDeck, getLogin, revokeDecks } from "../net/api";

export class DeckManager {
  isOpen = false;
  private root = document.getElementById("deckManager")!;
  private form = document.getElementById("deckForm") as HTMLFormElement;
  private code = document.getElementById("deckCode") as HTMLInputElement;
  private status = document.getElementById("deckStatus")!;
  private busy = false;
  private login = getLogin();

  constructor() {
    document.getElementById("deckClose")!.onclick = () => this.close();
    this.form.onsubmit = e => {
      e.preventDefault();
      void this.update(false);
    };
    document.getElementById("deckRevoke")!.onclick = () => void this.update(true);
  }

  open() {
    this.isOpen = true;
    if (!this.busy) {
      this.form.reset();
      this.status.textContent = "";
    }
    this.root.classList.remove("hidden");
    window.addEventListener("keydown", this.onKey, true);
    this.code.focus();
  }

  private close() {
    this.isOpen = false;
    this.root.classList.add("hidden");
    window.removeEventListener("keydown", this.onKey, true);
  }

  private onKey = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === "Escape") this.close();
  };

  private async update(revoke: boolean) {
    if (this.busy) return;
    this.status.classList.add("error");
    if (!this.login || this.login !== getLogin()) {
      this.status.textContent = "Аккаунт изменился. Обнови страницу.";
      return;
    }
    const value = this.code.value.trim().toUpperCase();
    if (!revoke && !/^[0-9A-F]{8}$/.test(value)) {
      this.status.textContent = "Введи восемь символов с экрана консоли.";
      return;
    }
    if (revoke && !confirm("Отвязать все консоли от аккаунта " + this.login + "? При следующей синхронизации они удалят локальный профиль и историю попыток.")) return;
    this.busy = true;
    const controls = this.form.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button,input");
    controls.forEach(el => el.disabled = true);
    this.status.classList.remove("error");
    this.status.textContent = "Подожди…";
    try {
      if (revoke) await revokeDecks();
      else await confirmDeck(value);
      this.form.reset();
      this.status.textContent = revoke ? "Все консоли отвязаны." : "Код принят. Дождись ONLINE на консоли.";
    } catch (error) {
      this.status.classList.add("error");
      this.status.textContent = error instanceof Error ? error.message : "Не удалось связаться с офисом.";
    } finally {
      this.busy = false;
      controls.forEach(el => el.disabled = false);
    }
  }
}
