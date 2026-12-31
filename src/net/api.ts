import type { NewYearGiftState } from "../data/newYearGift";

// Клиент бэкенда: авторизация (логин/пароль -> JWT в localStorage) и лидерборды.
// Базовый URL берётся из VITE_API_URL (задаётся при сборке), для dev — localhost.
const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8080";
const TOKEN_KEY = "bulba_token";
const LOGIN_KEY = "bulba_login";
/** Фоновый refresh, пока вкладка открыта (sliding поверх TTL 7 дней). */
const SESSION_KEEPALIVE_MS = 6 * 60 * 60 * 1000;

let sessionKeepalive: ReturnType<typeof setInterval> | null = null;

export class ApiConnectionError extends Error {}

async function fetchApi(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    const domain = new URL(url, window.location.href).hostname;
    throw new ApiConnectionError(
      `Не удалось связаться с сервером. Если включён VPN, отключите его или добавьте ${domain} в исключения и попробуйте снова. ` +
      "Если это не помогло, возможно, сервер временно недоступен.",
    );
  }
}

export interface LeaderboardEntry {
  rank: number;
  login: string;
  value: number;
  you: boolean;
}

export interface Leaderboard {
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
}

export interface JumpSeasonWinner {
  /** 0 — рекорд до сезонов (Sodnom). Дальше номер закрытого сезона. */
  season?: number;
  login: string;
  value: number;
}

/** Текущий сезон Bulba Jump: таблица только из рекордов этого окна. */
export interface JumpSeason {
  number: number;
  startsAt: string;
  endsAt: string;
  serverNow: string;
  prizes: number[];
  previousWinner: JumpSeasonWinner;
  entries: LeaderboardEntry[];
  you: LeaderboardEntry | null;
}

// Сиды слова дня: today — для сегодняшнего слова, prev — для вчерашнего (null, если вчера не было).
export interface WotdGameSeeds {
  today: string;
  prev: string | null;
}

export interface Wotd {
  guess: WotdGameSeeds;
  wordle: WotdGameSeeds;
  /** Календарный день сервера, Europe/Moscow, YYYY-MM-DD. */
  today?: string;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getLogin(): string | null {
  return localStorage.getItem(LOGIN_KEY);
}

export function isAuthenticated(): boolean {
  return getToken() !== null;
}

export function logout(): void {
  stopSessionKeepalive();
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(LOGIN_KEY);
}

export function register(login: string, password: string): Promise<void> {
  return authRequest("register", login, password);
}

export function login(login: string, password: string): Promise<void> {
  return authRequest("login", login, password);
}

/** Продлить JWT на сервере; новый токен кладётся в localStorage. */
export async function refreshSession(): Promise<void> {
  const res = await fetchApi(`${API_BASE}/api/account/refresh`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken() ?? ""}` },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  const data = (await res.json()) as { token: string; login: string };
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(LOGIN_KEY, data.login);
  startSessionKeepalive();
}

/**
 * Проверить и продлить сессию. Локально протухший JWT — сразу logout без запроса.
 * Иначе POST /api/account/refresh (и проверка, что сервер ещё принимает токен).
 */
export async function ensureSession(): Promise<void> {
  const token = getToken();
  if (!token) {
    throw new Error("Сессия истекла — войдите заново");
  }
  const expMs = tokenExpiresAtMs(token);
  if (expMs !== null && expMs <= Date.now()) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  await refreshSession();
}

/** Периодический refresh, чтобы длинная вкладка не доживала до жёсткого expiry. */
export function startSessionKeepalive(): void {
  stopSessionKeepalive();
  sessionKeepalive = setInterval(() => {
    if (!getToken()) {
      stopSessionKeepalive();
      return;
    }
    void ensureSession().catch(() => stopSessionKeepalive());
  }, SESSION_KEEPALIVE_MS);
}

export function stopSessionKeepalive(): void {
  if (sessionKeepalive !== null) {
    clearInterval(sessionKeepalive);
    sessionKeepalive = null;
  }
}

function tokenExpiresAtMs(token: string): number | null {
  try {
    const payloadPart = token.split(".")[1];
    if (!payloadPart) return null;
    const json = base64UrlDecode(payloadPart);
    const payload = JSON.parse(json) as { exp?: number };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function base64UrlDecode(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  return atob(padded);
}

export function submitScore(gameId: string, value: number): Promise<Leaderboard> {
  return leaderboardRequest(`/api/leaderboard/${gameId}`, {
    method: "POST",
    body: JSON.stringify({ value: Math.round(value) }),
  });
}

export function fetchLeaderboard(gameId: string, limit = 100): Promise<Leaderboard> {
  return leaderboardRequest(`/api/leaderboard/${gameId}?limit=${limit}`, { method: "GET" });
}

export function fetchJumpSeason(): Promise<JumpSeason> {
  return authedJson<JumpSeason>("/api/jump-season");
}

// Слово дня: сиды (сегодня/вчера) для обеих игр.
export async function fetchWotd(): Promise<Wotd> {
  const res = await fetchApi(`${API_BASE}/api/wotd`, {
    headers: { Authorization: `Bearer ${getToken() ?? ""}` },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  return (await res.json()) as Wotd;
}

export function buyGuessHint(): Promise<{ balance: number }> {
  return authedJson("/api/guess/hint", { method: "POST", body: "{}" });
}

export function fetchDailyLeaderboard(gameId: string): Promise<Leaderboard> {
  return leaderboardRequest(`/api/leaderboard/wotd/${gameId}`, { method: "GET" });
}

// Прогресс слова дня: пройдено ли, число попыток и подошедшие слова (для восстановления доски).
export interface DailyProgress {
  solved: boolean;
  attempts: number;
  guesses: string[];
}

export function fetchDailyProgress(gameId: string): Promise<DailyProgress> {
  return authedJson<DailyProgress>(`/api/wotd/${gameId}/progress`);
}

// Ачивки: весь каталог с признаком «получена», редкостью и счётчиком полученных.
// Сервер отдаёт список отсортированным по редкости (сначала самые распространённые).
export interface Achievement {
  code: string;
  title: string;
  description: string;
  image: string;
  owned: boolean;
  percent: number; // процент игроков, у которых есть ачивка
}

export interface Achievements {
  achievements: Achievement[];
  owned: number;
  total: number;
}

export function fetchAchievements(): Promise<Achievements> {
  return authedJson<Achievements>(`/api/achievements`);
}

// Ачивки другого игрока (для сообщества).
export function fetchPlayerAchievements(login: string): Promise<Achievements> {
  return authedJson<Achievements>(`/api/achievements/${encodeURIComponent(login)}`);
}

// Сообщество: игроки в порядке регистрации;
// online — игрок сейчас в игре (есть открытое соединение).
export interface CommunityPlayer {
  login: string;
  appearance: import("../data/wardrobe").PlayerAppearance;
  owned: number;
  online: boolean;
}

export interface Community {
  players: CommunityPlayer[];
  totalAchievements: number;
}

export function fetchCommunity(): Promise<Community> {
  return authedJson<Community>(`/api/community`);
}

// Логи Бульба Офиса (принтер в дата-центре): последние 500 строк событий.
export interface Logs {
  lines: string[];
}

export function fetchLogs(): Promise<Logs> {
  return authedJson<Logs>(`/api/logs`);
}

// Метрики офиса (мониторы в дата-центре): 5‑минутные бакеты за ~48 часов.
export interface OfficeMetricsPoint {
  t: string;
  online: number;
  tennisKicks: number;
  volleyballKicks: number;
  coffeeCups: number;
}

export interface OfficeMetrics {
  bucketMinutes: number;
  points: OfficeMetricsPoint[];
}

export function fetchOfficeMetrics(): Promise<OfficeMetrics> {
  return authedJson<OfficeMetrics>(`/api/metrics`);
}

// Профиль: баланс BC и надетая одежда.
export interface Profile {
  login: string;
  bulbaCoinBalance: number;
  appearance: import("../data/wardrobe").PlayerAppearance;
}

export function fetchProfile(): Promise<Profile> {
  return authedJson<Profile>(`/api/account/profile`);
}

export type QuestStatus = "LOCKED" | "AVAILABLE" | "IN_PROGRESS" | "COMPLETED";

export interface QuestStatusRow {
  code: string;
  status: QuestStatus;
}

export interface QuestsResponse {
  quests: QuestStatusRow[];
}

export function fetchQuests(): Promise<QuestsResponse> {
  return authedJson<QuestsResponse>(`/api/quests`);
}

export function startQuest(code: string): Promise<QuestStatusRow> {
  return authedJson<QuestStatusRow>(`/api/quests/${encodeURIComponent(code)}/start`, {
    method: "POST",
    body: "{}",
  });
}

export interface CompleteQuestResponse {
  code: string;
  status: QuestStatus;
  bulbaCoinBalance: number;
  rewarded: boolean;
}

export function completeQuest(code: string, pin = ""): Promise<CompleteQuestResponse> {
  return authedJson<CompleteQuestResponse>(`/api/quests/${encodeURIComponent(code)}/complete`, {
    method: "POST",
    body: JSON.stringify({ pin }),
  });
}

export interface PresentationClaudeState {
  claudePaid: boolean;
  bulbaCoinBalance: number;
}

export function fetchPresentationClaude(): Promise<PresentationClaudeState> {
  return authedJson<PresentationClaudeState>("/api/quests/presentation/claude");
}

export function payPresentationClaude(): Promise<PresentationClaudeState> {
  return authedJson<PresentationClaudeState>("/api/quests/presentation/claude", {
    method: "POST",
    body: "{}",
  });
}

export interface PresentationDeckState {
  slideIds: string[];
  status: QuestStatus;
}

export function fetchPresentationDeck(): Promise<PresentationDeckState> {
  return authedJson<PresentationDeckState>("/api/quests/presentation/deck");
}

export function acceptPresentationDeck(slideIds: string[]): Promise<PresentationDeckState> {
  return authedJson<PresentationDeckState>("/api/quests/presentation/deck", {
    method: "POST",
    body: JSON.stringify({ slideIds }),
  });
}

export interface BulbaCoinTransaction {
  id: string;
  amount: number;
  kind: string;
  title: string;
  createdAt: string;
}

export interface BulbaCoinHistory {
  balance: number;
  transactions: BulbaCoinTransaction[];
}

export function fetchBulbaCoinHistory(before?: string): Promise<BulbaCoinHistory> {
  const q = before ? `?before=${encodeURIComponent(before)}` : "";
  return authedJson<BulbaCoinHistory>(`/api/account/bulba-coins/transactions${q}`);
}

export interface WardrobeCatalogItem {
  code: string;
  category: import("../data/wardrobe").WardrobeCategory;
  name: string;
  price: number;
  sellable: boolean;
  owned: boolean;
  equipped: boolean;
  purchasedAt: string | null;
}

export interface WardrobeCatalog {
  balance: number;
  appearance: import("../data/wardrobe").PlayerAppearance;
  items: WardrobeCatalogItem[];
}

export function fetchWardrobeCatalog(): Promise<WardrobeCatalog> {
  return authedJson<WardrobeCatalog>(`/api/wardrobe/catalog`);
}

export function buyWardrobeItem(itemCode: string): Promise<{ balance: number; item: WardrobeCatalogItem }> {
  return authedJson(`/api/wardrobe/buy`, {
    method: "POST",
    body: JSON.stringify({ itemCode }),
  });
}

export function equipWardrobeItem(
  category: string,
  itemCode: string | null,
): Promise<{ appearance: import("../data/wardrobe").PlayerAppearance }> {
  return authedJson(`/api/wardrobe/equip`, {
    method: "POST",
    body: JSON.stringify({ category, itemCode }),
  });
}

export function sellWardrobeItem(itemCode: string): Promise<{
  balance: number;
  refund: number;
  appearance: import("../data/wardrobe").PlayerAppearance;
}> {
  return authedJson(`/api/wardrobe/sell`, {
    method: "POST",
    body: JSON.stringify({ itemCode }),
  });
}

// —— Bulba Quiz ——

export interface QuizState {
  level: number;
  energy: number;
  maxEnergy: number;
  nextEnergyAt: string | null;
  boosterReroll: number;
  boosterFifty: number;
  pendingChest: boolean;
  bulbaCoinBalance: number;
  energyPrice: number;
  rerollPrice: number;
  fiftyPrice: number;
}

export interface QuizTopic {
  code: string;
  name: string;
}

export interface QuizQuestion {
  text: string;
  options: string[];
  maskedIndices: number[];
}

export interface QuizAttempt {
  attemptId: string;
  topicCode: string;
  topicName: string;
  status: "ACTIVE" | "WON" | "LOST" | string;
  currentIndex: number;
  totalQuestions: number;
  correctCount?: number;
  story?: boolean;
  question: QuizQuestion | null;
  deadlineAt: string;
  correct: boolean;
  correctIndex: number | null;
  state: QuizState;
}

export interface QuizChestReward {
  item: { code: string; name: string; price: number } | null;
  duplicateSold: boolean;
  sellRefund: number | null;
  coins: number;
  energy: number;
  bulbaCoinBalance: number;
  state: QuizState;
}

export type QuizBoosterCode = "reroll" | "fifty";

export function fetchQuizState(): Promise<QuizState> {
  return authedJson<QuizState>("/api/quiz/state");
}

export function fetchQuizTopics(): Promise<{ topics: QuizTopic[] }> {
  return authedJson<{ topics: QuizTopic[] }>("/api/quiz/topics");
}

export function buyQuizEnergy(): Promise<QuizState> {
  return authedJson<QuizState>("/api/quiz/energy/buy", { method: "POST", body: "{}" });
}

export function buyQuizBooster(type: QuizBoosterCode): Promise<QuizState> {
  return authedJson<QuizState>("/api/quiz/boosters/buy", {
    method: "POST",
    body: JSON.stringify({ type }),
  });
}

export function startQuizAttempt(topicCode: string): Promise<QuizAttempt> {
  return authedJson<QuizAttempt>("/api/quiz/attempt/start", {
    method: "POST",
    body: JSON.stringify({ topicCode }),
  });
}

export function answerQuizAttempt(attemptId: string, optionIndex: number): Promise<QuizAttempt> {
  return authedJson<QuizAttempt>("/api/quiz/attempt/answer", {
    method: "POST",
    body: JSON.stringify({ attemptId, optionIndex }),
  });
}

export function useQuizBooster(attemptId: string, type: QuizBoosterCode): Promise<QuizAttempt> {
  return authedJson<QuizAttempt>("/api/quiz/attempt/booster", {
    method: "POST",
    body: JSON.stringify({ attemptId, type }),
  });
}

export function openQuizChest(): Promise<QuizChestReward> {
  return authedJson<QuizChestReward>("/api/quiz/chest/open", { method: "POST", body: "{}" });
}

export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  await authedVoid(`/api/account/password`, {
    method: "POST",
    body: JSON.stringify({ oldPassword, newPassword }),
  });
}

export interface RetroMemeUploadResult {
  id: string;
  imageUrl: string;
}

/** Совпадает с RetroConstants.MAX_MEME_BYTES / MAX_MEMES_PER_ROOM на сервере. */
export const RETRO_MEME_MAX_BYTES = 2 * 1024 * 1024;
export const RETRO_MEME_MAX_PER_ROOM = 40;
export const RETRO_MEME_LIMIT_HINT = "PNG, JPEG, WebP или GIF · до 2 МБ, лишнее сожмём";

const RETRO_MEME_MIME: Record<string, string> = {
  "image/png": "image/png",
  "image/jpeg": "image/jpeg",
  "image/jpg": "image/jpeg",
  "image/webp": "image/webp",
  "image/gif": "image/gif",
};

const RETRO_MEME_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

/** Формат, пустой файл и лимит комнаты. Вес больше 2 МБ сжимается в uploadRetroMeme. */
export function retroMemeFileError(file: File, memeCount = 0): string | null {
  const mime = retroMemeMime(file);
  if (!mime) {
    const label = retroMemeFormatLabel(file);
    return label
      ? `Формат ${label} не подходит. Нужны PNG, JPEG, WebP или GIF.`
      : "Формат не подходит. Нужны PNG, JPEG, WebP или GIF.";
  }
  if (file.size === 0) return "Файл пустой.";
  if (memeCount >= RETRO_MEME_MAX_PER_ROOM) {
    return `В комнате уже ${RETRO_MEME_MAX_PER_ROOM} мемов — это максимум. Удалите один, чтобы добавить новый.`;
  }
  return null;
}

function retroMemeMime(file: File): string | null {
  const type = RETRO_MEME_MIME[file.type.toLowerCase()];
  if (type) return type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return RETRO_MEME_EXT[ext] ?? null;
}

function retroMemeFormatLabel(file: File): string {
  const type = file.type.toLowerCase();
  if (type.startsWith("image/") && type.length > "image/".length) return type.slice("image/".length).toUpperCase();
  const ext = file.name.split(".").pop();
  if (ext && ext !== file.name) return ext.toUpperCase();
  return "";
}

function formatWeight(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.ceil(bytes / 1024))} КБ`;
  if (mb >= 10) return `${Math.round(mb)} МБ`;
  const tenths = Math.ceil(mb * 10 - 1e-9);
  const whole = Math.floor(tenths / 10);
  const frac = tenths % 10;
  return frac === 0 ? `${whole} МБ` : `${whole},${frac} МБ`;
}

export async function uploadRetroMeme(
  roomId: string,
  file: File,
  memeCount = 0,
  onStatus?: (message: string) => void,
): Promise<RetroMemeUploadResult> {
  const problem = retroMemeFileError(file, memeCount);
  if (problem) throw new Error(problem);
  let payload = file;
  if (file.size > RETRO_MEME_MAX_BYTES) {
    if ((retroMemeMime(file) ?? file.type) === "image/gif") {
      throw new Error(
        `GIF весит ${formatWeight(file.size)}. Анимацию больше 2 МБ сжать нельзя — урежьте файл или выберите другую картинку.`,
      );
    }
    onStatus?.("Сжимаю картинку…");
    await new Promise((resolve) => setTimeout(resolve, 0));
    payload = await compressRetroMeme(file);
  }
  const mimeType = retroMemeMime(payload) ?? payload.type;
  const dataBase64 = await fileToBase64(payload);
  return authedJson<RetroMemeUploadResult>(`/api/retro/rooms/${encodeURIComponent(roomId)}/memes`, {
    method: "POST",
    body: JSON.stringify({ mimeType, dataBase64 }),
  });
}

/** Ужимает картинку в WebP (или JPEG), пока она не влезет в лимит сервера. */
async function compressRetroMeme(file: File): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Не удалось прочитать картинку.");
  }
  try {
    if (bitmap.width < 1 || bitmap.height < 1) throw new Error("Не удалось прочитать картинку.");
    const type = await memeOutputType();
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Не удалось сжать картинку.");

    let longEdge = Math.min(Math.max(bitmap.width, bitmap.height), 4096);
    const qualities = [0.9, 0.8, 0.68, 0.55, 0.42];
    while (longEdge >= 640) {
      const scale = longEdge / Math.max(bitmap.width, bitmap.height);
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (type === "image/jpeg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
      ctx.drawImage(bitmap, 0, 0, w, h);
      let smallest = Number.POSITIVE_INFINITY;
      for (const quality of qualities) {
        const blob = await canvasToBlob(canvas, type, quality);
        if (!blob || blob.size === 0) continue;
        if (blob.size <= RETRO_MEME_MAX_BYTES) {
          const ext = type === "image/webp" ? "webp" : "jpg";
          return new File([blob], `meme.${ext}`, { type });
        }
        smallest = Math.min(smallest, blob.size);
      }
      longEdge = Math.round(longEdge * (smallest > RETRO_MEME_MAX_BYTES * 2.5 ? 0.6 : 0.8));
    }
    throw new Error(
      `Не получилось сжать картинку до 2 МБ (она весит ${formatWeight(file.size)}). Выберите файл поменьше.`,
    );
  } finally {
    bitmap.close();
  }
}

let memeOutputIsWebp: boolean | null = null;

async function memeOutputType(): Promise<"image/webp" | "image/jpeg"> {
  if (memeOutputIsWebp === null) {
    const probe = document.createElement("canvas");
    probe.width = 1;
    probe.height = 1;
    const blob = await canvasToBlob(probe, "image/webp", 0.8);
    memeOutputIsWebp = !!blob && blob.size > 0 && blob.type === "image/webp";
  }
  return memeOutputIsWebp ? "image/webp" : "image/jpeg";
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), type, quality));
}

export async function fetchRetroRoom(roomId: string): Promise<unknown> {
  return authedJson<unknown>(`/api/retro/rooms/${encodeURIComponent(roomId)}`);
}

export async function fetchPokerRoom(roomId: string): Promise<unknown> {
  return authedJson<unknown>(`/api/poker/rooms/${encodeURIComponent(roomId)}`);
}

export function unlockRetroRoom(roomId: string, password: string): Promise<void> {
  return authedVoid(`/api/retro/rooms/${encodeURIComponent(roomId)}/access`, {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export function unlockPokerRoom(roomId: string, password: string): Promise<void> {
  return authedVoid(`/api/poker/rooms/${encodeURIComponent(roomId)}/access`, {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export async function fetchRetroMemeBlob(imageUrl: string): Promise<string> {
  const path = imageUrl.startsWith("http") ? imageUrl : `${API_BASE}${imageUrl}`;
  const res = await fetchApi(path, {
    headers: { Authorization: `Bearer ${getToken() ?? ""}` },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.readAsDataURL(file);
  });
}

// Как authedJson, но для эндпоинтов без тела ответа (204).
async function authedVoid(path: string, init: RequestInit): Promise<void> {
  const res = await fetchApi(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken() ?? ""}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
}

export function fetchNewYearGift(): Promise<NewYearGiftState> {
  return authedJson("/api/new-year/gift");
}

export function claimNewYearGift(): Promise<NewYearGiftState> {
  return authedJson("/api/new-year/gift/claim", { method: "POST" });
}

export function saveDailyProgress(gameId: string, state: DailyProgress): Promise<DailyProgress> {
  return authedJson<DailyProgress>(`/api/wotd/${gameId}/progress`, {
    method: "PUT",
    body: JSON.stringify(state),
  });
}

// Аутентифицированный JSON-запрос с обработкой протухшей сессии.
async function authedJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetchApi(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken() ?? ""}`,
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  return (await res.json()) as T;
}

// Удалить свой аккаунт вместе с результатами. При успехе локальный токен стоит очистить.
export async function deleteAccount(): Promise<void> {
  const res = await fetchApi(`${API_BASE}/api/account`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${getToken() ?? ""}` },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
}

async function authRequest(path: string, login: string, password: string): Promise<void> {
  const res = await fetchApi(`${API_BASE}/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login, password }),
  });
  if (!res.ok) throw new Error(await errorMessage(res));
  const data = (await res.json()) as { token: string; login: string };
  localStorage.setItem(TOKEN_KEY, data.token);
  localStorage.setItem(LOGIN_KEY, data.login);
  startSessionKeepalive();
}

async function leaderboardRequest(path: string, init: RequestInit): Promise<Leaderboard> {
  const res = await fetchApi(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getToken() ?? ""}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error("Сессия истекла — войдите заново");
  }
  if (!res.ok) throw new Error(await errorMessage(res));
  return (await res.json()) as Leaderboard;
}

async function errorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string; detail?: string };
    const text = body.message || body.detail;
    if (text) return text;
  } catch {
    // тело не JSON
  }
  return `Ошибка ${res.status}`;
}

export type JumpStyle = "default" | "space" | "doodle" | "new-year" | "cyberpunk";
export interface JumpSettings {
  selected: JumpStyle;
  purchased: JumpStyle[];
  price: number;
  balance: number;
}

export function fetchJumpSettings(): Promise<JumpSettings> {
  return authedJson("/api/jump/styles");
}

export function changeJumpStyle(style: JumpStyle, action: "buy" | "select"): Promise<JumpSettings> {
  return authedJson(`/api/jump/styles/${style}/${action}`, { method: "POST" });
}

export function confirmDeck(code: string): Promise<void> {
  return authedVoid("/api/deck/confirm", {method:"POST", body:JSON.stringify({code})});
}

export function revokeDecks(): Promise<void> {
  return authedVoid("/api/deck/revoke", {method:"POST"});
}

export interface DeckDevice {
  id: string;
  model: string;
  linkedAt: string;
}

export function fetchDeckDevices(): Promise<{devices: DeckDevice[]; pending: boolean}> {
  return authedJson("/api/deck/devices", {cache: "no-store"});
}

export function revokeDeck(id: string): Promise<void> {
  return authedVoid("/api/deck/devices/" + encodeURIComponent(id), {method: "DELETE"});
}
