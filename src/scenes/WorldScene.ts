import Phaser from "phaser";
import { CHARACTERS, type Character } from "../data/characters";
import { LOCATIONS, LOC, type ExitDef } from "../data/locations";
import { registerSpriteImages, spriteScale } from "../entities/sprites";
import { Dialogue } from "../ui/Dialogue";
import { CatDialogue } from "../ui/CatDialogue";
import { SpeechBubble } from "../ui/SpeechBubble";
import { ThoughtBubble } from "../ui/ThoughtBubble";
import { SlideViewer } from "../ui/SlideViewer";
import { SlidePicker } from "../ui/SlidePicker";
import { Projector } from "../ui/Projector";
import { slidePathsByOwnerId } from "../ui/slides";
import { LocationMenu } from "../ui/LocationMenu";
import { GameMenu } from "../ui/GameMenu";
import { createOfficeJump, type OfficeJump } from "../ui/createOfficeJump";
import { BulbaJumpSeason } from "../ui/BulbaJumpSeason";
import { BulbaPivvot } from "../ui/BulbaPivvot";
import { BulbaPacker } from "../ui/BulbaPacker";
import { BulbaParking } from "../ui/BulbaParking";
import { BulbaTanks } from "../ui/BulbaTanks";
import { BulbaGuess } from "../ui/BulbaGuess";
import { BulbaWordle } from "../ui/BulbaWordle";
import { BulbaColors } from "../ui/BulbaColors";
import { BulbaSurki } from "../ui/BulbaSurki";
import { BulbaQuiz } from "../ui/BulbaQuiz";
import { BulbaGames } from "../ui/BulbaGames";
import { AirHockey, type AirHockeySide } from "../ui/AirHockey";
import { KeyboardRouter } from "../ui/KeyboardRouter";
import { showCharacterSelect } from "../ui/CharacterSelect";
import { showModeSelect } from "../ui/ModeSelect";
import { EMOTES, emojiForEmote } from "../data/emotes";
import { Realtime, type RemoteState } from "../net/realtime";
import { PlanningPoker } from "../ui/PlanningPoker";
import { Retro } from "../ui/Retro";
import { RemotePlayer } from "../entities/RemotePlayer";
import { PlayerAvatar } from "../entities/PlayerAvatar";
import { BODY_TEXTURE, defaultAppearance, type PlayerAppearance } from "../data/wardrobe";
import { ItemsManager, type ObstacleCircle } from "../entities/ItemsManager";
import { Snowballs, type SnowTarget } from "../entities/Snowballs";
import { Snowfall } from "../effects/Snowfall";
import { SNOWBALL } from "../data/snowball";
import { WallClock } from "../entities/WallClock";
import { BulbaCat } from "../entities/BulbaCat";
import { BeachQuestNpc } from "../entities/BeachQuestNpc";
import { BULBA_CAT } from "../data/bulbaCat";
import { PACKAGE_QUEST, DRIVER_QUEST } from "../data/packageQuest";
import { voiceForNpc, dayXPlayerVoice } from "../data/voices";
import { LocationLoader, type Spawn, type Rect, type PlacedNpc } from "./LocationLoader";
import { AuthGate } from "../ui/AuthGate";
import { hideBootLoader } from "../ui/BootLoader";
import { Leaderboard, type LeaderboardGame, boardChangedForYou, rankDeltas } from "../ui/Leaderboard";
import { Achievements } from "../ui/Achievements";
import { AchievementPopup } from "../ui/AchievementPopup";
import { Community } from "../ui/Community";
import { DeckManager } from "../ui/DeckManager";
import { PasswordChange } from "../ui/PasswordChange";
import { BulbaCoins, BC_COIN_SRC } from "../ui/BulbaCoins";
import { Wardrobe } from "../ui/Wardrobe";
import { Ancestors } from "../ui/Ancestors";
import { NewYearGift } from "../ui/NewYearGift";
import { NY_TREE_HINT_AT } from "../data/newYearGift";
import { QuestController } from "../ui/QuestController";
import { StoryHint } from "../ui/StoryHint";
import { StoryIntro } from "../ui/StoryIntro";
import { DriverDialogue, BeachNpcDialogue, DriverBubble } from "../ui/PackageNpcDialogues";
import { PackagePeekModal } from "../ui/PackagePeekModal";
import { DayXHall, dayXLayoutFromMap } from "../ui/DayXHall";
import { Logs } from "../ui/Logs";
import { Monitoring } from "../ui/Monitoring";
import { Computer } from "../ui/Computer";
import { Laptop } from "../ui/Laptop";
import { computerEnabled, embedded } from "../embed";
import { Joystick, isTouch } from "../ui/TouchControls";
import * as api from "../net/api";

// Русское склонение: 1 слово, 2 слова, 5 слов / 1 попытка, 3 попытки, 10 попыток.
function ruPlural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.round(n));
  const mod100 = abs % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

function formatWords(v: number): string {
  return `${v} ${ruPlural(v, "слово", "слова", "слов")}`;
}

function formatAttempts(v: number): string {
  return `${v} ${ruPlural(v, "попытка", "попытки", "попыток")}`;
}

// Мини-игры для лидерборда: порядок в общем списке, заголовок и формат значения.
const GAMES: LeaderboardGame[] = [
  // Отдельные лидерборды слова дня (по числу попыток, меньше — лучше).
  { id: "wotd-bulbaguess", code: "bulbaguess", daily: true, title: "Слово дня: Bulba Guess", format: formatAttempts },
  { id: "wotd-bulbawordle", code: "bulbawordle", daily: true, title: "Слово дня: Bulba Wordle", format: formatAttempts },
  { id: "bulbajump", title: "Bulba Jump", format: (v) => String(v) },
  { id: "bulbapivvot", title: "Bulba Pivvot", format: (v) => (v / 1000).toFixed(1) + " с" },
  { id: "bulbapacker", title: "Bulba Packer", format: (v) => String(v) },
  { id: "bulbaparking", title: "Bulba Parking", format: (v) => (v / 1000).toFixed(1) + " с" },
  { id: "bulbatanks", title: "Bulba Tanks", format: (v) => String(v) },
  { id: "bulbacolors", title: "Bulba Colors", format: (v) => String(v) },
  { id: "bulbasurki", title: "Bulba Surki", format: (v) => String(v) },
  { id: "bulbaquiz", title: "Bulba Quiz", format: (v) => `уровень ${v}` },
  { id: "bulbaguess", title: "Bulba Guess", format: formatWords },
  { id: "bulbawordle", title: "Bulba Wordle", format: formatWords },
];

// Соответствие базовой игры её id в списке дневных лидербордов.
// Флаг в sessionStorage: после «Сменить режим» показать экран выбора режима,
// который при обычном входе пропускается (по умолчанию — мультиплеер).
const PICK_MODE_KEY = "bulba_pick_mode";

const WOTD_BOARD_ID: Record<string, string> = {
  bulbaguess: "wotd-bulbaguess",
  bulbawordle: "wotd-bulbawordle",
};

const SPEED = 400;
const INTERACT_DIST = 80;
const BODY_RADIUS = 26; // радиус круга персонажа (игрок/NPC) для отскока мяча
const CHAT_HOLD_MS = 4000; // сколько держать облачко своего чата после печати
const EMOTE_HOLD_MS = 2500; // сколько держать свою реакцию
const EMOTE_FONT = 30;      // размер эмодзи-реакции
const TARGET_H = 94;       // экранная высота персонажа в пикселях (+10% к 85)
const EXIT_ZONE_HALF = 52; // полразмера зоны срабатывания выхода вокруг точки двери

const THOUGHT_INTERVAL_MS = 5000;        // базовый интервал проверки «не подумать ли»
const THOUGHT_INTERVAL_JITTER_MS = 5000; // случайная добавка к интервалу — чтобы NPC думали не разом
const THOUGHT_PROBABILITY = 0.1;         // вероятность появления мысли при очередной проверке

const DEPTH = {
  // Подсказки у объектов — поверх всего мира (фон, персонажи, overlay, облачка).
  prompt: 10_000_000,
  player: 1_000_001,
  doorOverlay: 2_000_000,
  bubble: 3_000_000,
} as const;

export class WorldScene extends Phaser.Scene {
  private player!: Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private npcs: PlacedNpc[] = [];
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private router!: KeyboardRouter;
  private loader!: LocationLoader;
  private items!: ItemsManager;
  private dialogue!: Dialogue;
  private catDialogue!: CatDialogue;
  private quest!: QuestController;
  private bubble!: SpeechBubble;
  private thoughtBubbles: ThoughtBubble[] = []; // облачко мыслей на каждый NPC текущей локации (по индексу npcs)
  private thoughtTimers: Phaser.Time.TimerEvent[] = []; // персональный таймер проверки на каждый NPC
  private slides!: SlideViewer;
  private slidePicker!: SlidePicker;
  private projector!: Projector;
  private projectorOn = false;              // включён ли проектор (walk-up / мультиплеер)
  private projectorOwnerId: string | null = null;
  private projectorIndex = 0;
  private projectorFromDialogue = false;    // сюжетный показ из диалога с NPC
  private gameMenu!: GameMenu;
  private bulbaJump!: OfficeJump;
  private jumpSeason!: BulbaJumpSeason;
  private bulbaPivvot!: BulbaPivvot;
  private bulbaPacker!: BulbaPacker;
  private bulbaParking!: BulbaParking;
  private bulbaTanks!: BulbaTanks;
  private bulbaGuess!: BulbaGuess;
  private bulbaWordle!: BulbaWordle;
  private bulbaColors!: BulbaColors;
  private bulbaSurki!: BulbaSurki;
  private bulbaQuiz!: BulbaQuiz;
  private bulbaGames!: BulbaGames;
  private airHockey!: AirHockey;
  private poker!: PlanningPoker;
  private retro!: Retro;
  private authGate!: AuthGate;
  private leaderboard!: Leaderboard;
  private achievements!: Achievements;
  private achievementPopup!: AchievementPopup;
  private storyHint!: StoryHint;
  private community!: Community;
  private deckManager!: DeckManager;
  private passwordChange!: PasswordChange;
  private bulbaCoins!: BulbaCoins;
  private wardrobe!: Wardrobe;
  private ancestors!: Ancestors;
  private logs!: Logs;
  private monitoring!: Monitoring;
  private computer!: Computer;
  private laptop!: Laptop;
  private joystick: Joystick | null = null;
  private phaserAsleep = false; // Phaser loop усыплен, пока fullscreen-аркада жрёт свой rAF
  private playerBaseScale = 1; // исходный масштаб игрока (анимация множит на него)
  private walkPhase = 0;       // фаза шага игрока
  private playerLabel!: Phaser.GameObjects.Text; // бейдж с логином над игроком
  private prompt!: Phaser.GameObjects.Text;
  private nearest: PlacedNpc | null = null;
  private talking: PlacedNpc | null = null;
  private started = false;

  private multiplayer = false;
  private appearance: PlayerAppearance = defaultAppearance();
  private avatar: PlayerAvatar | null = null;
  private realtime = new Realtime();
  private remotePlayers = new Map<string, RemotePlayer>(); // чужие игроки текущей комнаты, ключ — id сессии
  private moveAcc = 0;             // накопитель времени для троттлинга отправки move
  private lastSentX = -1;
  private lastSentY = -1;
  private lastSentFacing = false;
  private bcBalanceEl = document.getElementById("bcBalance")!;

  private chosen!: Character;
  private locIndex = 0;
  private atParking = false;
  private immersiveLoc = false;
  private dayXHall!: DayXHall;
  private dayXHallEntered = false;
  private doors: Map<string, Spawn> = new Map(); // двери текущей локации (ключ — id соседней локации)
  private tv: Spawn | null = null;               // точка телевизора в текущей локации, если есть
  private ancestorsRect: Rect | null = null;     // прямоугольник стены с портретами предков (объект "ancestors")
  private printerRect: Rect | null = null;       // прямоугольник принтера с логами в дата-центре (объект "printer")
  private monitorRect: Rect | null = null;       // мониторы с графиками в комнате мониторинга (объект "monitor")
  private pokerRect: Rect | null = null;         // прямоугольник столов для Planning Poker в дата-центре (объект "poker")
  private coffeeRect: Rect | null = null;        // выдача чашки кофе на кухне чилл-зоны (объект "coffee")
  private fridgeRect: Rect | null = null;        // холодильник со снежками на кухне чилл-зоны (объект "fridge")
  private snow!: Snowballs;
  private snowfall!: Snowfall;
  private computerRect: Rect | null = null;      // ретро-ПК в дата-центре (объект "computer")
  private laptopRects: Rect[] = [];              // ноутбуки в главном офисе (laptop1..laptop4)
  private projectorRect: Rect | null = null;     // зона проектора в главном офисе (объект "projector")
  private easelRect: Rect | null = null;         // мольберт Bulba Colors в главном офисе (объект "easel")
  private packerRect: Rect | null = null;        // склад Bulba Packer в кладовой главного офиса (объект "bulbapacker")
  private quizRect: Rect | null = null;          // ТВ Bulba Quiz на средней стене чилл-зоны (объект "bulbaquiz")
  private surkiRect: Rect | null = null;         // автомат Bulba Surki в чилл-зоне (объект "bulbasurki")
  private airhockeyRedRect: Rect | null = null;  // красная сторона аэрохоккея (объект "airhockey-red")
  private airhockeyBlueRect: Rect | null = null; // синяя сторона аэрохоккея (объект "airhockey-blue")
  private airHockeyWaiting: AirHockeySide | null = null; // ждём соперника у стола
  private airHockeyInviteIds = new Set<string>(); // sessionId с облачком приглашения
  private wallClock: WallClock | null = null;    // настенные часы (точка "clock" в interactions)
  private bulbaCat: BulbaCat | null = null;      // Бульба Кот (только MP, main-office)
  private nearCat = false;                       // игрок в зоне взаимодействия с котом
  private catPoseReady = false;                  // получили ли первый catState после спавна
  private beachNpc: BeachQuestNpc | null = null; // квестовый NPC на пляже
  private nearBeachNpc = false;
  private driverDialogue!: DriverDialogue;
  private beachNpcDialogue!: BeachNpcDialogue;
  private peekModal!: PackagePeekModal;
  private storyIntro!: StoryIntro;
  private driverBubble!: DriverBubble;
  private driverTalkBtn = document.getElementById("driverTalkBtn") as HTMLButtonElement;
  private nyGift!: NewYearGift;
  private menu!: LocationMenu;
  private exitBtn = document.getElementById("exitBtn") as HTMLButtonElement;
  private exitLabel = document.getElementById("exitLabel") as HTMLSpanElement;
  private chatInput = document.getElementById("chatInput") as HTMLInputElement;
  private emoteBar = document.getElementById("emoteBar") as HTMLDivElement;
  private emoteBarBuilt = false;
  private emoteListEl: HTMLDivElement | null = null;
  private currentExit: ExitDef | null = null;
  private wotdBoardSnap = new Map<string, api.Leaderboard>();

  constructor() {
    super("World");
  }

  create(): void {
    // Только для dev/тестов: доступ к сцене из консоли/CDP (в проде вырезается).
    if (import.meta.env.DEV) (window as unknown as { __world?: WorldScene }).__world = this;

    registerSpriteImages(this);
    this.walls = this.physics.add.staticGroup();
    this.router = new KeyboardRouter();
    this.loader = new LocationLoader(this, this.walls, TARGET_H, DEPTH.doorOverlay);
    this.items = new ItemsManager(this);
    this.snow = new Snowballs(this);
    this.snowfall = new Snowfall(this);
    this.snowfall.create();
    this.snow.setHooks({
      onLand: (throwId, x, y) => {
        if (this.multiplayer) this.realtime.snowballLand(throwId, x, y);
      },
      onHit: (throwId, targetId, offsetX, offsetY) => {
        const expiresAt = Date.now() + SNOWBALL.playerTtlMs;
        this.remotePlayers.get(targetId)?.setSnowPatch(throwId, offsetX, offsetY, expiresAt);
        if (this.multiplayer) this.realtime.snowballHit(throwId, targetId, offsetX, offsetY);
      },
    });
    this.input.on("pointermove", () => this.snow.armAim());
    this.input.on("pointerdown", () => this.snow.armAim());

    this.bubble = new SpeechBubble(this);
    this.projector = new Projector(this, (slides, index) => {
      this.dialogue.paused = true;
      this.slides.open(slides, index);
    });
    this.slides = new SlideViewer(
      (index) => {
        this.projectorIndex = index;
        this.projector.setIndex(index);
        if (this.multiplayer && this.projectorOn) this.realtime.projectorIndex(index);
      },
      () => {
        this.dialogue.paused = false;
      },
    );
    this.slidePicker = new SlidePicker((owner) => this.turnProjectorOn(owner.id));
    this.dialogue = new Dialogue({
      onSay: (text) => {
        if (this.talking) {
          this.bubble.show(
            text,
            this.talking.x,
            this.talking.y - TARGET_H / 2,
            undefined,
            undefined,
            14,
            voiceForNpc(this.talking.char.id),
          );
        }
      },
      onShowSlides: (npc) => {
        this.projectorFromDialogue = true;
        this.projector.show(npc);
      },
      onClose: () => {
        this.bubble.hide();
        // Сюжетный показ не трогает общее состояние проектора.
        if (this.projectorFromDialogue && !this.projectorOn) this.projector.hide();
        this.projectorFromDialogue = false;
      },
    });
    this.catDialogue = new CatDialogue({
      onOpen: () => {
        // Сразу стоп анимации локально; сервер подтвердит catTalk и заморозит позу.
        this.bulbaCat?.stopWalk();
        this.realtime.catTalk(true);
      },
      onSay: (russian) => this.showCatSay(russian),
      onAdvice: () => {
        // Сразу показываем «думает», чтобы клик не казался пустым, пока ждём WS.
        this.showCatSay("Сейчас подумаю.");
        this.realtime.catAdvice();
      },
      onClose: () => {
        this.bubble.hide();
        this.realtime.catTalk(false);
      },
      questActive: () => this.multiplayer && this.quest.fridgeQuestStatus === "IN_PROGRESS",
      packageQuestActive: () => this.multiplayer && this.quest.packageInProgress,
    });
    this.peekModal = new PackagePeekModal();
    this.storyIntro = new StoryIntro();
    this.dayXHall = new DayXHall();
    this.quest = new QuestController({
      onBalance: (balance) => this.setBcBalance(balance),
      canRing: () => this.started && !this.modalOpenExceptQuest(),
      onPackageProgress: () => {
        this.onPackageQuestProgress();
        this.refreshStoryHint();
      },
      onQuestsChanged: () => {
        this.refreshStoryHint();
        this.laptop?.refreshTalkList();
        this.syncDayXAccess();
      },
      onPackagePeekFailed: () => this.onPackagePeekFailed(),
    });
    this.storyHint = new StoryHint();
    this.driverBubble = new DriverBubble();
    this.driverDialogue = new DriverDialogue({
      questActive: () => this.multiplayer && this.quest.packageInProgress,
      hasPackage: () => this.quest.packageHasItem,
      driverBriefed: () => this.quest.packageDriverBriefed,
      onBriefed: () => this.quest.markDriverBriefed(),
      onSay: (text) => {
        this.driverBubble.show(text);
        this.layoutDriverOverlays();
      },
      onDeliver: async () => {
        const res = await this.quest.deliverPackageToDriver();
        if (res.ok) this.items.clearQuestPackage();
        return {
          ok: res.ok,
          deliverLine: DRIVER_QUEST.deliver,
          errorLine: res.line || DRIVER_QUEST.noPackageYet,
        };
      },
      onClose: () => {
        this.driverBubble.hide();
        this.syncDriverTalkBtn();
      },
    });
    this.beachNpcDialogue = new BeachNpcDialogue({
      onSay: (text) => {
        if (!this.beachNpc || this.beachNpc.isGone) return;
        const a = this.beachNpc.bubbleAnchor();
        this.bubble.show(text, a.x, a.y, undefined, () => this.beachNpc!.bubbleAnchor(), 14, "beach");
      },
      codeAccepted: () => this.quest.packageCodeAccepted,
      onCodeAccepted: () => this.quest.markPackageCodeAccepted(),
      onCodeOk: () => {
        this.quest.markPackageReceived();
        this.beachNpc?.clearHeld();
        this.items.giveQuestPackage(this.player.x, this.player.y);
        this.beachNpc?.leave();
        this.bubble.hide();
        this.peekModal.showChoice({
          onLook: () => this.quest.startPeekFailCall(),
          onKeep: () => {},
        });
      },
      onClose: () => this.bubble.hide(),
    });
    this.driverTalkBtn.onclick = () => {
      if (!this.quest.packageInProgress) return;
      this.driverDialogue.open();
    };

    this.prompt = this.add
      .text(0, 0, "Пробел / Enter — поговорить", {
        fontFamily: "Trebuchet MS",
        fontSize: "14px",
        color: "#7ac07a",
        backgroundColor: "#000000c0",
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.prompt)
      .setVisible(false);

    this.bulbaJump = createOfficeJump();
    this.jumpSeason = new BulbaJumpSeason();
    this.jumpSeason.onPlay = () => {
      this.jumpSeason.close();
      void this.openGame("bulbajump");
    };
    this.jumpSeason.onLeave = () => this.jumpSeason.close();
    this.bulbaPacker = new BulbaPacker();
    this.bulbaPivvot = new BulbaPivvot();
    this.bulbaParking = new BulbaParking();
    this.bulbaTanks = new BulbaTanks();
    this.bulbaGuess = new BulbaGuess();
    this.bulbaWordle = new BulbaWordle();
    this.bulbaColors = new BulbaColors();
    this.bulbaSurki = new BulbaSurki();
    this.bulbaQuiz = new BulbaQuiz();
    this.airHockey = new AirHockey();
    // Закрытие fullscreen-аркады будит Phaser: update() во сне не крутится.
    for (const g of [this.bulbaJump, this.bulbaPivvot, this.bulbaPacker, this.bulbaParking, this.bulbaTanks, this.bulbaGuess, this.bulbaWordle, this.bulbaColors, this.bulbaSurki, this.airHockey]) {
      g.onClose = () => this.setPhaserAsleep(false);
    }
    this.bulbaQuiz.storyQuizAvailable = () => this.quest.quantumQuizAvailable;
    this.bulbaQuiz.onStoryQuizPassed = () => void this.quest.completeQuantumQuiz();
    this.bulbaQuiz.onClose = () => this.setPhaserAsleep(false);
    this.bulbaQuiz.onBalance = (balance) => this.setBcBalance(balance);
    this.airHockey.onLeave = () => this.realtime.airhockeyLeave();
    this.airHockey.onPaddle = (x, y) => this.realtime.airhockeyPaddle(x, y);
    this.airHockey.onRematchRequest = () => this.realtime.airhockeyRematchRequest();
    this.airHockey.onRematchCancel = () => this.realtime.airhockeyRematchCancel();
    this.airHockey.onRematchRespond = (accept) => this.realtime.airhockeyRematchRespond(accept);

    // По завершении партии игра отдаёт результат — отправляем его и показываем лидерборд.
    this.leaderboard = new Leaderboard(GAMES);
    document.getElementById("lbBtn")!.onclick = () => void this.leaderboard.open();
    document.getElementById("jumpSeasonBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      void this.jumpSeason.open();
    };
    this.achievements = new Achievements();
    this.achievementPopup = new AchievementPopup();
    document.getElementById("achBtn")!.onclick = () => void this.achievements.open();
    this.community = new Community((login) => void this.achievements.open(login));
    document.getElementById("communityBtn")!.onclick = () => void this.community.open();
    this.deckManager = new DeckManager();
    this.passwordChange = new PasswordChange();
    this.bulbaCoins = new BulbaCoins((balance) => this.setBcBalance(balance));
    this.wardrobe = new Wardrobe({
      onBalance: (balance) => this.setBcBalance(balance),
      onAppearance: (appearance) => this.applyLocalAppearance(appearance),
    });
    const bcIcon = document.getElementById("bcIcon") as HTMLImageElement | null;
    if (bcIcon) bcIcon.src = BC_COIN_SRC;
    this.ancestors = new Ancestors();
    this.nyGift = new NewYearGift(this, (balance) => this.setBcBalance(balance), (appearance) => this.applyLocalAppearance(appearance));
    this.logs = new Logs();
    this.monitoring = new Monitoring();
    this.computer = new Computer({
      showWaybill: () => this.multiplayer && this.quest.packageInProgress,
      onWaybillUnlocked: () => this.quest.markWaybillRead(),
    });
    this.laptop = new Laptop(
      () => this.quest.markLaptopOpened(),
      {
        strategy: {
          active: () => this.quest.strategyInProgress,
          onComplete: () => void this.quest.completeStrategyMeeting(),
        },
        presentation: this.quest.presentationLaptop(),
      },
    );
    document.getElementById("deckBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      this.deckManager.open();
    };
    document.getElementById("passBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      this.passwordChange.open();
    };
    document.getElementById("bcBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      void this.bulbaCoins.open();
    };
    document.getElementById("wardrobeBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      void this.wardrobe.open();
    };
    const openPhone = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      this.quest.openDirectory();
    };
    document.getElementById("phoneBtn")!.onclick = openPhone;
    document.getElementById("logoutBtn")!.onclick = () => {
      api.logout();
      window.location.reload();
    };
    // Сменить режим: перезагрузка (токен в localStorage сохраняется) чисто рвёт
    // мультиплеерное соединение/состояние; флаг заставляет показать выбор режима,
    // который при обычном входе пропускается.
    document.getElementById("modeBtn")!.onclick = () => {
      sessionStorage.setItem(PICK_MODE_KEY, "1");
      window.location.reload();
    };
    document.getElementById("deleteBtn")!.onclick = () => void this.deleteAccount();
    document.getElementById("wotdGuessBtn")!.onclick = () => void this.openDailyGame("bulbaguess");
    document.getElementById("wotdWordleBtn")!.onclick = () => void this.openDailyGame("bulbawordle");
    this.bulbaJump.onBalance = (balance) => this.setBcBalance(balance);
    this.bulbaJump.onGameOver = (v) => this.reportScore("bulbajump", v);
    this.bulbaPivvot.onGameOver = (v) => this.reportScore("bulbapivvot", v);
    this.bulbaPacker.onGameOver = (v) => this.reportScore("bulbapacker", v);
    this.bulbaParking.onGameOver = (v) => this.reportScore("bulbaparking", v);
    this.bulbaTanks.onGameOver = (v) => this.reportScore("bulbatanks", v);
    this.bulbaGuess.onGameOver = (v) => this.reportScore("bulbaguess", v);
    this.bulbaWordle.onGameOver = (v) => this.reportScore("bulbawordle", v);
    this.bulbaColors.onGameOver = (v) => this.reportScore("bulbacolors", v);
    this.bulbaSurki.onGameOver = (v) => this.reportScore("bulbasurki", v);
    this.bulbaJump.onLeaderboard = () => void this.leaderboard.open("bulbajump");
    this.bulbaPivvot.onLeaderboard = () => void this.leaderboard.open("bulbapivvot");
    this.bulbaPacker.onLeaderboard = () => void this.leaderboard.open("bulbapacker");
    this.bulbaParking.onLeaderboard = () => void this.leaderboard.open("bulbaparking");
    this.bulbaTanks.onLeaderboard = () => void this.leaderboard.open("bulbatanks");
    this.bulbaColors.onLeaderboard = () => void this.leaderboard.open("bulbacolors");
    this.bulbaSurki.onLeaderboard = () => void this.leaderboard.open("bulbasurki");
    this.bulbaQuiz.onLeaderboard = () => void this.leaderboard.open("bulbaquiz");
    this.bulbaGuess.onLeaderboard = () =>
      void this.leaderboard.open(this.bulbaGuess.isDaily ? "wotd-bulbaguess" : "bulbaguess");
    this.bulbaWordle.onLeaderboard = () =>
      void this.leaderboard.open(this.bulbaWordle.isDaily ? "wotd-bulbawordle" : "bulbawordle");
    this.bulbaGames = new BulbaGames((id) => void this.openGame(id));
    document.getElementById("bulbaGamesBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      this.bulbaGames.open();
    };
    this.bulbaGuess.onDailyOver = () => void this.reportDailyBoard("bulbaguess");
    this.bulbaWordle.onDailyOver = () => void this.reportDailyBoard("bulbawordle");
    // Возвращаем промис (а не void): игра ждёт подтверждения сохранения перед показом
    // лидерборда. При ошибке логируем, но резолвим — чтобы борд всё равно открылся.
    const saveDaily = (gameId: string, s: api.DailyProgress) =>
      api.saveDailyProgress(gameId, s).then(
        () => {},
        (e) => console.error("Не удалось сохранить прогресс слова дня:", e),
      );
    this.bulbaGuess.onDailyProgress = (s) => saveDaily("bulbaguess", s);
    this.bulbaGuess.onBalance = (balance) => this.setBcBalance(balance);
    this.bulbaWordle.onDailyProgress = (s) => saveDaily("bulbawordle", s);

    // Тач-управление (только на мобильных): джойстик двигает игрока, кнопка — действие.
    if (isTouch()) {
      this.joystick = new Joystick();
      this.joystick.onAction = () => void this.tryInteract();
    }

    this.gameMenu = new GameMenu((id) => void this.openGame(id));

    // Planning poker (только мультиплеер): модалка шлёт команды в реалтайм,
    // ответы сервера роутятся в неё из handlers в startAsRole.
    this.poker = new PlanningPoker({
      list: () => this.realtime.pokerList(),
      create: (name, scale, password) => this.realtime.pokerCreate(name, scale, password),
      join: (roomId, password) => this.realtime.pokerJoin(roomId, password),
      leave: () => this.realtime.pokerLeave(),
      addTask: (title) => this.realtime.pokerAddTask(title),
      vote: (value) => this.realtime.pokerVote(value),
      finish: () => this.realtime.pokerFinish(),
      revote: () => this.realtime.pokerRevote(),
      close: () => this.realtime.pokerClose(),
    });
    document.getElementById("pokerBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      this.poker.open();
    };

    this.retro = new Retro({
      list: () => this.realtime.retroList(),
      create: (name, password) => this.realtime.retroCreate(name, password),
      join: (roomId, password) => this.realtime.retroJoin(roomId, password),
      leave: () => this.realtime.retroLeave(),
      close: () => this.realtime.retroClose(),
      mood: (value) => this.realtime.retroMood(value),
      addSticker: (board, text) => this.realtime.retroAddSticker(board, text),
      editSticker: (stickerId, text) => this.realtime.retroEditSticker(stickerId, text),
      deleteSticker: (stickerId) => this.realtime.retroDeleteSticker(stickerId),
      groupStickers: (board, stickerIds) => this.realtime.retroGroupStickers(board, stickerIds),
      moveSticker: (payload) => this.realtime.retroMoveSticker(payload),
      react: (targetType, targetId, emoji) => this.realtime.retroReact(targetType, targetId, emoji),
      deleteMeme: (memeId) => this.realtime.retroDeleteMeme(memeId),
      timerStart: (minutes) => this.realtime.retroTimerStart(minutes),
      timerStop: () => this.realtime.retroTimerStop(),
    });
    document.getElementById("retroBtn")!.onclick = () => {
      (document.getElementById("hudPanel") as HTMLDetailsElement).open = false;
      this.retro.open();
    };

    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys("W,A,S,D") as Record<string, Phaser.Input.Keyboard.Key>;

    this.menu = new LocationMenu((to) => {
      // Уезжаем с парковки — закрываем разговор с водителем и его меню ответов.
      if (this.driverDialogue.isOpen) this.driverDialogue.close();
      this.driverBubble.hide();
      this.goTo(to);
    });

    // Потребители ввода по приоритету: полноэкранные окна (слайды, игра) поверх меню
    // (диалог, выбор игры, парковка). Выход в дверь и взаимодействие с NPC/TV
    // разбираются в update() — там Space и Enter равноценны.
    this.router.register(this.slides);
    this.router.register(this.storyIntro);
    this.router.register(this.poker);
    this.router.register(this.retro);
    this.router.register(this.airHockey);
    this.router.register(this.quest);
    this.router.register(this.dayXHall);
    this.router.register(this.peekModal);
    this.router.register(this.slidePicker);
    this.router.register(this.dialogue);
    this.router.register(this.driverDialogue);
    this.router.register(this.beachNpcDialogue);
    // Пока видна «Перевести» — Space/Enter переводят мяуканье (выше диалога кота).
    this.router.register({
      isActive: () => this.bubble.canTranslate(),
      handleKey: (e) => {
        if (e.code !== "Space" && e.code !== "Enter") return false;
        return this.bubble.tryTranslate();
      },
    });
    this.router.register(this.catDialogue);
    this.router.register(this.gameMenu);
    this.router.register({
      isActive: () =>
        this.menu.isActive() &&
        !this.driverDialogue.isOpen &&
        !this.beachNpcDialogue.isOpen &&
        !this.catDialogue.isOpen &&
        !this.dialogue.isOpen,
      handleKey: (e) => this.menu.handleKey(e),
    });
    // Взаимодействие в мире (NPC / TV / дверь) — ниже всех меню: срабатывает,
    // только если модалка не перехватила клавишу первой (иначе клавиша, которой
    // закрыли меню, «протекала» бы в мир и срабатывала повторно). Space и Enter
    // равноценны.
    this.router.register({
      isActive: () => this.started && !this.atParking && !this.modalOpen(),
      handleKey: (e) => {
        if (e.code !== "Space" && e.code !== "Enter") return false;
        return this.tryInteract();
      },
    });

    this.exitBtn.onclick = () => this.triggerExit();
    // Ввод чата (мультиплеер): stopPropagation, чтобы клавиши не уходили в управление миром.
    this.chatInput.addEventListener("keydown", (e) => this.onChatKey(e));

    // Сначала вход/регистрация. Режим по умолчанию — мультиплеер; экран выбора режима
    // показывается только после кнопки «Сменить режим» (по флагу в sessionStorage).
    this.authGate = new AuthGate();
    const start = () => {
      // Игра внутри компьютера — всегда одиночная, выбор режима там не предлагается.
      if (embedded) {
        showCharacterSelect(CHARACTERS, (chosen) => this.startAs(chosen));
      } else if (sessionStorage.getItem(PICK_MODE_KEY)) {
        sessionStorage.removeItem(PICK_MODE_KEY);
        showModeSelect((mode) => {
          if (mode === "single") showCharacterSelect(CHARACTERS, (chosen) => this.startAs(chosen));
          else void this.startMultiplayer();
        });
      } else {
        void this.startMultiplayer();
      }
    };
    hideBootLoader();
    if (api.isAuthenticated()) {
      void api
        .ensureSession()
        .then(() => {
          api.startSessionKeepalive();
          start();
        })
        .catch((error) => void this.authGate.open(error).then(start));
    } else {
      void this.authGate.open().then(start);
    }
  }

  /** Перед мини-игрой: убедиться, что JWT жив; иначе показать вход. */
  private async requireSession(): Promise<boolean> {
    try {
      await api.ensureSession();
      return true;
    } catch (e) {
      console.error("Сессия недействительна:", e);
      void this.authGate.open(e);
      return false;
    }
  }

  /** Открыть аркаду из мира только после проверки/refresh сессии. */
  private async openWorldGame(startGame: () => void): Promise<void> {
    if (!(await this.requireSession())) return;
    startGame();
  }

  // Старт мультиплеера: профиль (баланс + внешность), сразу в игру.
  private async startMultiplayer(): Promise<void> {
    try {
      const profile = await api.fetchProfile();
      this.appearance = profile.appearance ?? defaultAppearance();
      this.setBcBalance(profile.bulbaCoinBalance);
    } catch (e) {
      console.error("Не удалось получить профиль:", e);
      this.appearance = defaultAppearance();
    }
    this.startAsMp();
  }

  private setBcBalance(balance: number): void {
    this.bcBalanceEl.textContent = String(balance);
    this.bulbaGuess?.setBalance(balance);
  }

  private applyLocalAppearance(appearance: PlayerAppearance): void {
    this.appearance = appearance;
    this.avatar?.setAppearance(appearance);
    this.bulbaQuiz.setAppearance(appearance);
  }

  // Отправить результат: лидерборд показываем только если попытка изменила таблицу,
  // и тогда — со стрелками изменения ранга.
  private async reportScore(gameId: string, value: number): Promise<void> {
    try {
      await api.ensureSession();
      const before = await api.fetchLeaderboard(gameId);
      const after = await api.submitScore(gameId, value);
      if (gameId === "bulbaguess") {
        const profile = await api.fetchProfile();
        this.setBcBalance(profile.bulbaCoinBalance);
      }
      if (!boardChangedForYou(before, after)) return;
      this.leaderboard.showBoard(gameId, after, rankDeltas(before, after));
    } catch (e) {
      console.error("Не удалось отправить результат:", e);
    }
  }

  // Слово дня: сравниваем с бордом, снятым при открытии игры.
  private async reportDailyBoard(gameId: string): Promise<void> {
    const boardId = WOTD_BOARD_ID[gameId];
    try {
      const before = this.wotdBoardSnap.get(gameId) ?? { entries: [], you: null };
      const after = await api.fetchDailyLeaderboard(gameId);
      this.wotdBoardSnap.set(gameId, after);
      if (!boardChangedForYou(before, after)) return;
      this.leaderboard.showBoard(boardId, after, rankDeltas(before, after));
    } catch (e) {
      console.error("Не удалось показать лидерборд слова дня:", e);
    }
  }

  // Открыть игру в режиме слова дня: тянем сиды и сохранённый прогресс, передаём в игру.
  private async openDailyGame(gameId: "bulbaguess" | "bulbawordle"): Promise<void> {
    this.gameMenu.close();
    this.bulbaGames.close();
    if (!(await this.requireSession())) return;
    try {
      const [wotd, progress, boardSnap] = await Promise.all([
        api.fetchWotd(),
        api.fetchDailyProgress(gameId),
        api.fetchDailyLeaderboard(gameId),
      ]);
      this.wotdBoardSnap.set(gameId, boardSnap);
      if (gameId === "bulbaguess") {
        await this.bulbaGuess.openDaily(wotd.guess.today, wotd.guess.prev, progress, wotd.today);
      } else {
        await this.bulbaWordle.openDaily(wotd.wordle.today, wotd.wordle.prev, progress);
      }
      this.setPhaserAsleep(true);
    } catch (e) {
      console.error("Не удалось открыть слово дня:", e);
    }
  }

  private startAs(chosen: Character): void {
    this.chosen = chosen;
    this.player = this.physics.add.sprite(0, 0, chosen.sprite);
    this.playerBaseScale = spriteScale(this, chosen.sprite, TARGET_H);
    this.player.setScale(this.playerBaseScale).setDepth(DEPTH.player);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.walls);

    // Бейдж с логином над головой игрока — подсвечен акцентным цветом.
    this.playerLabel = this.add
      .text(0, 0, api.getLogin() ?? "Игрок", {
        fontFamily: "Trebuchet MS",
        fontSize: "14px",
        color: "#14210f",
        backgroundColor: "#7ac07a",
        padding: { x: 6, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.player);

    // Без fromId — в одиночке точка своего персонажа, в мультиплеере случайная
    // точка слоя spawns главного офиса.
    this.loadLocation(0);
    this.started = true;
    // Внутри компьютера меню не показываем совсем: мини-игр там нет, а лидерборд, ачивки
    // и настройки аккаунта — дело внешней игры.
    if (embedded) return;
    const hudPanel = document.getElementById("hudPanel") as HTMLDetailsElement;
    hudPanel.classList.remove("hidden");
    // На ПК меню сразу развёрнуто; на тач-устройствах — свёрнуто, чтобы не занимать экран.
    if (!isTouch()) hudPanel.open = true;
    this.syncHudPanel();
    void this.storyIntro.showIfNeeded().then(() => void this.jumpSeason.open());
  }

  // Удалить аккаунт: подтверждение, запрос на сервер, затем выход и перезагрузка.
  private async deleteAccount(): Promise<void> {
    if (!confirm("Удалить аккаунт? Действие необратимо — ник и результаты будут удалены.")) return;
    try {
      await api.deleteAccount();
      api.logout();
      window.location.reload();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  // Старт в мультиплеере: единый Бульбазавр с одеждой, NPC скрыты, реалтайм.
  private startAsMp(): void {
    this.multiplayer = true;
    const me: Character = {
      id: "__me__",
      name: api.getLogin() ?? "Игрок",
      sprite: "dev",
      roleLabel: "Бульбазавр",
      areaLabel: "",
      slideCount: 0,
      lines: { greet: "", who: "", doing: "", did: "" },
      thoughts: [],
    };
    this.startAs(me);
    // Физический спрайт невидим — рисуем layered-аватар.
    this.player.setTexture(BODY_TEXTURE);
    this.playerBaseScale = spriteScale(this, BODY_TEXTURE, TARGET_H);
    this.player.setScale(this.playerBaseScale).setAlpha(0);
    this.avatar = new PlayerAvatar(this, this.player.x, this.player.y, this.appearance, TARGET_H);
    this.avatar.setDepth(DEPTH.player);
    this.showEmoteBar();
    document.getElementById("workGroup")!.classList.remove("hidden");
    this.items.onKick = (itemId, kickId, x, y, vx, vy) => this.realtime.itemKick(itemId, kickId, x, y, vx, vy);
    this.items.onSync = (itemId, x, y, vx, vy) => this.realtime.itemMove(itemId, x, y, vx, vy);
    this.items.onGrab = (itemId, itemType) => this.realtime.itemGrab(itemId, itemType);
    this.items.onDrop = (itemId, itemType, x, y) => this.realtime.itemDrop(itemId, itemType, x, y);
    this.items.onPlace = (itemId, itemType, table, x, y) => this.realtime.itemPlace(itemId, itemType, table, x, y);
    this.items.onGone = (itemId) => this.realtime.itemGone(itemId);
    this.items.onSnowTake = () => this.realtime.snowballTake();
    this.realtime.connect({
      onOpen: () => {
        this.sendJoin();
        this.poker.onReconnect();
        this.retro.onReconnect();
      },
      onSnapshot: (players) => this.onSnapshot(players),
      onJoined: (player) => this.addRemote(player),
      onMoved: (id, x, y, facing) => this.remotePlayers.get(id)?.setTarget(x, y, facing),
      onAppearance: (id, appearance) => this.remotePlayers.get(id)?.setAppearance(appearance),
      onEmote: (id, code) => this.showRemoteEmote(id, code),
      onLeft: (id) => this.removeRemote(id),
      onItems: (items) => this.items.applySnapshot(items),
      onItemKicked: (itemId, kickId, x, y, vx, vy) => this.items.applyKicked(itemId, kickId, x, y, vx, vy),
      onItemMoved: (itemId, x, y, vx, vy) => this.items.applyMoved(itemId, x, y, vx, vy),
      onItemDropped: (itemId, itemType, x, y) => this.items.applyDropped(itemId, itemType, x, y),
      onPlacedItems: (items) => this.items.applyPlacedSnapshot(items),
      onItemPlaced: (item) => this.items.applyPlaced(item),
      onItemRemoved: (itemId) => this.items.applyRemoved(itemId),
      onItemHeld: (id, itemId, itemType) => {
        this.items.applyHeldByOther(itemId);
        this.remotePlayers.get(id)?.setHeldItem(itemType);
      },
      onItemReleased: (id) => this.remotePlayers.get(id)?.setHeldItem(null),
      onSnowballThrown: (throwId, _sessionId, x, y, angle, facing) => {
        if (this.snow.hasFlight(throwId)) return;
        this.snow.launch(throwId, x, y, facing, angle, false);
      },
      onSnowballHit: (throwId, targetId, targetLogin, offsetX, offsetY, expiresAt) => {
        this.snow.dismissFlight(throwId);
        const remote = this.remotePlayers.get(targetId);
        if (remote) {
          remote.setSnowPatch(throwId, offsetX, offsetY, expiresAt);
          return;
        }
        if (targetLogin && targetLogin === api.getLogin()) {
          this.avatar?.setSnowPatch(throwId, offsetX, offsetY, expiresAt);
        }
      },
      onSnowballLand: (throwId, x, y, expiresAt) => {
        this.snow.dismissFlight(throwId);
        this.snow.addSplat(throwId, x, y, expiresAt);
      },
      onSnowSplats: (splats) => this.snow.applySplatSnapshot(splats),
      onSnowSplatRemoved: (throwId) => this.snow.removeSplat(throwId),
      onSnowHitRemoved: (targetId, throwId) => {
        const remote = this.remotePlayers.get(targetId);
        if (remote) remote.clearSnowPatch(throwId);
        else this.avatar?.clearSnowPatch(throwId);
      },
      onPokerRooms: (active, history) => this.poker.onRooms(active, history),
      onPokerState: (state) => this.poker.onState(state),
      onPokerClosed: () => this.poker.onClosed(),
      onPokerError: (message) => this.poker.onError(message),
      onRetroRooms: (active, history) => this.retro.onRooms(active, history),
      onRetroState: (state) => this.retro.onState(state),
      onRetroClosed: () => this.retro.onClosed(),
      onRetroError: (message) => this.retro.onError(message),
      onProjectorState: (state) => this.applyProjectorState(state.on, state.ownerId, state.index),
      onCatState: (state) => this.applyCatState(state.x, state.y, state.facing, state.moving),
      onCatSay: (text) => this.showCatSay(text),
      onAchievement: (_code, title, description, image) => {
        this.achievementPopup.show(title, description, image);
        void api.fetchProfile().then((p) => this.setBcBalance(p.bulbaCoinBalance)).catch(() => {});
        // 3-я ачивка открывает адаптацию, 5-я — холодильник.
        void this.quest.refreshFromServer();
      },
      onAirHockeyLobby: (lobby) => this.applyAirHockeyLobby(lobby),
      onAirHockeyState: (state) => {
        if (state.phase === "playing" || state.phase === "ended") {
          this.airHockeyWaiting = null;
          if (!this.airHockey.isOpen && state.mySide) {
            this.airHockey.open(state.mySide);
            this.setPhaserAsleep(true);
          }
          this.airHockey.onState(state);
        }
      },
      onAirHockeyError: (message) => console.warn("Аэрохоккей:", message),
      onPing: (rttMs) => this.airHockey.setPing(rttMs),
    });
    void this.bootQuestsAfterIntro();
  }

  private async bootQuestsAfterIntro(): Promise<void> {
    await this.storyIntro.showIfNeeded();
    void this.quest.start();
  }

  // Панель реакций (мультиплеер): одна кнопка, список раскрывается вверх.
  private showEmoteBar(): void {
    if (!this.emoteBarBuilt) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "emote-toggle";
      toggle.textContent = "😊";
      toggle.setAttribute("aria-label", "реакции");
      toggle.setAttribute("aria-expanded", "false");
      toggle.onclick = (e) => {
        e.stopPropagation();
        const willOpen = list.classList.contains("hidden");
        list.classList.toggle("hidden", !willOpen);
        toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");
      };

      const list = document.createElement("div");
      list.className = "emote-list hidden";
      for (const e of EMOTES) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = e.emoji;
        btn.title = e.title;
        btn.onclick = () => {
          this.sendEmote(e.code);
          btn.blur();
          list.classList.add("hidden");
          toggle.setAttribute("aria-expanded", "false");
        };
        list.appendChild(btn);
      }
      this.emoteBar.append(toggle, list);
      this.emoteListEl = list;
      this.emoteBarBuilt = true;
      document.addEventListener("pointerdown", (ev) => {
        if (!this.emoteBar.contains(ev.target as Node)) this.closeEmoteList();
      });
    }
    this.syncEmoteBar();
  }

  private closeEmoteList(): void {
    this.emoteListEl?.classList.add("hidden");
    this.emoteBar.querySelector(".emote-toggle")?.setAttribute("aria-expanded", "false");
  }

  private syncEmoteBar(): void {
    if (!this.multiplayer) {
      this.emoteBar.classList.add("hidden");
      this.closeEmoteList();
      return;
    }
    const hide = LOCATIONS[this.locIndex]?.id === "day-x-hall";
    this.emoteBar.classList.toggle("hidden", hide);
    if (hide) this.closeEmoteList();
  }

  /** В зале Дня X overlay перекрывает шапку HUD — прячем меню целиком. */
  private syncHudPanel(): void {
    if (!this.started || embedded) return;
    const hud = document.getElementById("hudPanel") as HTMLDetailsElement | null;
    if (!hud) return;
    const hide = LOCATIONS[this.locIndex]?.id === "day-x-hall";
    hud.classList.toggle("hidden", hide);
    if (hide) hud.open = false;
  }

  private sendEmote(code: string): void {
    const emoji = emojiForEmote(code);
    if (!emoji) return;
    this.realtime.emote(code);
    // Свою реакцию показываем локально над своим бульбазавром; едет за игроком.
    this.bubble.show(emoji, this.player.x, this.player.y - TARGET_H * 0.95, EMOTE_HOLD_MS, () => ({
      x: this.player.x,
      y: this.player.y - TARGET_H * 0.95,
    }), EMOTE_FONT);
  }

  private showRemoteEmote(id: string, code: string): void {
    const emoji = emojiForEmote(code);
    if (emoji) this.remotePlayers.get(id)?.showEmote(emoji);
  }

  // Полный состав комнаты: пересобираем чужих аватаров с нуля.
  private onSnapshot(players: RemoteState[]): void {
    this.clearRemotes();
    for (const player of players) this.addRemote(player);
  }

  private addRemote(player: RemoteState): void {
    // На парковке ходить нельзя — это экран-меню, чужих аватаров там не показываем.
    if (this.atParking) return;
    this.remotePlayers.get(player.id)?.destroy();
    const remote = new RemotePlayer(
      this, player.appearance ?? defaultAppearance(), player.login,
      player.x, player.y, player.facing, TARGET_H,
    );
    this.remotePlayers.set(player.id, remote);
    // Пришёл с предметом в лапах — рисуем его и убираем этот предмет из мира.
    if (player.heldItemType) {
      remote.setHeldItem(player.heldItemType);
      if (player.heldItemId) this.items.applyHeldByOther(player.heldItemId);
    }
    for (const patch of player.snow ?? []) {
      remote.setSnowPatch(patch.throwId, patch.offsetX, patch.offsetY, patch.expiresAt);
    }
  }

  private removeRemote(id: string): void {
    this.remotePlayers.get(id)?.destroy();
    this.remotePlayers.delete(id);
  }

  private clearRemotes(): void {
    for (const rp of this.remotePlayers.values()) rp.destroy();
    this.remotePlayers.clear();
  }

  /** Бульба Кот только в мультиплеере и только в Главном офисе. */
  private syncBulbaCat(locationId: string, route?: Spawn[]): void {
    const want = this.multiplayer && locationId === BULBA_CAT.locationId;
    if (!want) {
      if (this.catDialogue.isOpen) this.catDialogue.close();
      this.bulbaCat?.destroy();
      this.bulbaCat = null;
      this.nearCat = false;
      this.catPoseReady = false;
      return;
    }
    if (!this.bulbaCat) {
      const start = route?.[0] ?? { x: 120, y: 550 };
      this.bulbaCat = new BulbaCat(this, start.x, start.y, false);
      this.catPoseReady = false;
    }
  }

  /** Вьетнамец на пляже — после чтения накладной, пока посылка не забрана. */
  private syncBeachQuestNpc(locationId: string): void {
    const onBeach = locationId === "vietnam-beach";
    const want =
      this.multiplayer &&
      onBeach &&
      this.quest.packageInProgress &&
      this.quest.packageWaybillRead &&
      !this.quest.packageHasItem &&
      !(this.beachNpc?.isLeaving || this.beachNpc?.isGone);

    if (!want) {
      if (this.beachNpcDialogue.isOpen) this.beachNpcDialogue.close();
      // На пляже уходящего не сносим — пусть дойдёт за край. При смене локации — сносим.
      if (this.beachNpc && (!onBeach || !this.beachNpc.isLeaving)) {
        this.beachNpc.destroy();
        this.beachNpc = null;
      }
      this.nearBeachNpc = false;
      return;
    }
    if (!this.beachNpc || this.beachNpc.isGone) {
      this.beachNpc = new BeachQuestNpc(
        this,
        PACKAGE_QUEST.beachNpc.spawnX,
        PACKAGE_QUEST.beachNpc.spawnY,
      );
    }
  }

  /** Провал заглядывания: модалка → сброс коробки → снова пляж, код уже принят. */
  private onPackagePeekFailed(): void {
    this.peekModal.showFail(() => {
      this.quest.rollbackPackagePeek();
      this.items.clearQuestPackage();
      if (this.beachNpc) {
        if (!this.beachNpc.isGone) this.beachNpc.destroy();
        this.beachNpc = null;
      }
      this.goTo(LOC.vietnamBeach);
      this.player.setPosition(PACKAGE_QUEST.beachNpc.spawnX, PACKAGE_QUEST.beachNpc.spawnY + 70);
    });
  }

  private refreshStoryHint(): void {
    if (!this.multiplayer || embedded || LOCATIONS[this.locIndex]?.id === "day-x-hall") {
      this.storyHint.hide();
      return;
    }
    void this.storyHint.refresh(this.quest.storyHintProgress());
  }

  private onPackageQuestProgress(): void {
    this.computer.syncWaybillShortcut();
    this.syncDriverTalkBtn();
    this.syncBeachQuestNpc(LOCATIONS[this.locIndex].id);
    // После F5 / перезахода — вернуть коробку в лапы, если квест ещё не сдан.
    if (
      this.multiplayer &&
      this.quest.packageHasItem &&
      !this.items.carriedIsQuestPackage()
    ) {
      this.items.giveQuestPackage(this.player.x, this.player.y);
      if (this.atParking) this.items.setCarriedVisible(false);
    }
  }

  private syncDriverTalkBtn(): void {
    const show = this.atParking && this.multiplayer && this.quest.packageInProgress;
    this.driverTalkBtn.classList.toggle("hidden", !show);
    this.layoutDriverOverlays();
  }

  /**
   * Десктоп: Phaser FIT+CENTER оставляет поля вокруг канваса — якорим оверлеи к getBoundingClientRect.
   * Тач: #stage с transform — viewport-координаты для fixed внутри сцены неверны;
   * кнопку «Поговорить с водителем» кладёт CSS над панелью эмодзи.
   */
  private layoutDriverOverlays(): void {
    const canvas = this.game.canvas;
    if (!canvas) return;

    if (!this.driverTalkBtn.classList.contains("hidden")) {
      if (isTouch()) {
        // Сбрасываем инлайн от десктоп-раскладки — позицию задаёт CSS (над emoteBar).
        this.driverTalkBtn.style.left = "";
        this.driverTalkBtn.style.top = "";
        this.driverTalkBtn.style.maxWidth = "";
      } else {
        const r = canvas.getBoundingClientRect();
        this.driverTalkBtn.style.left = `${r.left + r.width / 2}px`;
        this.driverTalkBtn.style.top = `${r.top + r.height * 0.88}px`;
        this.driverTalkBtn.style.maxWidth = `${Math.min(320, r.width * 0.7)}px`;
      }
    }

    const bubble = this.driverBubble.el;
    if (!bubble.classList.contains("hidden")) {
      if (isTouch()) {
        // В координатах сцены (containing block = #stage), не viewport.
        bubble.style.left = "18%";
        bubble.style.top = "22%";
        bubble.style.maxWidth = "min(320px, 42%)";
      } else {
        const r = canvas.getBoundingClientRect();
        bubble.style.left = `${r.left + r.width * 0.18}px`;
        bubble.style.top = `${r.top + r.height * 0.30}px`;
        bubble.style.maxWidth = `${Math.min(320, r.width * 0.36)}px`;
      }
    }
  }

  private applyCatState(x: number, y: number, facing: boolean, moving: boolean): void {
    if (!this.multiplayer || LOCATIONS[this.locIndex].id !== BULBA_CAT.locationId) return;
    if (!this.bulbaCat) {
      this.bulbaCat = new BulbaCat(this, x, y, facing);
      this.bulbaCat.snapTo(x, y, facing, moving);
      this.catPoseReady = true;
      return;
    }
    if (!this.catPoseReady) {
      this.bulbaCat.snapTo(x, y, facing, moving);
      this.catPoseReady = true;
      return;
    }
    this.bulbaCat.setTarget(x, y, facing, moving);
  }

  private showCatSay(russian: string): void {
    if (!this.bulbaCat) return;
    const a = this.bulbaCat.bubbleAnchor();
    this.bubble.showCat(russian, a.x, a.y, () => this.bulbaCat!.bubbleAnchor());
  }

  private onChatKey(e: KeyboardEvent): void {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      const text = this.chatInput.value.trim().slice(0, 200);
      this.chatInput.value = "";
      if (text) this.sendChat(text);
      this.chatInput.blur(); // вернуть управление миром
    } else if (e.key === "Escape") {
      this.chatInput.value = "";
      this.chatInput.blur();
    }
  }

  private sendChat(text: string): void {
    this.realtime.chat(text);
    // Своё сообщение показываем локально над своим бульбазавром; облачко едет за игроком.
    // Якорь выше бейджа с логином (0.7), чтобы облачко его не перекрывало.
    this.bubble.show(text, this.player.x, this.player.y - TARGET_H * 0.95, CHAT_HOLD_MS, () => ({
      x: this.player.x,
      y: this.player.y - TARGET_H * 0.95,
    }));
  }

  // Стартовая точка. В мультиплеере в главном офисе — случайная метка слоя spawns
  // (те же точки, где в одиночке стоят NPC). В одиночке — точка выбранного персонажа.
  private entrySpawn(spawns: Map<string, Spawn>, locationId: string): Spawn | undefined {
    if (this.multiplayer && locationId === "main-office") {
      const points = [...spawns.values()];
      return points.length ? Phaser.Math.RND.pick(points) : undefined;
    }
    return spawns.get(this.chosen.id);
  }

  // Отправить локацию/позицию как вход в мир (в т.ч. после реконнекта).
  private sendJoin(): void {
    if (!this.multiplayer) return;
    this.realtime.join(
      LOCATIONS[this.locIndex].id,
      Math.round(this.player.x),
      Math.round(this.player.y),
      this.player.flipX,
    );
  }

  // Строит локацию index, снося предыдущую. fromId — id локации, откуда пришли:
  // игрок встаёт в одноимённую дверь (слой doors); если её нет (фаст-тревел с парковки
  // в локацию без её двери) — в первую дверь. undefined — старт игры: в одиночке точка
  // своего персонажа, в мультиплеере случайная точка слоя spawns главного офиса.
  private loadLocation(index: number, fromId?: string): void {
    const cfg = LOCATIONS[index];
    this.locIndex = index;
    this.atParking = !!cfg.isParking;
    this.immersiveLoc = !!cfg.isParking || !!cfg.isFirstPerson;
    this.dayXHallEntered = cfg.id !== "day-x-hall" ? false : this.dayXHallEntered;

    const { npcs, doors, spawns, interactions, rects, items, physicsWalls, collisionWalls, tableRects, routes } = this.loader.load(cfg, index, this.chosen.id, this.multiplayer);
    this.npcs = npcs;
    this.syncBulbaCat(cfg.id, routes.get(BULBA_CAT.id));
    this.thoughtBubbles.forEach((b) => b.destroy());
    this.thoughtTimers.forEach((t) => t.remove());
    this.thoughtBubbles = npcs.map(() => new ThoughtBubble(this, DEPTH.bubble));
    // У каждого NPC свой период и фазовый сдвиг старта — мысли всплывают вразнобой.
    this.thoughtTimers = npcs.map((npc, i) =>
      this.time.addEvent({
        delay: THOUGHT_INTERVAL_MS + Phaser.Math.Between(0, THOUGHT_INTERVAL_JITTER_MS),
        startAt: Phaser.Math.Between(0, THOUGHT_INTERVAL_MS),
        loop: true,
        callback: () => this.tryThink(npc, this.thoughtBubbles[i]),
      }),
    );
    this.doors = doors;
    // Внутри компьютера мини-игры, Planning Poker и логи отключены — телевизор, стол
    // покера и принтер остаются частью декорации.
    this.tv = embedded ? null : interactions.get("tv") ?? null;
    this.ancestorsRect = rects.get("ancestors") ?? null;
    this.printerRect = embedded ? null : rects.get("printer") ?? null;
    this.monitorRect = embedded ? null : rects.get("monitor") ?? null;
    this.pokerRect = embedded ? null : rects.get("poker") ?? null;
    this.coffeeRect = rects.get("coffee") ?? null;
    this.fridgeRect = rects.get("fridge") ?? null;
    // На последнем уровне вложенности компьютер — просто предмет обстановки: так рекурсия
    // обрывается (см. embed.ts).
    this.computerRect = computerEnabled ? rects.get("computer") ?? null : null;
    this.laptopRects = ["laptop1", "laptop2", "laptop3", "laptop4"]
      .map((name) => rects.get(name))
      .filter((r): r is Rect => !!r);
    this.projectorRect = rects.get("projector") ?? null;
    this.easelRect = rects.get("easel") ?? null;
    this.packerRect = rects.get("bulbapacker") ?? null;
    this.quizRect = rects.get("bulbaquiz") ?? null;
    this.surkiRect = rects.get("bulbasurki") ?? null;
    this.airhockeyRedRect = this.multiplayer ? rects.get("airhockey-red") ?? null : null;
    this.airhockeyBlueRect = this.multiplayer ? rects.get("airhockey-blue") ?? null : null;
    this.wallClock?.destroy();
    this.wallClock = null;
    const clockAt = interactions.get("clock");
    if (clockAt) this.wallClock = new WallClock(this, clockAt.x, clockAt.y);
    this.items.load(items, physicsWalls, tableRects, cfg.id);
    this.snow.bind(cfg.id, physicsWalls.concat(collisionWalls));
    this.snowfall.forLocation(cfg.id);
    // Вне главного офиса общий проектор не рисуем; при возврате стейт придёт по WS
    // (или останется локальным в одиночке, если ещё не выключали).
    if (!this.projectorRect && this.projectorOn) {
      this.projector.hide();
    } else if (this.projectorRect && this.projectorOn && this.projectorOwnerId) {
      const paths = slidePathsByOwnerId(this.projectorOwnerId);
      if (paths) this.projector.showDeck(paths, this.projectorIndex);
    }

    // Прячем и физический спрайт, и layered-аватар с ником: sync видимости аватара/
    // бейджа живёт в update(), а на парковке update рано выходит.
    const showPlayer = !this.immersiveLoc;
    this.player.setVisible(showPlayer);
    this.avatar?.setVisible(showPlayer);
    this.playerLabel?.setVisible(showPlayer);
    if (this.atParking) {
      // На парковке ходить нельзя — прячем игрока и показываем меню локаций.
      this.player.setVelocity(0);
      this.menu.show(cfg, this.parkingExits(cfg));
      this.syncDriverTalkBtn();
      this.items.setCarriedVisible(false);
    } else if (cfg.isFirstPerson) {
      this.player.setVelocity(0);
      this.menu.hide();
      this.driverTalkBtn.classList.add("hidden");
      this.driverBubble.hide();
      if (this.driverDialogue.isOpen) this.driverDialogue.close();
      this.items.setCarriedVisible(false);
      this.maybeStartDayXHall(interactions);
    } else {
      this.menu.hide();
      this.driverTalkBtn.classList.add("hidden");
      this.driverBubble.hide();
      if (this.driverDialogue.isOpen) this.driverDialogue.close();
      this.items.setCarriedVisible(true);
      const p =
        fromId !== undefined
          ? doors.get(fromId) ?? doors.values().next().value
          : this.entrySpawn(spawns, cfg.id);
      if (p) this.player.setPosition(p.x, p.y);
    }
    this.syncBeachQuestNpc(cfg.id);
    this.syncEmoteBar();
    this.syncHudPanel();
    this.refreshStoryHint();
    this.nyGift.onLocation(cfg.id);
  }

  // Открыта ли модалка, перехватывающая ввод (диалог, меню игры или окно игры).
  private modalOpen(): boolean {
    return this.quest.isOpen || this.modalOpenExceptQuest();
  }

  /** Для входящего звонка: не звонить поверх других окон (телефон сам не считается). */
  private modalOpenExceptQuest(): boolean {
    return (
      this.storyIntro.isOpen ||
      this.dialogue.isOpen ||
      this.dayXHall.isOpen ||
      this.peekModal.isOpen ||
      this.driverDialogue.isOpen ||
      this.beachNpcDialogue.isOpen ||
      this.catDialogue.isOpen ||
      this.gameMenu.isOpen ||
      this.bulbaGames.isOpen ||
      this.jumpSeason.isOpen ||
      this.bulbaJump.isOpen ||
      this.bulbaPivvot.isOpen ||
      this.bulbaPacker.isOpen ||
      this.bulbaParking.isOpen ||
      this.bulbaTanks.isOpen ||
      this.bulbaGuess.isOpen ||
      this.bulbaWordle.isOpen ||
      this.bulbaSurki.isOpen ||
      this.bulbaColors.isOpen ||
      this.bulbaQuiz.isOpen ||
      this.leaderboard.isOpen ||
      this.achievements.isOpen ||
      this.community.isOpen ||
      this.deckManager.isOpen ||
      this.passwordChange.isOpen ||
      this.bulbaCoins.isOpen ||
      this.wardrobe.isOpen ||
      this.ancestors.isOpen ||
      this.nyGift.isOpen ||
      this.logs.isOpen ||
      this.monitoring.isOpen ||
      this.computer.isOpen ||
      this.laptop.isOpen ||
      this.poker.isOpen ||
      this.retro.isOpen ||
      this.airHockey.isOpen ||
      this.slidePicker.isOpen ||
      this.slides.isOpen
    );
  }

  private async openGame(id: string): Promise<void> {
    this.gameMenu.close();
    this.bulbaGames.close();
    if (!(await this.requireSession())) return;
    if (id === "bulbajump") await this.bulbaJump.open(this.appearance);
    else if (id === "bulbapivvot") this.bulbaPivvot.open();
    else if (id === "bulbapacker") this.bulbaPacker.open();
    else if (id === "bulbaparking") this.bulbaParking.open();
    else if (id === "bulbatanks") this.bulbaTanks.open();
    else if (id === "bulbacolors") this.bulbaColors.open();
    else if (id === "bulbasurki") this.bulbaSurki.open();
    else if (id === "bulbaguess") void this.bulbaGuess.open();
    else if (id === "bulbawordle") void this.bulbaWordle.open();
    else if (id === "bulbaquiz") this.bulbaQuiz.open(this.appearance);
    this.setPhaserAsleep(true);
  }

  // Пока fullscreen-аркада рисует свой canvas через rAF, Phaser (WebGL + мир) не
  // должен крутиться в фоне — на ProMotion это два полноценных цикла на main thread.
  private setPhaserAsleep(asleep: boolean): void {
    if (asleep === this.phaserAsleep) return;
    this.phaserAsleep = asleep;
    if (asleep) {
      // update() больше не крутится — прячем джойстик сразу, иначе он останется на экране.
      this.joystick?.setVisible(false);
      this.game.loop.sleep();
    } else {
      this.game.loop.wake(true);
    }
  }

  private setDayXHallWatching(watching: boolean): void {
    const bg = this.loader.background();
    if (bg) bg.setTexture(watching ? "day-x-hall-bg-watching" : "day-x-hall-bg");
    const overlay = this.loader.overlay();
    if (overlay) {
      const key = watching ? "day-x-hall-overlay-watching" : "day-x-hall-overlay";
      if (this.textures.exists(key)) overlay.setTexture(key);
    }
  }

  private maybeStartDayXHall(interactions: Map<string, Spawn>): void {
    if (this.dayXHallEntered || !this.quest.dayXInProgress) return;
    this.dayXHallEntered = true;
    const points = new Map<string, { x: number; y: number }>();
    for (const [name, pt] of interactions) points.set(name, pt);
    const layout = dayXLayoutFromMap(points);
    void this.dayXHall.begin(layout, {
      login: () => api.getLogin() ?? "Игрок",
      appearance: () => this.appearance,
      playerVoice: () => dayXPlayerVoice(this.chosen.id),
      projectorRect: () => this.projectorRect,
      onWatching: (watching) => this.setDayXHallWatching(watching),
      onFinished: async () => {
        await this.quest.refreshFromServer();
        this.goTo(LOC.mainOffice);
      },
    });
  }

  private goTo(to: number): void {
    if (LOCATIONS[this.locIndex]?.id === "day-x-hall") {
      this.dayXHall.stop();
      this.dayXHallEntered = false;
      this.setDayXHallWatching(false);
    }
    if (to === LOC.dayXHall && !this.quest.dayXInProgress) return;
    if (this.airHockey.isOpen) this.airHockey.close();
    else if (this.airHockeyWaiting) {
      this.realtime.airhockeyLeave();
      this.airHockeyWaiting = null;
      this.bubble.hide();
    }
    this.showExit(null);
    this.loadLocation(to, LOCATIONS[this.locIndex].id);
    if (this.multiplayer) {
      this.clearRemotes(); // чужие из прежней комнаты не должны оставаться
      this.realtime.room(
        LOCATIONS[this.locIndex].id,
        Math.round(this.player.x),
        Math.round(this.player.y),
        this.player.flipX,
      );
    }
  }

  /** Пункты меню парковки: зал Дня X только при активном квесте. */
  private parkingExits(cfg: (typeof LOCATIONS)[number] = LOCATIONS[LOC.parking]): ExitDef[] {
    return cfg.exits.filter((exit) => {
      if (exit.to === LOC.dayXHall) return this.quest.dayXInProgress;
      return true;
    });
  }

  /** Обновить меню парковки / выгнать из зала, если day_x уже не IN_PROGRESS. */
  private syncDayXAccess(): void {
    if (!this.started) return;
    const here = LOCATIONS[this.locIndex];
    if (here.id === "day-x-hall" && !this.quest.dayXInProgress) {
      this.goTo(LOC.parking);
      return;
    }
    if (this.atParking) {
      this.menu.show(here, this.parkingExits(here));
    }
  }

  private triggerExit(): void {
    if (this.currentExit) this.goTo(this.currentExit.to);
  }

  private showExit(exit: ExitDef | null): void {
    if (exit === this.currentExit) return;
    this.currentExit = exit;
    if (exit) {
      this.exitLabel.textContent = LOCATIONS[exit.to].enterLabel;
      this.exitBtn.classList.remove("hidden");
    } else {
      this.exitBtn.classList.add("hidden");
    }
  }

  // Первый выход, рядом с дверью которого стоит игрок. Дверь — точка слоя doors
  // с именем = id целевой локации; зона срабатывания — квадрат вокруг неё.
  private findExit(): ExitDef | null {
    for (const exit of LOCATIONS[this.locIndex].exits) {
      const door = this.doors.get(LOCATIONS[exit.to].id);
      if (
        door &&
        Math.abs(this.player.x - door.x) <= EXIT_ZONE_HALF &&
        Math.abs(this.player.y - door.y) <= EXIT_ZONE_HALF
      ) {
        return exit;
      }
    }
    return null;
  }

  update(_time: number, delta: number): void {
    if (!this.started) return;

    // Часы живут по клиентскому времени — тикают и под модалкой.
    this.wallClock?.sync();
    this.nyGift.syncSprite();

    // Модалка / парковка: не крутить анимации и физику предметов под оверлеем.
    // Уходящий пляжный NPC продолжает идти даже под модалкой.
    this.beachNpc?.update(delta);
    if (this.beachNpc?.isGone) this.beachNpc = null;

    if (this.immersiveLoc) {
      this.player.setVelocity(0);
      if (this.atParking) this.layoutDriverOverlays();
      this.prompt.setVisible(false);
      this.nyGift.hideButton();
      this.showExit(null);
      this.joystick?.setVisible(false);
      return;
    }

    if (this.modalOpen()) {
      this.player.setVelocity(0);
      this.prompt.setVisible(false);
      this.nyGift.hideButton();
      this.showExit(null);
      this.joystick?.setVisible(false);
      return;
    }

    this.animateCharacters(delta);
    this.updatePlayerLabel();
    this.bubble.update(); // своё чат-облачко едет за игроком (если follow задан)
    for (const rp of this.remotePlayers.values()) rp.update();
    this.bulbaCat?.update(delta);
    this.updateItems(delta);

    this.joystick?.setVisible(true);

    this.player.setVelocity(0);
    // Направление от клавиатуры; джойстик (если отклонён) перекрывает его.
    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) vx = -1;
    else if (this.cursors.right.isDown || this.keys.D.isDown) vx = 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) vy = -1;
    else if (this.cursors.down.isDown || this.keys.S.isDown) vy = 1;
    if (this.joystick && (this.joystick.vector.x !== 0 || this.joystick.vector.y !== 0)) {
      vx = this.joystick.vector.x;
      vy = this.joystick.vector.y;
    }
    if (vx !== 0 || vy !== 0) {
      this.player.setVelocity(vx * SPEED, vy * SPEED);
      if (vx !== 0) this.player.setFlipX(vx > 0);
      this.player.body.velocity.normalize().scale(SPEED);
    }

    if (this.multiplayer) this.syncMovement(delta);

    this.nearest = null;
    let best = INTERACT_DIST;
    for (const c of this.npcs) {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y);
      if (d < best) {
        best = d;
        this.nearest = c;
      }
    }
    this.nearCat = !!(
      this.bulbaCat &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, this.bulbaCat.x, this.bulbaCat.y) < INTERACT_DIST
    );
    this.nearBeachNpc = !!(
      this.beachNpc &&
      !this.beachNpc.isGone &&
      !this.beachNpc.isLeaving &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, this.beachNpc.x, this.beachNpc.y) < INTERACT_DIST
    );

    this.showExit(this.findExit());
    this.nyGift.hideButton();

    // Только подсказки: сами действия по Space/Enter выполняет консьюмер роутера
    // (tryInteract) — так клавиша, закрывшая меню, не срабатывает повторно в мире.
    const carrying = this.items.carrying();
    if (carrying && this.items.carriedIsQuestPackage()) {
      this.showPrompt("Посылку можно сдать водителю на парковке", this.player.x, this.player.y);
    } else if (carrying && this.items.carriedIsSnowball()
        && this.fridgeRect && this.nearRect(this.fridgeRect) && this.items.snowStock < 100) {
      this.showPrompt(
        "Пробел / Enter — взять снежок",
        this.fridgeRect.x + this.fridgeRect.w / 2,
        this.fridgeRect.y + this.fridgeRect.h,
      );
    } else if (carrying && this.items.carriedIsSnowball()) {
      const deg = Math.round(this.snow.angleDeg());
      this.showPrompt(
        `Пробел / Enter — бросить снежок ×${this.items.snowStock} (${deg}°)`,
        this.player.x,
        this.player.y,
      );
    } else if (carrying && !this.items.carriedIsCoffee()) {
      this.showPrompt("Пробел / Enter — бросить предмет", this.player.x, this.player.y);
    } else if (carrying && this.items.canPlaceCarried(this.player.x, this.player.y)) {
      // Чашку подсказываем только у свободного места на столе: в остальных точках её
      // поставить некуда, и Space/Enter уходит дальше по цепочке взаимодействий.
      this.showPrompt("Пробел / Enter — поставить чашку", this.player.x, this.player.y);
    } else if (!carrying && this.items.grabbableNear(this.player.x, this.player.y)) {
      this.showPrompt("Пробел / Enter — взять предмет", this.player.x, this.player.y);
    } else if (this.nyGift.engage(this.player.x, this.player.y)) {
      const hint = this.nyGift.hint();
      if (hint) this.showPrompt(hint, NY_TREE_HINT_AT.x, NY_TREE_HINT_AT.y);
      else this.prompt.setVisible(false);
    } else if (this.projectorRect && this.nearRect(this.projectorRect)) {
      const label = this.projectorOn
        ? "Пробел / Enter — выключить проектор"
        : "Пробел / Enter — включить проектор";
      this.showPrompt(
        label,
        this.projectorRect.x + this.projectorRect.w / 2,
        this.projectorRect.y + this.projectorRect.h,
      );
    } else if (this.easelRect && this.nearRect(this.easelRect)) {
      this.showPrompt(
        "Пробел / Enter — сыграть в Bulba Colors",
        this.easelRect.x + this.easelRect.w / 2,
        this.easelRect.y + this.easelRect.h,
      );
    } else if (this.packerRect && this.nearRect(this.packerRect)) {
      this.showPrompt(
        "Пробел / Enter — сыграть в Bulba Packer",
        this.packerRect.x + this.packerRect.w / 2,
        this.packerRect.y + this.packerRect.h,
      );
    } else if (this.quizRect && this.nearRect(this.quizRect)) {
      this.showPrompt(
        "Пробел / Enter — сыграть в Bulba Quiz",
        this.quizRect.x + this.quizRect.w / 2,
        this.quizRect.y + this.quizRect.h,
      );
    } else if (this.surkiRect && this.nearRect(this.surkiRect)) {
      this.showPrompt(
        "Пробел / Enter — сыграть в Bulba Surki",
        this.surkiRect.x + this.surkiRect.w / 2,
        this.surkiRect.y + this.surkiRect.h,
      );
    } else if (this.airhockeyRedRect && this.nearRect(this.airhockeyRedRect)) {
      this.showPrompt(
        "Пробел / Enter — аэрохоккей (красная сторона)",
        this.airhockeyRedRect.x + this.airhockeyRedRect.w / 2,
        this.airhockeyRedRect.y + this.airhockeyRedRect.h,
      );
    } else if (this.airhockeyBlueRect && this.nearRect(this.airhockeyBlueRect)) {
      this.showPrompt(
        "Пробел / Enter — аэрохоккей (синяя сторона)",
        this.airhockeyBlueRect.x + this.airhockeyBlueRect.w / 2,
        this.airhockeyBlueRect.y + this.airhockeyBlueRect.h,
      );
    } else {
      // У столов с ноутбуками зона NPC и ноутбука пересекаются — берём то, что ближе.
      const nearLaptop = this.nearestLaptop();
      const laptopDist = nearLaptop ? this.distToRect(nearLaptop) : Infinity;
      const npcDist = this.nearest
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, this.nearest.x, this.nearest.y)
        : Infinity;
      const catDist = this.nearCat && this.bulbaCat
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, this.bulbaCat.x, this.bulbaCat.y)
        : Infinity;
      const beachDist = this.nearBeachNpc && this.beachNpc
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, this.beachNpc.x, this.beachNpc.y)
        : Infinity;
      if (nearLaptop && laptopDist <= npcDist && laptopDist <= catDist && laptopDist <= beachDist) {
        this.showPrompt(
          "Пробел / Enter — включить компьютер",
          nearLaptop.x + nearLaptop.w / 2,
          nearLaptop.y + nearLaptop.h,
        );
      } else if (this.nearBeachNpc && this.beachNpc && beachDist <= npcDist && beachDist <= catDist) {
        this.showPrompt("Пробел / Enter — поговорить", this.beachNpc.x, this.beachNpc.y);
      } else if (this.nearCat && this.bulbaCat && catDist <= npcDist) {
        this.showPrompt("Пробел / Enter — поговорить", this.bulbaCat.x, this.bulbaCat.y);
      } else if (this.nearest) {
        this.showPrompt("Пробел / Enter — поговорить", this.nearest.x, this.nearest.y);
      } else if (this.tv && this.near(this.tv)) {
        this.showPrompt("Пробел / Enter — выбрать игру", this.tv.x, this.tv.y);
      } else if (this.ancestorsRect && this.nearRect(this.ancestorsRect)) {
        this.showPrompt(
          "Пробел / Enter — прочитать",
          this.ancestorsRect.x + this.ancestorsRect.w / 2,
          this.ancestorsRect.y + this.ancestorsRect.h,
        );
      } else if (this.printerRect && this.nearRect(this.printerRect)) {
        this.showPrompt(
          "Пробел / Enter — посмотреть логи",
          this.printerRect.x + this.printerRect.w / 2,
          this.printerRect.y + this.printerRect.h,
        );
      } else if (this.monitorRect && this.nearRect(this.monitorRect)) {
        this.showPrompt(
          "Пробел / Enter — посмотреть графики",
          this.monitorRect.x + this.monitorRect.w / 2,
          this.monitorRect.y + this.monitorRect.h,
        );
      } else if (this.pokerRect && this.nearRect(this.pokerRect)) {
        this.showPrompt(
          "Пробел / Enter — сыграть в Planning Poker",
          this.pokerRect.x + this.pokerRect.w / 2,
          this.pokerRect.y + this.pokerRect.h,
        );
      } else if (this.computerRect && this.nearRect(this.computerRect)) {
        this.showPrompt(
          "Пробел / Enter — включить компьютер",
          this.computerRect.x + this.computerRect.w / 2,
          this.computerRect.y + this.computerRect.h,
        );
      } else if (this.fridgeRect && !carrying && this.nearRect(this.fridgeRect)) {
        this.showPrompt(
          "Пробел / Enter — взять снежок",
          this.fridgeRect.x + this.fridgeRect.w / 2,
          this.fridgeRect.y + this.fridgeRect.h,
        );
      } else if (this.coffeeRect && !carrying && this.nearRect(this.coffeeRect)) {
        this.showPrompt(
          "Пробел / Enter — получить чашку кофе",
          this.coffeeRect.x + this.coffeeRect.w / 2,
          this.coffeeRect.y + this.coffeeRect.h,
        );
      } else {
        this.prompt.setVisible(false);
      }
    }
  }

  // Физика предметов: отскоки от NPC и чужих игроков, удары своего игрока.
  // Скорость игрока берётся с прошлого кадра — для направления удара этого достаточно.
  private updateItems(delta: number): void {
    const player = this.player.visible
      ? {
          x: this.player.x,
          y: this.player.y,
          r: BODY_RADIUS,
          vx: this.player.body.velocity.x,
          vy: this.player.body.velocity.y,
        }
      : null;
    const obstacles: ObstacleCircle[] = [];
    for (const npc of this.npcs) obstacles.push({ x: npc.x, y: npc.y, r: BODY_RADIUS });
    for (const rp of this.remotePlayers.values()) obstacles.push({ x: rp.x, y: rp.y, r: BODY_RADIUS });
    this.items.update(delta, player, obstacles);
    this.items.carry(this.player.x, this.player.y);
    if (this.items.carriedIsSnowball()) {
      this.snow.sample(this.input.activePointer.y, this.scale.height);
    }
    this.snow.update(delta, this.snowTargets());
    if (this.items.carriedIsSnowball() && this.player.visible) {
      this.snow.showAim(this.player.x, this.player.y, this.player.flipX, this.snowTargets());
    } else {
      this.snow.hideAim();
    }
  }

  private snowTargets(): SnowTarget[] {
    const targets: SnowTarget[] = [];
    for (const [id, remote] of this.remotePlayers) {
      targets.push({ id, x: remote.x, y: remote.y, facingRight: remote.facingRight });
    }
    return targets;
  }

  private throwSnowball(): void {
    const itemId = this.items.takeSnowball();
    if (!itemId) return;
    const throwId = `throw-${Math.random().toString(36).slice(2, 10)}`;
    const facing = this.player.flipX;
    const angle = Math.round(this.snow.angleDeg());
    this.snow.launch(throwId, this.player.x, this.player.y, facing, angle, true);
    if (this.multiplayer) {
      this.realtime.snowballThrow(throwId, itemId, Math.round(this.player.x), Math.round(this.player.y), angle, facing);
    }
  }

  // Действие по Space/Enter рядом с объектом. Приоритет: предмет в лапах (поставить) →
  // взять предмет → проектор → мольберт → склад Packer → автомат Surki → ноутбук/NPC (кто ближе) →
  // телевизор → стена предков → принтер → мониторы → покер → компьютер → выдача кофе → дверь.
  // Взятие идёт раньше стационарных объектов: иначе чашку, стоящую на столе покера, было
  // бы не поднять — тем же пробелом открывался бы покер.
  private tryInteract(): boolean {
    // В лапах уже что-то есть.
    if (this.items.carrying()) {
      // У двери — уходим в соседнюю локацию вместе с предметом.
      if (this.currentExit) {
        this.triggerExit();
        return true;
      }
      if (this.items.carriedIsQuestPackage()) {
        // Квестовую посылку нельзя бросить — только сдать водителю на парковке.
        // Не перехватываем Space: можно взаимодействовать с NPC и объектами.
      } else if (this.items.carriedIsSnowball()) {
        if (this.fridgeRect && this.nearRect(this.fridgeRect) && this.items.snowStock < 100
            && this.items.giveSnowball(this.player.x, this.player.y)) {
          return true;
        }
        this.throwSnowball();
        return true;
      } else if (this.items.carriedIsCoffee()) {
        // Чашку можно поставить только на свободное место на столе рядом; иначе не
        // мешаем другим действиям (можно, например, донести кофе до двери).
        if (this.items.releaseCarried(this.player.x, this.player.y, this.player.flipX)) return true;
      } else {
        // Мяч бросаем где угодно.
        this.items.releaseCarried(this.player.x, this.player.y, this.player.flipX);
        return true;
      }
    }
    if (!this.items.carriedIsQuestPackage() && this.items.grabNear(this.player.x, this.player.y)) {
      return true;
    }
    if (this.nyGift.tryActivate(this.player.x, this.player.y)) {
      return true;
    }
    if (this.projectorRect && this.nearRect(this.projectorRect)) {
      if (this.projectorOn) this.turnProjectorOff();
      else this.slidePicker.open();
      return true;
    }
    if (this.easelRect && this.nearRect(this.easelRect)) {
      void this.openWorldGame(() => this.bulbaColors.open());
      return true;
    }
    if (this.packerRect && this.nearRect(this.packerRect)) {
      void this.openWorldGame(() => {
        this.bulbaPacker.open();
        this.setPhaserAsleep(true);
      });
      return true;
    }
    if (this.quizRect && this.nearRect(this.quizRect)) {
      void this.openWorldGame(() => {
        this.bulbaQuiz.open(this.appearance);
        this.setPhaserAsleep(true);
      });
      return true;
    }
    if (this.surkiRect && this.nearRect(this.surkiRect)) {
      void this.openWorldGame(() => {
        this.bulbaSurki.open();
        this.setPhaserAsleep(true);
      });
      return true;
    }
    if (this.airhockeyRedRect && this.nearRect(this.airhockeyRedRect)) {
      this.joinAirHockey("red");
      return true;
    }
    if (this.airhockeyBlueRect && this.nearRect(this.airhockeyBlueRect)) {
      this.joinAirHockey("blue");
      return true;
    }
    {
      const nearLaptop = this.nearestLaptop();
      const laptopDist = nearLaptop ? this.distToRect(nearLaptop) : Infinity;
      const npcDist = this.nearest
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, this.nearest.x, this.nearest.y)
        : Infinity;
      const catDist = this.nearCat && this.bulbaCat
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, this.bulbaCat.x, this.bulbaCat.y)
        : Infinity;
      const beachDist = this.nearBeachNpc && this.beachNpc
        ? Phaser.Math.Distance.Between(this.player.x, this.player.y, this.beachNpc.x, this.beachNpc.y)
        : Infinity;
      if (nearLaptop && laptopDist <= npcDist && laptopDist <= catDist && laptopDist <= beachDist) {
        this.laptop.open();
        return true;
      }
      if (this.nearBeachNpc && this.beachNpc && beachDist <= npcDist && beachDist <= catDist) {
        this.beachNpcDialogue.open();
        return true;
      }
      if (this.nearCat && this.bulbaCat && catDist <= npcDist) {
        this.catDialogue.open();
        return true;
      }
      if (this.nearest) {
        this.talking = this.nearest;
        this.thoughtBubbles[this.npcs.indexOf(this.nearest)]?.hide();
        this.dialogue.open(this.nearest.char);
        return true;
      }
    }
    if (this.tv && this.near(this.tv)) {
      this.gameMenu.open();
      return true;
    }
    if (this.ancestorsRect && this.nearRect(this.ancestorsRect)) {
      this.ancestors.open();
      return true;
    }
    if (this.printerRect && this.nearRect(this.printerRect)) {
      void this.logs.open();
      return true;
    }
    if (this.monitorRect && this.nearRect(this.monitorRect)) {
      void this.monitoring.open();
      return true;
    }
    if (this.pokerRect && this.nearRect(this.pokerRect)) {
      this.poker.open();
      return true;
    }
    if (this.computerRect && this.nearRect(this.computerRect)) {
      this.computer.open();
      return true;
    }
    // Занятые лапы — кофемашина молчит, и клавиша уходит дальше (например, в дверь).
    if (this.fridgeRect && this.nearRect(this.fridgeRect)
        && this.items.giveSnowball(this.player.x, this.player.y)) {
      return true;
    }
    if (this.coffeeRect && this.nearRect(this.coffeeRect)
        && this.items.giveCoffee(this.player.x, this.player.y)) {
      return true;
    }
    if (this.currentExit) {
      this.triggerExit();
      return true;
    }
    return false;
  }

  // Процедурная анимация без отдельных кадров: при ходьбе игрок покачивается и
  // подпрыгивает. Меняем только масштаб и угол (визуально), физическое тело и
  // позиция не затрагиваются.
  private animateCharacters(delta: number): void {
    const moving = this.player.body.velocity.lengthSq() > 4;
    if (moving) {
      this.walkPhase += delta * 0.013;
      const swing = Math.sin(this.walkPhase);
      const bounce = Math.abs(Math.sin(this.walkPhase)); // дважды за шаг — на каждую ногу
      this.player.setAngle(swing * 5);
      this.player.scaleY = this.playerBaseScale * (1 + bounce * 0.05);
    } else {
      this.walkPhase = 0;
      this.player.setAngle(0);
      this.player.scaleY = this.playerBaseScale;
    }
    if (this.avatar) {
      this.avatar.setPosition(this.player.x, this.player.y);
      this.avatar.setFlipX(this.player.flipX);
      this.avatar.setDepth(this.player.depth);
      this.avatar.setVisible(this.player.visible);
      this.avatar.container.setAngle(this.player.angle);
      this.avatar.container.setScale(1, this.player.scaleY / this.playerBaseScale);
      this.avatar.updateSnow(Date.now());
    }
  }

  // Срабатывает по персональному таймеру NPC: если он свободен, с вероятностью
  // THOUGHT_PROBABILITY всплывает облачко со случайной мыслью.
  private tryThink(npc: PlacedNpc, bubble: ThoughtBubble): void {
    if (!this.started || this.atParking || this.modalOpen()) return;
    if (bubble.isActive || npc === this.talking) return;
    if (Math.random() > THOUGHT_PROBABILITY) return;
    const thought = Phaser.Utils.Array.GetRandom(npc.char.thoughts);
    bubble.show(thought, npc.x, npc.y - TARGET_H / 2);
  }

  // Шлём свою позицию не чаще ~10/сек и только при изменении.
  private syncMovement(delta: number): void {
    this.moveAcc += delta;
    if (this.moveAcc < 100) return;
    this.moveAcc = 0;
    const x = Math.round(this.player.x);
    const y = Math.round(this.player.y);
    const facing = this.player.flipX;
    if (x === this.lastSentX && y === this.lastSentY && facing === this.lastSentFacing) return;
    this.lastSentX = x;
    this.lastSentY = y;
    this.lastSentFacing = facing;
    this.realtime.move(x, y, facing);
  }

  // Бейдж следует за игроком над его головой; прячется вместе с игроком (напр. на парковке).
  private updatePlayerLabel(): void {
    this.playerLabel.setVisible(this.player.visible);
    if (this.player.visible) {
      this.playerLabel.setPosition(this.player.x, this.player.y - TARGET_H * 0.7);
    }
  }

  private turnProjectorOn(ownerId: string): void {
    if (this.multiplayer) {
      this.realtime.projectorOn(ownerId);
      return;
    }
    this.applyProjectorState(true, ownerId, 0);
  }

  private turnProjectorOff(): void {
    if (this.multiplayer) {
      this.realtime.projectorOff();
      return;
    }
    this.applyProjectorState(false, null, 0);
  }

  private applyProjectorState(on: boolean, ownerId: string | null, index: number): void {
    if (!on || !ownerId) {
      this.projectorOn = false;
      this.projectorOwnerId = null;
      this.projectorIndex = 0;
      this.projectorFromDialogue = false;
      this.projector.hide();
      if (this.slides.isOpen) this.slides.close();
      return;
    }
    const paths = slidePathsByOwnerId(ownerId);
    if (!paths) return;

    const sameDeck = this.projectorOn && this.projectorOwnerId === ownerId;
    this.projectorOn = true;
    this.projectorOwnerId = ownerId;
    this.projectorIndex = index;
    this.projectorFromDialogue = false;

    if (this.locIndex === LOC.mainOffice) {
      if (sameDeck) this.projector.setIndex(index);
      else this.projector.showDeck(paths, index);
    }

    if (this.slides.isOpen) {
      if (sameDeck) this.slides.syncIndex(index);
      else this.slides.syncDeck(paths, index);
    }
  }

  private joinAirHockey(side: AirHockeySide): void {
    if (!this.multiplayer) return;
    // Повторный пробел на той же стороне — отмена ожидания.
    if (this.airHockeyWaiting === side) {
      this.realtime.airhockeyLeave();
      return;
    }
    this.realtime.airhockeyJoin(side);
  }

  private applyAirHockeyLobby(lobby: { waiting: { side: AirHockeySide; sessionId: string; login: string }[] }): void {
    const next = new Set<string>();
    for (const w of lobby.waiting) next.add(w.sessionId);
    for (const id of this.airHockeyInviteIds) {
      if (!next.has(id)) this.remotePlayers.get(id)?.hideBubble();
    }
    for (const w of lobby.waiting) {
      this.remotePlayers.get(w.sessionId)?.showInvite(AirHockey.inviteText(w.side));
    }
    this.airHockeyInviteIds = next;

    const me = api.getLogin();
    const mine = lobby.waiting.find((w) => w.login === me);
    if (mine) {
      this.airHockeyWaiting = mine.side;
      this.bubble.show(AirHockey.inviteText(mine.side), this.player.x, this.player.y - TARGET_H * 0.95, undefined, () => ({
        x: this.player.x,
        y: this.player.y - TARGET_H * 0.95,
      }));
    } else if (this.airHockeyWaiting) {
      this.airHockeyWaiting = null;
      if (!this.airHockey.isOpen) this.bubble.hide();
    }
  }

  private near(p: Spawn): boolean {
    return Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y) < INTERACT_DIST;
  }

  // Расстояние от игрока до ближайшей точки прямоугольника (0, если игрок внутри).
  private distToRect(r: Rect): number {
    const dx = Math.max(r.x - this.player.x, 0, this.player.x - (r.x + r.w));
    const dy = Math.max(r.y - this.player.y, 0, this.player.y - (r.y + r.h));
    return Math.hypot(dx, dy);
  }

  private nearRect(r: Rect): boolean {
    return this.distToRect(r) < INTERACT_DIST;
  }

  // Ближайший ноутбук в радиусе взаимодействия, либо null.
  private nearestLaptop(): Rect | null {
    let best: Rect | null = null;
    let bestDist = INTERACT_DIST;
    for (const r of this.laptopRects) {
      const d = this.distToRect(r);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  private showPrompt(text: string, x: number, y: number): void {
    this.prompt.setText(text).setPosition(x, y - TARGET_H * 0.85).setVisible(true);
  }
}
