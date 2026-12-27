import type { JumpStyle } from "../net/api";

type Theme = Exclude<JumpStyle, "default">;
type Ctx = CanvasRenderingContext2D;
export type PlatformType = "normal" | "belt" | "fragile" | "safety" | "mover";

const colors = {
  space:     { sky: "#070a12", base: "#8497d8", light: "#83faff", ink: "#242956", trim: "#ffc763" },
  doodle:    { sky: "#fffbed", base: "#a5dc60", light: "#ffed92", ink: "#383446", trim: "#ff7963" },
  "new-year":{ sky: "#143748", base: "#279579", light: "#edffff", ink: "#103343", trim: "#ef455e" },
  cyberpunk: { sky: "#180e29", base: "#492576", light: "#2bffed", ink: "#180b37", trim: "#ff49be" },
};

export function background(c: Ctx, theme: JumpStyle, w: number, h: number, score = 0) {
  c.save();
  c.fillStyle = theme === "default" ? "#0e1620" : colors[theme].sky;
  c.fillRect(0, 0, w, h);
  if (theme === "space" || theme === "new-year") {
    c.fillStyle = theme === "space" ? "#e4efffa6" : "#d1f6ff42";
    for (let i = 0; i < w * h / 2600; i++) {
      const size = theme === "space" ? 1 : 2;
      c.fillRect((i * 197 + 17) % w, (i * i * 31 + 53 * i + 7) % h, size, size);
    }
  } else {
    const grid = theme === "doodle";
    const step = grid ? 20 : theme === "default" ? 56 : 6;
    c.fillStyle = grid ? "#5496ce33" : theme === "default" ? "#ffffff0d" : "#df79ff0b";
    if (grid) for (let x = 0; x < w; x += step) c.fillRect(x, 0, 1, h);
    const offset = theme === "default" ? (score * 6) % step - 1 : 0;
    for (let y = offset; y < h; y += step) c.fillRect(0, y, w, grid ? 1 : 2);
  }
  c.restore();
}

function shape(c: Ctx, path: string, fill: string, stroke?: string) {
  const p = new Path2D(path);
  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}

// Трещины прорезают сам материал. После первого прыжка разлом расходится к краям.
function fragile(c: Ctx, theme: Theme, damaged: boolean) {
  const { ink, trim } = colors[theme];
  c.lineJoin = "round";
  c.lineWidth = 2;
  switch (theme) {
    case "space":
      // Сколотая каменная плита.
      shape(c, "M1 7L7 1H59L67 6L60 15H11Z", damaged ? "#b17c6c" : "#dfa485", "#663f45");
      shape(c, "M4 6L8 2H58L63 5L43 4L20 6Z", "#ffdbab");
      shape(c, "M10 8L20 6L15 14ZM48 14L53 7L62 8L59 14Z", "#925853");
      break;
    case "doodle":
      // Надломленная дощечка с карандашной штриховкой.
      shape(c, "M2 3L29 1L35 4L40 1L66 2L65 14L39 15L32 12L27 15L2 14Z",
        damaged ? "#e38b58" : "#ffc775", ink);
      shape(c, "M6 11l5 -6m0 7l5 -7m0 7l4 -6M47 6l14 -1M53 10h7", "transparent", "#995439");
      break;
    case "new-year":
      // Лёд с неровным нижним краем и снежной шапкой.
      shape(c, "M2 3H66L63 12L56 10L50 16L44 11L31 15L20 11L14 16L5 12Z",
        damaged ? "#5ba2ce" : "#91dbff", "#4684ad");
      shape(c, "M1 5Q2 0 8 0H61Q67 0 67 5L48 4L43 7L29 4L10 6Z", "#fff");
      break;
    case "cyberpunk":
      // Разорванная неоновая панель.
      shape(c, "M1 1H28L32 4L38 1H67L61 15H7Z", damaged ? "#9d315d" : "#d84979", trim);
      shape(c, "M3 3H26M41 3H65M8 11H20M48 11H60", "transparent", "#ffec73");
  }
  c.strokeStyle = ink;
  c.lineWidth = damaged ? 2.6 : 2;
  c.stroke(new Path2D(damaged
    ? "M30 0L37 6L29 10L34 16M33 8L22 5L14 10L5 6M36 6L46 11L54 5L63 8M22 5L19 1M46 11L49 15"
    : "M30 0L37 6L30 10L34 15M35 7L44 5L48 9"));
}

export function platform(c: Ctx, theme: Theme, w: number, type: PlatformType, hits = 0, vx = 0, phase = 0) {
  const { base, light, ink, trim } = colors[theme];
  c.save();
  if (type === "fragile") {
    c.scale(w / 68, 1);
    fragile(c, theme, hits > 0);
    c.restore();
    return;
  }
  const body = type === "mover" ? "#68b9ff" : base;
  c.lineWidth = 2;
  c.lineJoin = "round";
  switch (theme) {
    case "space":
      shape(c, `M1 6L8 1H${w-8}L${w-1} 6L${w-10} 15H10Z`, body, ink);
      c.fillStyle = light;
      c.fillRect(8, 1, w-16, 3);
      c.fillStyle = ink;
      c.fillRect(9, 7, w-18, 6);
      c.fillStyle = trim;
      for (const x of [11, w-17]) c.fillRect(x, 8, 6, 3);
      break;
    case "doodle":
      shape(c, `M2 5Q2 0 10 1L${w-7} 2Q${w} 1 ${w-2} 11Q${w-2} 16 ${w-10} 14L7 15Q0 15 2 5Z`, body, ink);
      c.fillStyle = "#ffffff99";
      c.fillRect(7, 4, w-16, 2);
      shape(c, "M7 12l4 -5m1 5l4 -5m1 5l4 -5", "transparent", "#44463580");
      break;
    case "new-year":
      c.fillStyle = body;
      c.fillRect(3, 3, w-6, 12);
      c.fillStyle = trim;
      for (let x = 8; x < w-8; x += 16) c.fillRect(x, 6, 5, 9);
      shape(c, `M1 6Q1 0 8 0H${w-7}Q${w} 0 ${w-1} 6L${w-10} 6q-3 10 -7 0H15q-4 8 -6 0Z`, light);
      break;
    case "cyberpunk":
      shape(c, `M1 1H${w-1}V8L${w-9} 15H8L1 9Z`, body, trim);
      c.fillStyle = light;
      c.fillRect(0, 0, w, 3);
      for (let x = 6; x <= 14; x += 4) c.fillRect(x, 6, 2, 4);
  }
  if (type === "belt" || type === "mover") {
    c.translate(w/2, 8);
    c.fillStyle = ink;
    if (type === "belt") {
      if (vx < 0) c.scale(-1, 1);
      c.fillRect(-15, -6, 30, 13);
      c.strokeStyle = light;
      c.stroke(new Path2D("M-10 -4l5 4l-5 4M-2 -4l5 4l-5 4M6 -4l5 4l-5 4"));
    } else {
      c.fillRect(-10, -6, 20, 12);
      if (Math.cos(phase) < 0) c.scale(1, -1);
      shape(c, "M-7 -3H7L0 4Z", light);
    }
  }
  c.restore();
}

// Для маленьких бонусов важен контраст с верхней кромкой платформы.
const gearColors = {
  space: { cap: "#ff693c", tank: "#ffad32", light: "#fff4cd", ink: "#54223a", trim: "#ff6438" },
  doodle: { ...colors.doodle, cap: colors.doodle.trim, tank: "#ffac54" },
  "new-year": { ...colors["new-year"], cap: colors["new-year"].trim, tank: colors["new-year"].trim },
  cyberpunk: { cap: "#ff36a4", tank: "#ff6200", light: "#ffcb75", ink: "#ff922b", trim: "#ff36a4" },
};

// Локальные координаты одинаковы для бонуса на платформе и экипированного предмета.
export function gear(c: Ctx, theme: Theme, kind: "heli" | "jet", x: number, y: number, size: number) {
  const { cap: capColor, tank: tankColor, light, ink: edge, trim } = gearColors[theme];
  c.save();
  c.translate(x, y);
  c.scale(size/28, size/28);
  c.lineWidth = 1.7;
  c.lineJoin = "round";
  if (kind === "heli") {
    shape(c, "M13 13V4H15V13Z", edge, edge);
    shape(c, "M1 3Q6 0 14 4Q22 1 27 4L26 6H2Z", light, edge);
    const cap = {
      space: "M3 23A11 12 0 0 1 25 23Z",
      doodle: "M4 23Q3 10 14 10Q25 12 24 24L1 25Z",
      "new-year": "M2 23L13 7Q23 7 26 18L20 15L23 24Z",
      cyberpunk: "M3 23V16L10 10H20L25 16V23Z",
    };
    shape(c, cap[theme], capColor, edge);
    shape(c, "M2 21H25V25H2Z", light, edge);
    shape(c, "M10 15L14 12L18 15L14 18Z", light);
    if (theme === "new-year") shape(c, "M22 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0", light);
  } else {
    shape(c, "M6 7H22V19H6Z", trim, edge);
    for (const dx of [2, 16]) {
      c.save();
      c.translate(dx, 0);
      const tank = {
        space: "M0 21V8Q5 -5 10 8V21Z",
        doodle: "M1 22L0 5L8 3L10 21Z",
        "new-year": "M0 22V6Q5 0 10 6V22Z",
        cyberpunk: "M0 23V7L10 1V18Z",
      };
      shape(c, tank[theme], tankColor, edge);
      shape(c, "M1 22H9L10 26H0Z", trim, edge);
      shape(c, theme === "new-year" ? "M0 9L10 5V9L0 13ZM0 17L10 13V17L0 21Z" : "M3 8H7V17H3Z", theme === "cyberpunk" ? colors.cyberpunk.ink : light);
      c.restore();
    }
  }
  c.restore();
}

export function wing(c: Ctx, theme: Theme) {
  const { base, light, ink, trim } = colors[theme];
  const outline = {
    space: "M0 3L17 -12L34 -10L25 -3L30 0L18 6Z",
    doodle: "M0 3Q5 -12 29 -15Q36 -11 22 -5Q36 -6 20 3Q28 9 13 8Z",
    "new-year": "M0 3L32 -14L26 -4L32 -3L20 3L25 7L13 7Z",
    cyberpunk: "M0 3L18 -13L35 -15L16 0L31 -4L22 6L8 7Z",
  };
  c.lineWidth = 2;
  shape(c, outline[theme], theme === "doodle" ? "#fff" : base, theme === "cyberpunk" ? light : ink);
  shape(c, "M4 2L25 -9L13 0L21 1L12 3Z", theme === "new-year" ? light : trim);
}

export function rocket(c: Ctx, theme: Theme) {
  const { base, light, ink, trim } = colors[theme];
  c.lineWidth = 3;
  c.lineJoin = "round";
  const edge = theme === "cyberpunk" ? light : ink;
  const hull = {
    space: "M0 -95Q43 -59 34 47H-34Q-43 -59 0 -95Z",
    doodle: "M-29 51Q-49 -50 2 -94Q44 -59 32 52Z",
    "new-year": "M0 -96L38 -37L30 51H-30L-38 -37Z",
    cyberpunk: "M0 -96L37 -30V27L22 51H-22L-37 27V-30Z",
  };
  shape(c, "M-15 44H15L11 66H-11Z", trim, edge);
  for (const dir of [-1, 1]) {
    c.save();
    c.scale(dir, 1);
    shape(c, theme === "space" ? "M26 2L46 -22L53 55H26Z" : "M27 5L52 33V61L17 43Z", trim, edge);
    c.restore();
  }
  shape(c, hull[theme], theme === "doodle" ? "#fffdf2" : base, edge);
  if (theme === "new-year" || theme === "cyberpunk") {
    shape(c, "M-22 -56L0 -93L22 -56Z", trim, edge);
  }
  shape(c, "M-24 34H24L19 44H-19Z", light, edge);
  if (theme === "new-year") shape(c, "M-31 -45H31L35 -37H-35Z", light);
  if (theme === "cyberpunk") shape(c, "M-8 -50L0 -41L8 -50L0 -66Z", light);
}
