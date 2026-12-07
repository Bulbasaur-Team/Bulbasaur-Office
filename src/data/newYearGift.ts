/** Подарок под ёлкой главного офиса. Окно задаёт сервер (31 дек 12:00 — 16 янв 00:00, Москва). */

export const NY_GIFT_TEXTURE = "ny-gift";
export const NY_GIFT_FILE = "assets/locations/main-office/ny-gift.png";

/**
 * Точка у ёлки на background-ny (коридор).
 * Коллизия ёлки занимает y до ~521, дверь на парковку — y=742 (зона с y≈690),
 * поэтому радиус 80 от y=600 не пересекается с выходом.
 */
export const NY_TREE_AT = { x: 704, y: 600 };
export const NY_TREE_REACH = 80;

/** Низ спрайта: на полу перед горшком, под нижними ветками. */
export const NY_GIFT_AT = { x: 704, y: 608 };

/** Якорь подсказки. showPrompt сам поднимает текст над точкой. */
export const NY_TREE_HINT_AT = { x: 704, y: 440 };

export type GiftPhase = "countdown" | "ready" | "claimed" | "closed";

export interface GiftReward {
  kind: string;
  code: string;
  title: string;
  amount: number;
}

export interface NewYearGiftState {
  code: string;
  greeting: string;
  availableAt: string;
  endsAt: string;
  serverNow: string;
  phase: GiftPhase;
  claimed: boolean;
  balance: number;
  rewards: GiftReward[];
}

/** Фаза по серверным меткам и локальным часам, сдвинутым на serverNow. */
export function giftPhaseAt(state: NewYearGiftState, nowMs: number): GiftPhase {
  if (state.claimed) return "claimed";
  const from = Date.parse(state.availableAt);
  const until = Date.parse(state.endsAt);
  if (nowMs < from) return "countdown";
  if (nowMs >= until) return "closed";
  return "ready";
}

/** «12 д 4 ч до появления подарка под ёлкой». */
export function formatGiftCountdown(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  let left: string;
  if (days > 0) left = `${days} д ${hours} ч`;
  else if (hours > 0) left = `${hours} ч ${minutes} мин`;
  else if (minutes > 0) left = `${minutes} мин ${seconds} сек`;
  else left = `${seconds} сек`;
  return `${left} до появления подарка под ёлкой`;
}
