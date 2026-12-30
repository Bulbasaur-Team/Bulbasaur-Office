import * as api from "./net/api";

const field = document.querySelector<HTMLInputElement>("#code")!;
const form = document.querySelector<HTMLFormElement>("#auth")!;
const message = document.getElementById("msg")!;
const link = document.querySelector<HTMLButtonElement>("#link")!;
const code = new URLSearchParams(location.hash.slice(1)).get("code") ?? "";
if (/^[0-9A-F]{8}$/.test(code)) field.value = code;
history.replaceState(null, "", location.pathname);

const toggle = document.querySelector<HTMLButtonElement>("#toggleAuth")!;
const submit = document.querySelector<HTMLButtonElement>("#submitAuth")!;
const consent = document.querySelector<HTMLInputElement>("#consent")!;
const password = form.querySelector<HTMLInputElement>('input[name="password"]')!;
let registering = false;

function setMode(register: boolean) {
  registering = register;
  consent.checked = false;
  consent.required = register;
  document.getElementById("consentRow")!.hidden = !register;
  password.autocomplete = register ? "new-password" : "current-password";
  password.value = "";
  submit.textContent = register ? "Зарегистрироваться" : "Войти в Bulba Office";
  toggle.textContent = register ? "Уже есть аккаунт? Войти" : "Создать аккаунт";
  message.textContent = "";
}
toggle.onclick = () => setMode(!registering);

let displayedLogin: string | null;
function render() {
  displayedLogin = api.getLogin();
  form.hidden = api.isAuthenticated();
  document.getElementById("member")!.hidden = !form.hidden;
  document.getElementById("account")!.textContent = "Твой аккаунт · " + (displayedLogin ?? "");
}

async function run(action: () => Promise<void>) {
  const buttons = Array.from(document.querySelectorAll("button"));
  buttons.forEach(b => b.disabled = true);
  message.textContent = "";
  try { await action(); }
  catch (error) { message.textContent = error instanceof Error ? error.message : "Не удалось связаться с офисом"; }
  finally { buttons.forEach(b => b.disabled = false); render(); }
}

form.onsubmit = e => {
  e.preventDefault();
  const data = new FormData(form);
  if (registering && !consent.checked) return;
  const auth = registering ? api.register : api.login;
  void run(async () => {
    await auth(String(data.get("login")).trim(), String(data.get("password")));
    form.reset();
    setMode(false);
  });
};
link.onclick = () => void run(async () => {
  if (displayedLogin !== api.getLogin()) throw Error("Аккаунт изменился. Проверь имя и подтверди привязку ещё раз.");
  const value = field.value.trim().toUpperCase();
  if (!/^[0-9A-F]{8}$/.test(value)) throw Error("Введи восемь символов с экрана консоли.");
  await api.confirmDeck(value);
  field.value = "";
  message.textContent = "Привязка подтверждена. Дождись ONLINE на консоли.";
});
document.getElementById("switch")!.onclick = () => { api.logout(); render(); };
document.getElementById("revoke")!.onclick = () => {
  if (displayedLogin !== api.getLogin()) {
    render();
    message.textContent = "Аккаунт изменился. Проверь имя и повтори действие.";
    return;
  }
  if (confirm("Отключить все консоли от этого аккаунта?")) void run(async () => {
    await api.revokeDecks();
    message.textContent = "Доступ консолей отозван.";
  });
};
render();
