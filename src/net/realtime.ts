import { getToken } from "./api";

// Адрес WS берётся из VITE_WS_URL (задаётся при сборке), для dev — localhost.
const WS_BASE = import.meta.env.VITE_WS_URL ?? "ws://localhost:8080/ws";
const RECONNECT_DELAY = 1000;

// Состояние чужого игрока в комнате (то, что приходит с сервера).
// heldItemType — предмет в его лапах (null — руки пусты).
export interface RemoteState {
  id: string;
  login: string;
  appearance: import("../data/wardrobe").PlayerAppearance;
  x: number;
  y: number;
  facing: boolean;
  heldItemId: string | null;
  heldItemType: string | null;
  /** Снежки, прилипшие к игроку. */
  snow?: { throwId: string; offsetX: number; offsetY: number; expiresAt: number }[];
}

// Предмет, стоящий на столе (виден всем в локации). expiresAt — epoch ms.
export interface RemotePlacedItem {
  id: string;
  type: string;
  tableIndex: number;
  x: number;
  y: number;
  expiresAt: number;
}

// Состояние физичного предмета в комнате (приходит с сервера). Сервер знает
// только предметы, по которым уже били: остальные стоят на точках из карты.
export interface RemoteItemState {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

// Активная покер-комната в лобби.
export interface PokerRoomSummary {
  id: string;
  name: string;
  adminLogin: string;
  participants: number;
  locked?: boolean;
  /** true — этому игроку ещё нужно ввести пароль. */
  needsPassword?: boolean;
}

export interface PokerParticipantView {
  login: string;
  appearance: import("../data/wardrobe").PlayerAppearance;
  admin: boolean;
  voted: boolean;
}

// Вскрытый голос (после завершения голосования).
export interface PokerVoteView {
  login: string;
  appearance: import("../data/wardrobe").PlayerAppearance;
  value: string;
}

export interface PokerCurrentView {
  title: string;
  revealed: boolean;
  average: number | null;
  recommended: string | null;
  votes: PokerVoteView[];
}

export interface PokerHistorySummary {
  id: string;
  name: string;
  adminLogin: string;
  closedAt: number;
  locked?: boolean;
  needsPassword?: boolean;
}

export interface PokerDoneTaskView {
  title: string;
  average: number | null;
  recommended: string | null;
  votes?: PokerVoteView[];
}

// Полное состояние покер-комнаты (персонализировано сервером: isAdmin, myVote).
export interface PokerStateView {
  id: string;
  name: string;
  /** Код колоды: sequential, fibonacci, powers, tshirts. */
  scale: string;
  /** Карты колоды, включая «?» и coffee. */
  cards: string[];
  isAdmin: boolean;
  readOnly: boolean;
  remainingMs: number;
  myVote: string | null;
  participants: PokerParticipantView[];
  current: PokerCurrentView | null;
  tasks: PokerDoneTaskView[];
}

export interface RetroRoomSummary {
  id: string;
  name: string;
  adminLogin: string;
  participants: number;
  locked?: boolean;
  needsPassword?: boolean;
}

export interface RetroHistorySummary {
  id: string;
  name: string;
  adminLogin: string;
  closedAt: number;
  locked?: boolean;
  needsPassword?: boolean;
}

export interface RetroReactionView {
  emoji: string;
  count: number;
  logins: string[];
}

export interface RetroStickerView {
  id: string;
  board: string;
  text: string;
  authorLogin: string;
  mine: boolean;
  groupId: string | null;
  reactions: RetroReactionView[];
}

export interface RetroMemeView {
  id: string;
  authorLogin: string;
  mine: boolean;
  imageUrl: string;
  reactions: RetroReactionView[];
}

export interface RetroMoodView {
  login: string;
  role: string | null;
  value: number;
}

export interface RetroStateView {
  id: string;
  name: string;
  isAdmin: boolean;
  readOnly: boolean;
  remainingMs: number;
  /** Сколько миллисекунд осталось у таймера ведущего. 0 — таймер не идёт. */
  timerRemainingMs: number;
  participants: { login: string; role: string; admin: boolean }[];
  moods: RetroMoodView[];
  stickers: Record<string, RetroStickerView[]>;
  memes: RetroMemeView[];
}

/** Состояние проектора в локации (владелец колоды — id персонажа). */
export interface ProjectorStateView {
  on: boolean;
  ownerId: string | null;
  index: number;
}

export interface CatStateView {
  x: number;
  y: number;
  facing: boolean;
  moving: boolean;
}

export type AirHockeySide = "red" | "blue";

export interface AirHockeyLobbyWaiter {
  side: AirHockeySide;
  sessionId: string;
  login: string;
}

export interface AirHockeyLobbyView {
  waiting: AirHockeyLobbyWaiter[];
}

export interface AirHockeyStateView {
  phase: string;
  mySide: AirHockeySide | null;
  redScore: number;
  blueScore: number;
  remainingMs: number;
  puckX: number;
  puckY: number;
  myX: number;
  myY: number;
  oppX: number;
  oppY: number;
  redLogin: string | null;
  blueLogin: string | null;
  redConnected: boolean;
  blueConnected: boolean;
  winnerSide: AirHockeySide | null;
  winnerLogin: string | null;
  rematchBy: AirHockeySide | null;
  goalFreezeMs: number;
  goalScorerLogin: string | null;
}

export interface RealtimeHandlers {
  onOpen?: () => void; // соединение открыто (в т.ч. после реконнекта) — здесь шлём join
  onSnapshot?: (players: RemoteState[]) => void;
  onJoined?: (player: RemoteState) => void;
  onAppearance?: (id: string, appearance: import("../data/wardrobe").PlayerAppearance) => void;
  onMoved?: (id: string, x: number, y: number, facing: boolean) => void;
  onChat?: (id: string, login: string, text: string) => void;
  onEmote?: (id: string, emote: string) => void;
  onLeft?: (id: string) => void;
  onItems?: (items: RemoteItemState[]) => void; // снапшот предметов комнаты
  onItemKicked?: (itemId: string, kickId: string, x: number, y: number, vx: number, vy: number) => void;
  onItemMoved?: (itemId: string, x: number, y: number, vx: number, vy: number) => void;
  onItemDropped?: (itemId: string, itemType: string, x: number, y: number) => void; // предмет бросили на пол
  onPlacedItems?: (items: RemotePlacedItem[]) => void;          // снапшот предметов на столах
  onItemPlaced?: (item: RemotePlacedItem) => void;              // кто-то поставил предмет на стол
  onItemRemoved?: (itemId: string) => void;                     // предмет убрали со стола
  onItemHeld?: (id: string, itemId: string, itemType: string) => void; // игрок взял предмет в лапы
  onItemReleased?: (id: string) => void;                        // игрок освободил лапы
  onSnowballThrown?: (throwId: string, sessionId: string, x: number, y: number, angle: number, facing: boolean) => void;
  onSnowballHit?: (throwId: string, targetId: string, targetLogin: string, offsetX: number, offsetY: number, expiresAt: number) => void;
  onSnowballLand?: (throwId: string, x: number, y: number, expiresAt: number) => void;
  onSnowSplats?: (splats: { throwId: string; x: number; y: number; expiresAt: number }[]) => void;
  onSnowSplatRemoved?: (throwId: string) => void;
  onSnowHitRemoved?: (targetId: string, throwId: string) => void;
  onPokerRooms?: (active: PokerRoomSummary[], history: PokerHistorySummary[]) => void;
  onPokerState?: (state: PokerStateView) => void;
  onPokerClosed?: () => void;
  onPokerError?: (message: string) => void;
  onRetroRooms?: (active: RetroRoomSummary[], history: RetroHistorySummary[]) => void;
  onRetroState?: (state: RetroStateView) => void;
  onRetroClosed?: () => void;
  onRetroError?: (message: string) => void;
  onProjectorState?: (state: ProjectorStateView) => void;
  onCatState?: (state: CatStateView) => void;
  onCatSay?: (text: string) => void;
  onAchievement?: (code: string, title: string, description: string, image: string) => void; // выдана ачивка
  onAirHockeyLobby?: (lobby: AirHockeyLobbyView) => void;
  onAirHockeyState?: (state: AirHockeyStateView) => void;
  onAirHockeyError?: (message: string) => void;
  onPing?: (rttMs: number) => void; // замер RTT до сервера
}

// Клиент реалтайма мультиплеера. Токен передаётся в query (браузерный WebSocket не
// умеет слать заголовки). При обрыве — авто-реконнект; после переподключения снова
// зовётся onOpen, чтобы владелец переслал join для текущей комнаты.
export class Realtime {
  private ws: WebSocket | null = null;
  private handlers: RealtimeHandlers = {};
  private closedByUs = false;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  connect(handlers: RealtimeHandlers): void {
    this.handlers = handlers;
    this.closedByUs = false;
    this.open();
  }

  disconnect(): void {
    this.closedByUs = true;
    this.stopPing();
    this.ws?.close();
    this.ws = null;
  }

  join(locationId: string, x: number, y: number, facing: boolean): void {
    this.send({ type: "join", locationId, x, y, facing });
  }

  room(locationId: string, x: number, y: number, facing: boolean): void {
    this.send({ type: "room", locationId, x, y, facing });
  }

  move(x: number, y: number, facing: boolean): void {
    this.send({ type: "move", x, y, facing });
  }

  chat(text: string): void {
    this.send({ type: "chat", text });
  }

  emote(emote: string): void {
    this.send({ type: "emote", emote });
  }

  // Удар по предмету: сервер выбирает один из конкурентных ударов и рассылает itemKicked.
  itemKick(itemId: string, kickId: string, x: number, y: number, vx: number, vy: number): void {
    this.send({ type: "itemKick", itemId, kickId, x, y, vx, vy });
  }

  // Стрим позиции предмета владельцем (последним ударившим).
  itemMove(itemId: string, x: number, y: number, vx: number, vy: number): void {
    this.send({ type: "itemMove", itemId, x, y, vx, vy });
  }

  // Взял предмет в лапы: остальные нарисуют его на мне и уберут из мира.
  itemGrab(itemId: string, itemType: string): void {
    this.send({ type: "itemGrab", itemId, itemType });
  }

  // Бросил мяч на пол — он замирает в этой точке у всех.
  itemDrop(itemId: string, itemType: string, x: number, y: number): void {
    this.send({ type: "itemDrop", itemId, itemType, x, y });
  }

  // Поставил чашку на стол (место tableIndex из слоя tables).
  itemPlace(itemId: string, itemType: string, tableIndex: number, x: number, y: number): void {
    this.send({ type: "itemPlace", itemId, itemType, tableIndex, x, y });
  }

  // У предмета в лапах вышел срок (чашка кофе) — руки свободны.
  itemGone(itemId: string): void {
    this.send({ type: "itemGone", itemId });
  }

  snowballThrow(throwId: string, itemId: string, x: number, y: number, angle: number, facing: boolean): void {
    this.send({ type: "snowballThrow", throwId, itemId, x, y, angle, facing });
  }

  snowballTake(): void {
    this.send({ type: "snowballTake" });
  }

  snowballLand(throwId: string, x: number, y: number): void {
    this.send({ type: "snowballLand", throwId, x, y });
  }

  snowballHit(throwId: string, targetId: string, offsetX: number, offsetY: number): void {
    this.send({ type: "snowballHit", throwId, targetId, offsetX, offsetY });
  }

  pokerList(): void {
    this.send({ type: "pokerList" });
  }

  pokerCreate(name: string, scale: string, password?: string): void {
    this.send({ type: "pokerCreate", name, scale, password: password ?? "" });
  }

  pokerJoin(roomId: string, password?: string): void {
    this.send({ type: "pokerJoin", roomId, password: password ?? "" });
  }

  pokerLeave(): void {
    this.send({ type: "pokerLeave" });
  }

  pokerAddTask(title: string): void {
    this.send({ type: "pokerAddTask", title });
  }

  pokerVote(value: string): void {
    this.send({ type: "pokerVote", value });
  }

  pokerFinish(): void {
    this.send({ type: "pokerFinish" });
  }

  pokerRevote(): void {
    this.send({ type: "pokerRevote" });
  }

  pokerClose(): void {
    this.send({ type: "pokerClose" });
  }

  retroList(): void {
    this.send({ type: "retroList" });
  }

  retroCreate(name: string, password?: string): void {
    this.send({ type: "retroCreate", name, password: password ?? "" });
  }

  retroJoin(roomId: string, password?: string): void {
    this.send({ type: "retroJoin", roomId, password: password ?? "" });
  }

  retroLeave(): void {
    this.send({ type: "retroLeave" });
  }

  retroClose(): void {
    this.send({ type: "retroClose" });
  }

  retroMood(value: number): void {
    this.send({ type: "retroMood", value });
  }

  retroAddSticker(board: string, text: string): void {
    this.send({ type: "retroAddSticker", board, text });
  }

  retroEditSticker(stickerId: string, text: string): void {
    this.send({ type: "retroEditSticker", stickerId, text });
  }

  retroDeleteSticker(stickerId: string): void {
    this.send({ type: "retroDeleteSticker", stickerId });
  }

  retroGroupStickers(board: string, stickerIds: string[]): void {
    this.send({ type: "retroGroupStickers", board, stickerIds });
  }

  retroMoveSticker(payload: {
    stickerId: string;
    board: string;
    ontoStickerId?: string | null;
    ontoGroupId?: string | null;
    toBoard?: boolean;
    beforeStickerId?: string | null;
  }): void {
    this.send({ type: "retroMoveSticker", ...payload });
  }

  retroReact(targetType: string, targetId: string, emoji: string): void {
    this.send({ type: "retroReact", targetType, targetId, emoji });
  }

  retroDeleteMeme(memeId: string): void {
    this.send({ type: "retroDeleteMeme", memeId });
  }

  retroTimerStart(minutes: number): void {
    this.send({ type: "retroTimerStart", minutes });
  }

  retroTimerStop(): void {
    this.send({ type: "retroTimerStop" });
  }

  projectorOn(ownerId: string): void {
    this.send({ type: "projectorOn", ownerId });
  }

  projectorOff(): void {
    this.send({ type: "projectorOff" });
  }

  projectorIndex(index: number): void {
    this.send({ type: "projectorIndex", index });
  }

  /** Диалог с Бульба Котом: пока talking=true, сервер держит кота на месте. */
  catTalk(talking: boolean): void {
    this.send({ type: "catTalk", talking });
  }

  /** Запросить совет у кота (ответ придёт catSay). */
  catAdvice(): void {
    this.send({ type: "catAdvice" });
  }

  airhockeyJoin(side: AirHockeySide): void {
    this.send({ type: "airhockeyJoin", side });
  }

  airhockeyLeave(): void {
    this.send({ type: "airhockeyLeave" });
  }

  airhockeyPaddle(x: number, y: number): void {
    this.send({ type: "airhockeyPaddle", x, y });
  }

  airhockeyRematchRequest(): void {
    this.send({ type: "airhockeyRematchRequest" });
  }

  airhockeyRematchCancel(): void {
    this.send({ type: "airhockeyRematchCancel" });
  }

  airhockeyRematchRespond(accept: boolean): void {
    this.send({ type: "airhockeyRematchRespond", accept });
  }

  private open(): void {
    const token = getToken() ?? "";
    const ws = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(token)}`);
    this.ws = ws;
    ws.addEventListener("open", () => {
      this.handlers.onOpen?.();
      this.startPing();
    });
    ws.addEventListener("message", (e) => this.dispatch(JSON.parse(e.data)));
    ws.addEventListener("close", () => {
      this.stopPing();
      if (!this.closedByUs) setTimeout(() => this.open(), RECONNECT_DELAY);
    });
  }

  private startPing(): void {
    this.stopPing();
    const sendPing = () => this.send({ type: "ping", t: Date.now() });
    sendPing();
    this.pingTimer = setInterval(sendPing, 2000);
  }

  private stopPing(): void {
    if (this.pingTimer != null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private dispatch(msg: any): void {
    switch (msg.type) {
      case "snapshot": this.handlers.onSnapshot?.(msg.players); break;
      case "joined": this.handlers.onJoined?.(msg.player); break;
      case "appearance": this.handlers.onAppearance?.(msg.id, msg.appearance); break;
      case "moved": this.handlers.onMoved?.(msg.id, msg.x, msg.y, msg.facing); break;
      case "chat": this.handlers.onChat?.(msg.id, msg.login, msg.text); break;
      case "emote": this.handlers.onEmote?.(msg.id, msg.emote); break;
      case "left": this.handlers.onLeft?.(msg.id); break;
      case "items": this.handlers.onItems?.(msg.items); break;
      case "itemKicked": this.handlers.onItemKicked?.(msg.itemId, msg.kickId, msg.x, msg.y, msg.vx, msg.vy); break;
      case "itemMoved": this.handlers.onItemMoved?.(msg.itemId, msg.x, msg.y, msg.vx, msg.vy); break;
      case "itemDropped": this.handlers.onItemDropped?.(msg.itemId, msg.itemType, msg.x, msg.y); break;
      case "placedItems": this.handlers.onPlacedItems?.(msg.items); break;
      case "itemPlaced": this.handlers.onItemPlaced?.(msg.item); break;
      case "itemRemoved": this.handlers.onItemRemoved?.(msg.itemId); break;
      case "itemHeld": this.handlers.onItemHeld?.(msg.id, msg.itemId, msg.itemType); break;
      case "itemReleased": this.handlers.onItemReleased?.(msg.id); break;
      case "snowballThrown":
        this.handlers.onSnowballThrown?.(msg.throwId, msg.sessionId, msg.x, msg.y, msg.angle, !!msg.facing);
        break;
      case "snowballHit":
        this.handlers.onSnowballHit?.(
          msg.throwId, msg.targetId, msg.targetLogin ?? "", msg.offsetX, msg.offsetY, msg.expiresAt,
        );
        break;
      case "snowballLand":
        this.handlers.onSnowballLand?.(msg.throwId, msg.x, msg.y, msg.expiresAt);
        break;
      case "snowSplats": this.handlers.onSnowSplats?.(msg.splats ?? []); break;
      case "snowSplatRemoved": this.handlers.onSnowSplatRemoved?.(msg.throwId); break;
      case "snowHitRemoved": this.handlers.onSnowHitRemoved?.(msg.targetId, msg.throwId); break;
      case "pokerRooms":
        this.handlers.onPokerRooms?.(msg.active ?? msg.rooms ?? [], msg.history ?? []);
        break;
      case "pokerState": this.handlers.onPokerState?.(msg); break;
      case "pokerClosed": this.handlers.onPokerClosed?.(); break;
      case "pokerError": this.handlers.onPokerError?.(msg.message); break;
      case "retroRooms":
        this.handlers.onRetroRooms?.(msg.active ?? [], msg.history ?? []);
        break;
      case "retroState": this.handlers.onRetroState?.(normalizeRetroState(msg)); break;
      case "retroClosed": this.handlers.onRetroClosed?.(); break;
      case "retroError": this.handlers.onRetroError?.(msg.message); break;
      case "projectorState":
        this.handlers.onProjectorState?.({
          on: !!msg.on,
          ownerId: msg.ownerId ?? null,
          index: msg.index ?? 0,
        });
        break;
      case "catState":
        this.handlers.onCatState?.({
          x: Number(msg.x) || 0,
          y: Number(msg.y) || 0,
          facing: !!msg.facing,
          moving: !!msg.moving,
        });
        break;
      case "catSay":
        if (typeof msg.text === "string" && msg.text) {
          this.handlers.onCatSay?.(msg.text);
        }
        break;
      case "achievement": this.handlers.onAchievement?.(msg.code, msg.title, msg.description, msg.image); break;
      case "airhockeyLobby":
        this.handlers.onAirHockeyLobby?.(parseAirHockeyLobby(msg));
        break;
      case "airhockeyState":
        this.handlers.onAirHockeyState?.(parseAirHockeyState(msg));
        break;
      case "airhockeyError": this.handlers.onAirHockeyError?.(msg.message); break;
      case "pong": this.handlers.onPing?.(Math.max(0, Date.now() - Number(msg.t ?? 0))); break;
    }
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }
}

/** Поле аэрохоккея (как на сервере). Нужно только для legacy-стейта. */
const AH_W = 420;
const AH_H = 700;

function parseAirHockeyLobby(msg: any): AirHockeyLobbyView {
  const raw = Array.isArray(msg.waiting) ? msg.waiting : [];
  const waiting: AirHockeyLobbyWaiter[] = [];
  for (const w of raw) {
    const side = w?.side === "red" || w?.side === "blue" ? w.side : null;
    const sessionId = typeof w?.sessionId === "string" ? w.sessionId : null;
    const login = typeof w?.login === "string" ? w.login : null;
    if (side && sessionId && login) {
      waiting.push({ side, sessionId, login });
    }
  }
  // Старый формат (одна пара полей) — на случай смешанных версий.
  if (waiting.length === 0) {
    if (msg.redSessionId && msg.redLogin) {
      waiting.push({ side: "red", sessionId: msg.redSessionId, login: msg.redLogin });
    }
    if (msg.blueSessionId && msg.blueLogin) {
      waiting.push({ side: "blue", sessionId: msg.blueSessionId, login: msg.blueLogin });
    }
  }
  return { waiting };
}

/**
 * Сервер шлёт плоские координаты ВИДА (my/opp/puck).
 * Старый формат с redPaddle/bluePaddle/puck в абсолюте — конвертим на клиенте.
 */
function parseAirHockeyState(msg: any): AirHockeyStateView {
  const mySide: AirHockeySide | null = msg.mySide ?? null;
  const base = {
    phase: msg.phase ?? "idle",
    mySide,
    redScore: msg.redScore ?? 0,
    blueScore: msg.blueScore ?? 0,
    remainingMs: msg.remainingMs ?? 0,
    redLogin: msg.redLogin ?? null,
    blueLogin: msg.blueLogin ?? null,
    redConnected: msg.redConnected !== false,
    blueConnected: msg.blueConnected !== false,
    winnerSide: msg.winnerSide ?? null,
    winnerLogin: msg.winnerLogin ?? null,
    rematchBy: msg.rematchBy === "red" || msg.rematchBy === "blue" ? msg.rematchBy : null,
    goalFreezeMs: Number(msg.goalFreezeMs ?? 0),
    goalScorerLogin: msg.goalScorerLogin ?? null,
  };

  // Новый протокол: уже вид получателя.
  if (msg.puckX != null || msg.oppX != null || msg.myX != null) {
    return {
      ...base,
      puckX: num(msg.puckX, AH_W * 0.5),
      puckY: num(msg.puckY, AH_H * 0.5),
      myX: num(msg.myX, AH_W * 0.5),
      myY: num(msg.myY, AH_H * 0.78),
      oppX: num(msg.oppX, AH_W * 0.5),
      oppY: num(msg.oppY, AH_H * 0.22),
    };
  }

  // Legacy: абсолютные nested-координаты → вид.
  const flip = mySide === "blue";
  const toView = (x: number, y: number) =>
    flip ? { x: AH_W - x, y: AH_H - y } : { x, y };
  const puck = toView(num(msg.puck?.x, AH_W * 0.5), num(msg.puck?.y, AH_H * 0.5));
  const red = {
    x: num(msg.redPaddle?.x, AH_W * 0.5),
    y: num(msg.redPaddle?.y, AH_H * 0.78),
  };
  const blue = {
    x: num(msg.bluePaddle?.x, AH_W * 0.5),
    y: num(msg.bluePaddle?.y, AH_H * 0.22),
  };
  const me = mySide === "blue" ? blue : red;
  const opp = mySide === "blue" ? red : blue;
  const meV = toView(me.x, me.y);
  const oppV = toView(opp.x, opp.y);
  return {
    ...base,
    puckX: puck.x,
    puckY: puck.y,
    myX: meV.x,
    myY: meV.y,
    oppX: oppV.x,
    oppY: oppV.y,
  };
}

function num(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeRetroState(msg: any): RetroStateView {
  const stickersRaw = msg.stickers && typeof msg.stickers === "object" ? msg.stickers : {};
  const stickers: Record<string, RetroStickerView[]> = {};
  for (const board of ["good", "improve", "actions"]) {
    const list = Array.isArray(stickersRaw[board]) ? stickersRaw[board] : [];
    stickers[board] = list.map((s: any) => ({
      id: String(s.id),
      board: String(s.board ?? board),
      text: String(s.text ?? ""),
      authorLogin: String(s.authorLogin ?? "?"),
      mine: !!s.mine,
      groupId: s.groupId == null ? null : String(s.groupId),
      reactions: normalizeReactions(s.reactions),
    }));
  }
  const memes = Array.isArray(msg.memes) ? msg.memes : [];
  return {
    id: String(msg.id),
    name: String(msg.name ?? ""),
    isAdmin: !!msg.isAdmin,
    readOnly: !!msg.readOnly,
    remainingMs: Number(msg.remainingMs) || 0,
    timerRemainingMs: Math.max(0, Number(msg.timerRemainingMs) || 0),
    participants: Array.isArray(msg.participants) ? msg.participants : [],
    moods: Array.isArray(msg.moods)
      ? msg.moods.map((m: any) => ({
          login: String(m.login ?? "?"),
          role: m.role ?? null,
          value: Math.max(0, Math.min(1, Number(m.value) || 0)),
        }))
      : [],
    stickers,
    memes: memes.map((m: any) => ({
      id: String(m.id),
      authorLogin: String(m.authorLogin ?? "?"),
      mine: !!m.mine,
      imageUrl: String(m.imageUrl ?? ""),
      reactions: normalizeReactions(m.reactions),
    })),
  };
}

function normalizeReactions(raw: unknown): RetroReactionView[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((r: any) => ({
    emoji: String(r.emoji ?? ""),
    count: Number(r.count) || 0,
    logins: Array.isArray(r.logins) ? r.logins.map(String) : [],
  }));
}
