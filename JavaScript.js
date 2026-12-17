const canvas = document.getElementById("poster");
const ctx = canvas.getContext("2d");
const giftButton = document.getElementById("giftButton");
const giftDialog = document.getElementById("giftDialog");
const giftVideo = document.getElementById("giftVideo");

const GIFT_VIDEO_URL = "https://www.youtube-nocookie.com/embed/Uz1Ss1930hY?autoplay=1&playsinline=1&rel=0";

// ---------- Settings you can change ----------
const SPEED = 8;                 // how fast the code and light move
const DATE_TEXT = "DECEMBER 25, 2026";
const TITLE_TOP = 190;

// A4 at 300 DPI, so it is sharp enough to print
canvas.width = 2480;
canvas.height = 3508;

// The layout is designed on a 1623 x 2296 grid, then scaled up
const W = 1623;
const H = 2296;
const CENTER = W / 2;

// ---------- Background: red light and faint binary numbers ----------
function glowSpot(g, x, y, radius, color) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${color}, 1)`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  g.fillStyle = gradient;
  g.fillRect(0, 0, W, H);
}

// Painted once and reused in every frame
const background = document.createElement("canvas");
background.width = W;
background.height = H;

function paintBackground() {
  const g = background.getContext("2d");
  g.fillStyle = "#29050d";
  g.fillRect(0, 0, W, H);

  glowSpot(g, 0, 0, 600, "125, 10, 30");
  glowSpot(g, W, 0, 600, "105, 8, 24");
  glowSpot(g, CENTER, H + 100, 900, "115, 8, 28");
  glowSpot(g, 0, H, 650, "100, 6, 24");
  glowSpot(g, W, H, 650, "95, 6, 22");
  glowSpot(g, 0, 1450, 500, "90, 5, 20");
  glowSpot(g, W, 1450, 500, "90, 5, 20");
  glowSpot(g, CENTER, 500, 700, "55, 4, 14");

  const topGlow = g.createLinearGradient(0, 0, 0, H / 2);
  topGlow.addColorStop(0, "rgba(0, 0, 0, 0.35)");
  topGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = topGlow;
  g.fillRect(0, 0, W, H / 2);

  g.font = "26px Consolas, monospace";
  g.fillStyle = "#ffe4e8";
  for (let y = 24; y < H; y += 30) {
    for (let x = 8; x < W; x += 34) {
      // stronger near the edges, very soft in the middle
      const edge = Math.abs(x - CENTER) / CENTER;
      g.globalAlpha = Math.random() * (0.05 + 0.25 * edge * edge);
      g.fillText(Math.random() < 0.5 ? "0" : "1", x, y);
    }
  }
  g.globalAlpha = 1;
}

// ---------- Code characters ----------
const CELL_W = 18, CELL_H = 23;          // space for one character

// Draw each glowing character once, then reuse it (much faster)
const sprites = {};

function glyph(char, x, y, color, light) {
  const key = char + color;
  if (!sprites[key]) {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 96;
    const g = sprite.getContext("2d");
    g.font = "bold 56px Consolas, monospace";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = color;
    g.shadowColor = color === "#ffffff" ? "#ff6078" : color;
    g.shadowBlur = 14;
    g.fillText(char, 48, 48);
    sprites[key] = sprite;
  }
  ctx.globalAlpha = light;
  ctx.drawImage(sprites[key], x - 24, y - 24, 48, 48);
}

// ---------- The folded paper tree: the left and right sides are mirrored ----------
// "D" dark folds, "M" middle, "L" light
const SHADES = { D: "#b81732", M: "#ed5269", L: "#fff2f4" };

// Each layer: [top, bottom, half of its width]. The lowest layer is painted first
const LAYERS = [
  [1320, 1735, 385],
  [1165, 1545, 320],
  [1020, 1350, 245],
  [870, 1170, 170],
];

const SHAPES = [];
LAYERS.forEach(([top, bottom, w]) => {
  const h = bottom - top;
  SHAPES.push(["D", [
    [0, top], [w * 0.55, bottom - h * 0.25], [w, bottom], [w * 0.55, bottom - 22],
    [w * 0.36, bottom + 14], [0, bottom - 30],
    [-w * 0.36, bottom + 14], [-w * 0.55, bottom - 22], [-w, bottom], [-w * 0.55, bottom - h * 0.25],
  ]]);
  [-1, 1].forEach((side) => {
    SHAPES.push(["L", [[side * w, bottom], [side * w * 0.4, bottom - h * 0.48], [side * w * 0.56, bottom - 24]]]);
    SHAPES.push(["M", [[side * w * 0.36, bottom + 14], [side * w * 0.12, bottom - h * 0.46], [side * w * 0.14, bottom - 24]]]);
  });
});

// Work out once which character places are inside the tree, and their shade
const paths = SHAPES.map(([shade, points]) => {
  const path = new Path2D();
  points.forEach(([x, y]) => path.lineTo(CENTER + x, y));
  path.closePath();
  return { shade, path };
});

const cells = [];
for (let row = 0; row < 43; row++) {
  for (let col = -36; col <= 36; col++) {
    const x = CENTER + col * CELL_W;
    const y = 872 + row * CELL_H;
    let shade = null;
    paths.forEach((p) => {
      if (ctx.isPointInPath(p.path, x, y)) shade = p.shade;  // top shape wins
    });
    if (shade) cells.push({ col, row, x, y, shade });
  }
}

// ---------- Round ornaments, made of pixels ----------
const ORNAMENTS = [
  [CENTER + 80, 1180, 28, "#e8453c", "#ffffff"],   // x, y, size, colours
  [CENTER - 150, 1350, 34, "#e8453c", "#ffe9e0"],
  [CENTER + 175, 1500, 30, "#ffffff", "#ffd9df"],
  [CENTER - 90, 1615, 30, "#ffffff", "#ffd9df"],
];

function drawOrnaments(t) {
  ORNAMENTS.forEach(([cx, cy, radius, color, stripe], n) => {
    const r = radius * 1.4, size = 8;
    for (let dy = -r; dy <= r; dy += size) {
      for (let dx = -r; dx <= r; dx += size) {
        if (dx * dx + dy * dy > r * r) continue;
        const striped = Math.floor((dx + dy + t * 30 + 400) / 18) % 2 === 0;
        square(cx + dx, cy + dy, size, striped ? stripe : color);
      }
    }
    square(cx - 6, cy - r - 9, 12, "#fff0f2");            // hanger
    if (Math.sin(t * 3 + n * 2) > 0.6) {
      square(cx - r / 2, cy - r / 2, size, "#ffffff");    // sparkle
    }
  });
}

// ---------- The star: switches from red to white ----------
function starPath(cx, cy, outer, inner) {
  const path = new Path2D();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    path.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
  }
  path.closePath();
  return path;
}

const STAR_X = CENTER;
const STAR_Y = 822;
const STAR = starPath(STAR_X, STAR_Y, 78, 34);

// Work out once which small squares are inside the star
const starPixels = [];
for (let y = STAR_Y - 90; y <= STAR_Y + 81; y += 9) {
  for (let x = STAR_X - 90; x <= STAR_X + 90; x += 9) {
    // the canvas may be scaled, so test with no scaling applied
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (ctx.isPointInPath(STAR, x, y)) starPixels.push([x, y]);
  }
}

function drawStar(t) {
  // goes smoothly from 0 (off) to 1 (on), about once every 1.4 seconds
  const power = Math.min(1, Math.max(0, 0.5 + 1.6 * Math.sin(t * 4.5)));

  const halo = ctx.createRadialGradient(STAR_X, STAR_Y, 20, STAR_X, STAR_Y, 230);
  halo.addColorStop(0, `rgba(255, 220, 226, ${0.75 * power})`);
  halo.addColorStop(1, "rgba(255, 190, 205, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(STAR_X - 230, STAR_Y - 230, 460, 460);

  // dark gold when off, bright yellow when on
  const mix = (off, on) => Math.round(off + (on - off) * power);
  const color = `rgb(${mix(128, 255)}, ${mix(8, 250)}, ${mix(28, 252)})`;
  const paleColor = `rgb(${mix(175, 255)}, ${mix(35, 245)}, ${mix(52, 248)})`;
  starPixels.forEach(([x, y]) => {
    // every other fold is paler, so the star looks folded from paper
    const angle = Math.atan2(y - STAR_Y, x - STAR_X) + Math.PI / 2 + Math.PI * 2;
    const pale = Math.floor(angle / (Math.PI / 5)) % 2 === 0;
    square(x - 4, y - 4, 9, pale ? paleColor : color);
  });

  if (power > 0.6) {
    [[0, -8], [-8, 0], [0, 0], [8, 0], [0, 8]].forEach(([dx, dy]) => {
      square(STAR_X + dx - 4, STAR_Y + dy - 4, 9, "#ffffff");
    });
  }
}

// ---------- Pixel font: every letter is 5 squares wide and 7 high ----------
const FONT = {
  A: ".###.|#...#|#...#|#####|#...#|#...#|#...#",
  B: "####.|#...#|#...#|####.|#...#|#...#|####.",
  C: ".####|#....|#....|#....|#....|#....|.####",
  D: "####.|#...#|#...#|#...#|#...#|#...#|####.",
  E: "#####|#....|#....|####.|#....|#....|#####",
  H: "#...#|#...#|#...#|#####|#...#|#...#|#...#",
  I: "#####|..#..|..#..|..#..|..#..|..#..|#####",
  L: "#....|#....|#....|#....|#....|#....|#####",
  M: "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
  N: "#...#|##..#|##..#|#.#.#|#..##|#..##|#...#",
  O: ".###.|#...#|#...#|#...#|#...#|#...#|.###.",
  R: "####.|#...#|#...#|####.|#.#..|#..#.|#...#",
  S: ".####|#....|#....|.###.|....#|....#|####.",
  T: "#####|..#..|..#..|..#..|..#..|..#..|..#..",
  U: "#...#|#...#|#...#|#...#|#...#|#...#|.###.",
  V: "#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",
  Y: "#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
  0: ".###.|#...#|#..##|#.#.#|##..#|#...#|.###.",
  1: "..#..|.##..|..#..|..#..|..#..|..#..|.###.",
  2: ".###.|#...#|....#|...#.|..#..|.#...|#####",
  5: "#####|#....|####.|....#|....#|#...#|.###.",
  6: ".###.|#....|#....|####.|#...#|#...#|.###.",
  ",": ".....|.....|.....|.....|.....|..#..|.#...",
  "<": "...#.|..#..|.#...|#....|.#...|..#..|...#.",
  ">": ".#...|..#..|...#.|....#|...#.|..#..|.#...",
  "/": "....#|....#|...#.|..#..|.#...|#....|#....",
  " ": ".....|.....|.....|.....|.....|.....|.....",
  F: "#####|#....|#....|####.|#....|#....|#....",
  G: ".####|#....|#....|#.###|#...#|#...#|.###.",
  J: "..###|...#.|...#.|...#.|...#.|#..#.|.##..",
  K: "#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#",
  P: "####.|#...#|#...#|####.|#....|#....|#....",
  W: "#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#",
  "!": "..#..|..#..|..#..|..#..|..#..|.....|..#..",
  ".": ".....|.....|.....|.....|.....|.....|..#..",
  "-": ".....|.....|.....|####.|.....|.....|.....",
};

// Call "paint" for every filled square of a centred line of text
function pixelText(text, top, size, paint) {
  const columns = text.length * 6 - 1;
  const left = STAR_X - (columns * size) / 2;

  [...text].forEach((letter, i) => {
    FONT[letter].split("|").forEach((line, row) => {
      [...line].forEach((mark, col) => {
        if (mark !== "#") return;
        const column = i * 6 + col;
        paint(left + column * size, top + row * size, column, row, i);
      });
    });
  });
}

function square(x, y, size, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size - 1, size - 1);   // the 1px gap shows the pixels
}

// ---------- Pixel title: a typewriter serif, like old greeting cards ----------
const SERIF = {
  M: ["###.....###", ".##.....##.", ".###...###.", ".####.####.", ".##.###.##.",
      ".##..#..##.", ".##.....##.", ".##.....##.", "####...####"],
  C: ["..#####.", ".##..###", "##....##", "##......", "##......",
      "##......", "##....##", ".##..##.", "..####.."],
  e: ["", "", "", ".####.", "##..##", "######", "##....", "##..##", ".####."],
  r: ["", "", "", "###.##.", ".###.##", ".##....", ".##....", ".##....", "####..."],
  y: ["", "", "", "###..###", ".##..##.", ".##..##.", "..####..", "..####..",
      "...##...", "...##...", "..##....", "####...."],
  h: ["###.....", ".##.....", ".##.....", ".##.##..", ".###.##.",
      ".##..##.", ".##..##.", ".##..##.", "####.###"],
  i: [".##.", ".##.", "....", "###.", ".##.", ".##.", ".##.", ".##.", "####"],
  s: ["", "", "", ".#####", "##..##", "###...", "..###.", "##..##", "#####."],
  t: ["", ".##...", ".##...", "######", ".##...", ".##...", ".##...", ".##.##", "..###."],
  m: ["", "", "", "###.##.##..", ".###.##.##.", ".##..##..##", ".##..##..##",
      ".##..##..##", "####.##.###"],
  a: ["", "", "", ".####...", "....##..", ".#####..", "##..##..", "##..##..", ".###.##."],
};

// The width of the filled part of a letter, without empty space on the right
function inkWidth(letter) {
  return Math.max(...SERIF[letter].map((line) => line.lastIndexOf("#") + 1));
}

function serifText(word, center, top, size, t) {
  const widths = [...word].map((l) => Math.max(...SERIF[l].map((line) => line.length)));
  const columns = widths.reduce((sum, w) => sum + w + 1, -1)
    - (widths[widths.length - 1] - inkWidth(word[word.length - 1]));
  const sweep = (t * 30) % 140;              // moving shine

  // first the dark red shadow, then the white face
  [true, false].forEach((shadow) => {
    let column = 0;
    [...word].forEach((letter, i) => {
      SERIF[letter].forEach((line, row) => {
        [...line].forEach((mark, col) => {
          if (mark !== "#") return;
          const x = center - (columns * size) / 2 + (column + col) * size;
          const y = top + row * size;
          if (shadow) {
            ctx.fillStyle = "#5b0918";
            ctx.fillRect(x + 7, y + 7, size, size);
          } else {
            const shine = Math.abs(column + col + row - sweep) < 10;
            square(x, y, size, shine || row < 5 ? "#ffffff" : "#ffdce1");
          }
        });
      });
      column += widths[i] + 1;
    });
  });
}

function drawTitle(t) {
  serifText("Merry", CENTER, TITLE_TOP, 11, t);
  serifText("Christmas",     CENTER, 340, 12, t);

  // date inside a pixel frame, with lines of squares on each side
  ctx.fillStyle = "rgba(160, 12, 38, 0.32)";
  ctx.fillRect(CENTER - 290, 520, 580, 68);
  ctx.fillStyle = "#ff8798";
  [[-290, 514, 580, 6], [-290, 588, 580, 6], [-296, 520, 6, 68], [290, 520, 6, 68]]
    .forEach(([x, y, w, h]) => ctx.fillRect(CENTER + x, y, w, h));
  pixelText(DATE_TEXT, 537, 5, (x, y) => square(x, y, 5, "#ffffff"));

  for (let i = 0; i < 8; i++) {
    ctx.globalAlpha = 0.25 + 0.75 * Math.max(0, Math.sin(t * 4 - i * 0.7));
    square(CENTER - 334 - i * 28, 548, 12, "#ffffff");
    square(CENTER + 324 + i * 28, 548, 12, "#ffffff");
  }
  ctx.globalAlpha = 1;
}

// ---------- Wishes at the bottom ----------
const WISHES = [
  "WISHING YOU A YEAR FILLED WITH",
  "JOY, LAUGHTER, AND POSSIBILITIES!",
  "CHEERS TO WONDERFUL MEMORIES!",
  "FROM TECHSTORE CREATIVE SOLUTIONS",
];

function drawWishes(t) {
  // calm dark panel, so nothing moves behind the words
  const size = 3.8;
  const padding = 252;
  const textWidth = Math.max(...WISHES.map(
    (line) => (line.length * 6 - 1) * size
  ));
  const width = textWidth + padding;
  const x = CENTER - width / 2;
  const y = 2030;
  const height = 222;
  const radius = 32;

  ctx.fillStyle = "rgba(65, 5, 18, 0.84)";
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();

  ctx.save();

  WISHES.forEach((line, i) => {
    const blink = Math.pow(Math.max(0, Math.sin(t * 3 + i * 1.15)), 4);
    ctx.globalAlpha = 0.82 + blink * 0.18;
    ctx.shadowBlur = 6 + blink * 16;

    // solid squares (no gaps) are much easier to read
    pixelText(line, 2052 + i * 50, size, (x, y) => {
      ctx.fillStyle = i === WISHES.length - 1 ? "#ffdce1" : "#ffffff";
      ctx.shadowColor = "#ff9daa";
      ctx.fillRect(x, y, size, size);
    });
  });
  ctx.restore();
}

function drawTree(t) {
  const step = Math.floor(t * SPEED);

  // soft paper shading behind the numbers, so every fold can be seen
  const PAPER = { D: "#580916", M: "#95142a", L: "#d34b60" };
  ctx.globalAlpha = 0.85;
  paths.forEach(({ shade, path }) => {
    ctx.fillStyle = PAPER[shade];
    ctx.fill(path);
  });
  ctx.globalAlpha = 1;

  cells.forEach(({ col, row, x, y, shade }, i) => {
    // binary numbers that keep running through the tree
    const char = Math.abs(Math.sin((col + step) * 127.1 + row * 311.7) * 43758.5453) % 1 > 0.5 ? "1" : "0";

    // a band of light that climbs the tree, plus random twinkling
    const wave = Math.max(0, Math.sin(y * 0.011 + t * SPEED));
    const twinkle = Math.sin(t * 4 + i * 78.2);
    const base = shade === "D" ? 0.75 : 0.88;
    const light = Math.min(1, base + 0.12 * wave + (twinkle > 0.9 ? 0.25 : 0));

    glyph(char, x, y, SHADES[shade], light);
  });
  ctx.globalAlpha = 1;
}

// ---------- Gifts ----------
// x = left edge, columns and rows = size counted in characters
function drawGift(x, columns, rows, boxColor, ribbonColor, t) {
  const floor = 1955;
  const top = floor - (rows - 1) * CELL_H;
  const middle = Math.floor(columns / 2);
  const step = Math.floor(t * SPEED * 2);

  // soft shade behind the box, with no outline
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = "#36040c";
  ctx.fillRect(x - 12, top - 14, (columns - 1) * CELL_W + 24, (rows - 1) * CELL_H + 28);

  // bow: two loops above the lid
  [[-2, -2, "<"], [-1, -2, "/"], [1, -2, "\\"], [2, -2, ">"],
   [-1, -1, "{"], [0, -1, "@"], [1, -1, "}"]].forEach(([c, r, char]) => {
    glyph(char, x + (middle + c) * CELL_W, top + r * CELL_H, ribbonColor, 1);
  });

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const ribbon = c === middle || r === 2;
      // binary numbers that scroll upward through the box
      const bit = Math.abs(Math.sin((r + step) * 12.99 + c * 78.23) * 43758.5453) % 1 > 0.5 ? "1" : "0";
      const light = 0.75 + 0.25 * Math.max(0, Math.sin((c + r) * 0.6 - t * SPEED));
      glyph(ribbon ? "#" : bit, x + c * CELL_W, top + r * CELL_H,
            ribbon ? ribbonColor : boxColor, light);
    }
  }
  ctx.globalAlpha = 1;
}

function drawTrunk(t) {
  const step = Math.floor(t * SPEED);
  for (let r = 0; r < 8; r++) {
    for (let c = -2; c <= 2; c++) {
      const char = Math.abs(Math.sin((c + step) * 127.1 + r * 311.7) * 43758.5453) % 1 > 0.5 ? "1" : "0";
      glyph(char, CENTER + c * CELL_W, 1772 + r * CELL_H, "#fff0f2", 1);
    }
  }
  ctx.globalAlpha = 1;
}

function drawGifts(t) {
  // drawGift(left edge, width, height, box colour, ribbon colour)
  drawGift(410, 9, 6, "#e82e49", "#ffffff", t);
  drawGift(638, 7, 4, "#ffffff", "#c81735", t);
  drawGift(878, 7, 5, "#d9233f", "#ffffff", t);
  drawGift(1070, 9, 6, "#ffffff", "#c81735", t);
}

// ---------- Moving background: binary rain and pixel snow ----------
const rain = Array.from({ length: 34 }, (_, i) => ({
  x: i * 48 + 16,
  start: Math.random() * H,
  speed: 60 + Math.random() * 130,
}));

const snow = Array.from({ length: 110 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  size: 4 + Math.floor(Math.random() * 3) * 3,
  speed: 20 + Math.random() * 50,
}));

const fallingSnow = Array.from({ length: 72 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  radius: 1.5 + Math.random() * 3,
  speed: 45 + Math.random() * 85,
  drift: 10 + Math.random() * 24,
  phase: Math.random() * Math.PI * 2,
}));

function drawBackgroundMotion(t) {
  ctx.font = "28px Consolas, monospace";
  ctx.textAlign = "center";

  rain.forEach((drop, i) => {
    const head = (drop.start + t * drop.speed) % (H + 500);
    // fainter in the middle, so the title and tree stay easy to read
    const strength = 0.2 + 0.6 * Math.abs(drop.x - CENTER) / CENTER;

    for (let k = 0; k < 12; k++) {
      ctx.globalAlpha = strength * (1 - k / 12);
      ctx.fillStyle = k === 0 ? "#ffffff" : "#d7475d";
      const bit = Math.floor(t * 3 + i * 5 + k * 7) % 3 === 0 ? "1" : "0";
      ctx.fillText(bit, drop.x, head - k * 32);
    }
  });

  ctx.fillStyle = "#ffffff";
  snow.forEach((flake, i) => {
    const y = (flake.y + t * flake.speed) % H;
    const x = flake.x + Math.sin(t + i) * 18;
    ctx.globalAlpha = 0.25 + 0.3 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillRect(x, y, flake.size, flake.size);
  });
  ctx.globalAlpha = 1;
}

function drawSnowGround() {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H - 118);
  ctx.bezierCurveTo(W * 0.13, H - 160, W * 0.22, H - 70, W * 0.39, H - 105);
  ctx.bezierCurveTo(W * 0.58, H - 148, W * 0.74, H - 56, W * 0.86, H - 102);
  ctx.bezierCurveTo(W * 0.93, H - 130, W * 0.97, H - 116, W, H - 138);
  ctx.lineTo(W, H);
  ctx.closePath();

  const snowGradient = ctx.createLinearGradient(0, H - 170, 0, H);
  snowGradient.addColorStop(0, "#ffffff");
  snowGradient.addColorStop(0.45, "#fff8f9");
  snowGradient.addColorStop(1, "#e7e5e9");
  ctx.fillStyle = snowGradient;
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
  [[84, H - 48, 5], [236, H - 76, 4], [1380, H - 52, 5], [1510, H - 84, 4]]
    .forEach(([x, y, radius]) => {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    });
  ctx.restore();
}

function drawFallingSnow(t) {
  ctx.save();
  fallingSnow.forEach((flake) => {
    const y = (flake.y + t * flake.speed) % (H + 24) - 12;
    const x = flake.x + Math.sin(t * 0.9 + flake.phase) * flake.drift;
    const opacity = 0.4 + (Math.sin(t * 1.7 + flake.phase) + 1) * 0.25;
    ctx.globalAlpha = opacity;
    ctx.beginPath();
    ctx.arc(x, y, flake.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
  });
  ctx.restore();
}

// ---------- Glow around the edges ----------
// Turn a distance along the border into an [x, y] point
function pointOnEdge(distance) {
  const d = distance % (2 * (W + H));
  if (d < W) return [d, 0];
  if (d < W + H) return [W, d - W];
  if (d < 2 * W + H) return [W - (d - W - H), H];
  return [0, H - (d - 2 * W - H)];
}

function drawEdgeGlow(t) {
  const around = 2 * (W + H);
  const colors = ["255, 46, 70", "200, 15, 42", "255, 225, 230", "145, 8, 28"];
  const radius = 420 + 70 * Math.sin(t * 2);

  ctx.globalCompositeOperation = "lighter";

  // four soft lights travelling around the page
  colors.forEach((color, i) => {
    let [x, y] = pointOnEdge(t * 380 + (i * around) / 4);
    // move the centre of the light outside the page
    x += x === 0 ? -150 : x === W ? 150 : 0;
    y += y === 0 ? -150 : y === H ? 150 : 0;
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, `rgba(${color}, 0.34)`);
    gradient.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  });

  // a border of small squares with two bright tails running along it
  for (let d = 0; d < around; d += 24) {
    const tail = ((t * 700 - d) % (around / 2) + around / 2) % (around / 2);
    const [x, y] = pointOnEdge(d);
    ctx.globalAlpha = 0.1 + 0.55 * Math.max(0, 1 - tail / 600);
    ctx.fillStyle = "#fff1f3";
    ctx.fillRect(x - 8, y - 8, 16, 16);   // half of each square is off the page
  }

  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// ---------- Santa flies across every 5 seconds ----------
const SLEIGH = [
  "......RR............",
  ".....RRRR...........",
  "....WRRRR...........",
  "...WWWWWWW..........",
  ".....SSSS...........",
  ".GG..SKSS...........",
  "GGGG.WWWWW..........",
  "GGGGRRWWWRR.........",
  "GGGGRRRWRRRSS....YY.",
  ".RRRRRRRRRRRRR...RY.",
  ".RRRRRRRRRRRRRRRRRR.",
  "..RRRRRRRRRRRRRRRR..",
  "....Y.......Y.......",
  ".YYYYYYYYYYYYYYYYYY.",
];
const DEER = [
  "........Y...Y.",
  "........Y.Y.Y.",
  ".........YYY..",
  "..........BB..",
  ".........BBKB.",
  ".W.......BBBBR",
  "..BBBBBBBBBB..",
  "..BBBBBBBBBB..",
  "...BBBBBBBB...",
];
const LEGS = [
  ["..BB.B..B.BB..", ".B...B..B...B."],
  ["...BB....BB...", "...BB....BB..."],
];
const PAINT = {
  R: "#d51f3c", W: "#ffffff", S: "#fff0f2", K: "#590916",
  G: "#fff8f9", Y: "#ffdce1", B: "#f0d7da",
};

function sprite(lines, left, top, size) {
  lines.forEach((line, row) => {
    [...line].forEach((mark, col) => {
      if (mark === ".") return;
      ctx.fillStyle = PAINT[mark];
      ctx.fillRect(left + col * size, top + row * size, size, size);
    });
  });
}

function drawSanta(t) {
  const every = 5;          // seconds between flights
  const flight = 3.6;       // seconds to cross the page
  const time = t % every;
  if (time > flight) return;

  const size = 13.5;
  const width = 54 * size;
  const x = -width + (time / flight) * (W + width * 2);
  const y = 1050 + Math.sin(time * 4) * 22;
  const legs = LEGS[Math.floor(t * 8) % 2];

  // white reins and a sparkle trail
  ctx.fillStyle = "#fff0f2";
  for (let i = 18; i < 46; i += 2) ctx.fillRect(x + i * size, y + 8 * size, size, size);
  for (let i = 1; i < 14; i++) {
    ctx.globalAlpha = 1 - i / 14;
    ctx.fillRect(x - i * 24, y + 60 + Math.sin(t * 9 + i) * 18, size, size);
  }
  ctx.globalAlpha = 1;

  sprite(SLEIGH, x, y, size);
  sprite(DEER.concat(legs), x + 22 * size, y + size, size);
  sprite(DEER.concat(legs), x + 38 * size, y - size, size);
}

function draw(now) {
  const t = now / 1000;

  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  ctx.drawImage(background, 0, 0);
  drawBackgroundMotion(t);
  drawTitle(t);
  drawTree(t);
  drawStar(t);
  drawOrnaments(t);
  drawTrunk(t);
  drawGifts(t);
  drawSnowGround();
  drawWishes(t);
  drawSanta(t);
  drawEdgeGlow(t);
  drawFallingSnow(t);

  requestAnimationFrame(draw);
}

paintBackground();

window.setTimeout(() => {
  document.body.classList.add("gift-prompt-active");
  giftButton.hidden = false;
}, 3000);

giftButton.addEventListener("click", () => {
  giftVideo.src = GIFT_VIDEO_URL;
  giftDialog.showModal();
});

giftDialog.addEventListener("close", () => {
  giftVideo.src = "about:blank";
  giftButton.focus();
});

giftDialog.addEventListener("click", (event) => {
  if (event.target === giftDialog) {
    giftDialog.close();
  }
});

// Press S to save the poster as a PNG picture
window.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "s" && !event.ctrlKey && !event.metaKey) {
    const link = document.createElement("a");
    link.download = "christmas-poster.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }
});

requestAnimationFrame(draw);
