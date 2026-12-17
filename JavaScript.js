const canvas = document.getElementById("poster");
const ctx = canvas.getContext("2d");
const logo = document.getElementById("logo");

// ---------- Settings you can change ----------
const THEME_BLUE = "#ffffff";
const SPEED = 8;                 // how fast the code and light move
const DATE_TEXT = "DECEMBER 25, 2026";

// A4 at 300 DPI, so it is sharp enough to print
canvas.width = 2480;
canvas.height = 3508;

// The layout is designed on a 1623 x 2296 grid, then scaled up
const W = 1623;
const H = 2296;
const CENTER = W / 2;

// ---------- Background: blue light and faint binary numbers ----------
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
  g.fillStyle = "#021b38";
  g.fillRect(0, 0, W, H);

  glowSpot(g, 0, 0, 600, "0, 90, 140");
  glowSpot(g, W, 0, 600, "0, 80, 130");
  glowSpot(g, CENTER, H + 100, 900, "0, 72, 135");
  glowSpot(g, 0, H, 650, "0, 72, 130");
  glowSpot(g, W, H, 650, "0, 68, 122");
  glowSpot(g, 0, 1450, 500, "0, 65, 110");
  glowSpot(g, W, 1450, 500, "0, 65, 110");
  glowSpot(g, CENTER, 500, 700, "1, 18, 42");

  const topGlow = g.createLinearGradient(0, 0, 0, H / 2);
  topGlow.addColorStop(0, "rgba(0, 0, 0, 0.35)");
  topGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = topGlow;
  g.fillRect(0, 0, W, H / 2);

  g.font = "26px Consolas, monospace";
  g.fillStyle = "#7ec5ff";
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
    g.shadowColor = color === "#ffffff" ? "#2f9dff" : color;
    g.shadowBlur = 14;
    g.fillText(char, 48, 48);
    sprites[key] = sprite;
  }
  ctx.globalAlpha = light;
  ctx.drawImage(sprites[key], x - 24, y - 24, 48, 48);
}

// ---------- The folded paper tree: the left and right sides are mirrored ----------
// "D" dark folds, "M" middle, "L" light
const SHADES = { D: "#35c7d8", M: "#7fe8f0", L: "#c8ffff" };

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
  [CENTER + 175, 1500, 30, "#f2b53c", "#ffffff"],
  [CENTER - 90, 1615, 30, "#f2b53c", "#ffffff"],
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
    square(cx - 6, cy - r - 9, 12, "#f2b53c");            // hanger
    if (Math.sin(t * 3 + n * 2) > 0.6) {
      square(cx - r / 2, cy - r / 2, size, "#ffffff");    // sparkle
    }
  });
}

// ---------- The yellow star: switches on and off ----------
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
  halo.addColorStop(0, `rgba(255, 215, 40, ${0.75 * power})`);
  halo.addColorStop(1, "rgba(255, 190, 0, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(STAR_X - 230, STAR_Y - 230, 460, 460);

  // dark gold when off, bright yellow when on
  const mix = (off, on) => Math.round(off + (on - off) * power);
  const color = `rgb(${mix(130, 255)}, ${mix(100, 226)}, ${mix(10, 40)})`;
  const paleColor = `rgb(${mix(150, 255)}, ${mix(135, 246)}, ${mix(80, 200)})`;
  starPixels.forEach(([x, y]) => {
    // every other fold is paler, so the star looks folded from paper
    const angle = Math.atan2(y - STAR_Y, x - STAR_X) + Math.PI / 2 + Math.PI * 2;
    const pale = Math.floor(angle / (Math.PI / 5)) % 2 === 0;
    square(x - 4, y - 4, 9, pale ? paleColor : color);
  });

  if (power > 0.6) {
    [[0, -8], [-8, 0], [0, 0], [8, 0], [0, 8]].forEach(([dx, dy]) => {
      square(STAR_X + dx - 4, STAR_Y + dy - 4, 9, "#fffbe0");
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

// ---------- Pixel logo ----------
let logoSprite;
let logoHighlights = [];
const LOGO_COLUMNS = 242;
const LOGO_ROWS = 68;
const LOGO_CELL_SIZE = 2.6;
const LOGO_TITLE_TOP = 305;

// Read the logo picture on a small grid and remember which squares are filled
function pixelateLogo() {
  const columns = LOGO_COLUMNS, rows = LOGO_ROWS;
  const small = document.createElement("canvas");
  small.width = columns;
  small.height = rows;
  const g = small.getContext("2d");
  g.drawImage(logo, 0, 0, columns, rows);
  const data = g.getImageData(0, 0, columns, rows).data;

  const background = new Uint8Array(columns * rows);
  const queue = [];
  const isBackgroundWhite = (index) => {
    const offset = index * 4;
    return data[offset + 3] > 110 &&
      data[offset] > 225 && data[offset + 1] > 225 && data[offset + 2] > 225;
  };

  for (let col = 0; col < columns; col++) {
    [col, (rows - 1) * columns + col].forEach((index) => {
      if (isBackgroundWhite(index) && !background[index]) {
        background[index] = 1;
        queue.push(index);
      }
    });
  }
  for (let row = 0; row < rows; row++) {
    [row * columns, row * columns + columns - 1].forEach((index) => {
      if (isBackgroundWhite(index) && !background[index]) {
        background[index] = 1;
        queue.push(index);
      }
    });
  }

  for (let head = 0; head < queue.length; head++) {
    const index = queue[head];
    const col = index % columns;
    const neighbors = [];
    if (col > 0) neighbors.push(index - 1);
    if (col < columns - 1) neighbors.push(index + 1);
    if (index >= columns) neighbors.push(index - columns);
    if (index < (rows - 1) * columns) neighbors.push(index + columns);

    neighbors.forEach((neighbor) => {
      if (!background[neighbor] && isBackgroundWhite(neighbor)) {
        background[neighbor] = 1;
        queue.push(neighbor);
      }
    });
  }

  const logoPixels = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const index = row * columns + col;
      const offset = index * 4;
      if (data[offset + 3] > 110 && !background[index] && !(col > 64 && row > 38)) {
        const color = `rgb(${data[offset]}, ${data[offset + 1]}, ${data[offset + 2]})`;
        logoPixels.push([col, row, color]);
      }
    }
  }

  const size = LOGO_CELL_SIZE;
  const pixelSize = size - 0.;
  logoSprite = document.createElement("canvas");
  logoSprite.width = Math.ceil(columns * size);
  logoSprite.height = Math.ceil(rows * size);
  const spriteCtx = logoSprite.getContext("2d");
  logoHighlights = [];

  logoPixels.forEach(([col, row, color]) => {
    const x = col * size;
    const y = row * size;
    spriteCtx.fillStyle = color;
    spriteCtx.fillRect(x, y, pixelSize, pixelSize);
    logoHighlights.push([x, y, pixelSize, col + row]);
  });

  const detail = document.createElement("canvas");
  detail.width = columns * 2;
  detail.height = rows * 2;
  const detailCtx = detail.getContext("2d");
  detailCtx.drawImage(logo, 0, 0, detail.width, detail.height);
  const detailData = detailCtx.getImageData(0, 0, detail.width, detail.height).data;
  const detailCellSize = size / 2;
  const detailPixelSize = detailCellSize - 0.15;

  for (let row = 0; row < detail.height; row++) {
    for (let col = 0; col < detail.width; col++) {
      if (col / 2 <= 64 || row / 2 <= 38) continue;

      const offset = (row * detail.width + col) * 4;
      if (detailData[offset + 3] <= 110 ||
          (detailData[offset] >= 250 && detailData[offset + 1] >= 250 && detailData[offset + 2] >= 250)) {
        continue;
      }

      const x = col * detailCellSize;
      const y = row * detailCellSize;
      spriteCtx.fillStyle = "#ffffff";
      spriteCtx.fillRect(x, y, detailPixelSize, detailPixelSize);
      logoHighlights.push([x, y, detailPixelSize, col / 2 + row / 2]);
    }
  }
}

logo.src = "techstore-logo.png";
logo.decode().then(pixelateLogo);

function drawLogo(t) {
  if (!logoSprite) return;
  const left = CENTER - (logoSprite.width / 2);
  const top = (LOGO_TITLE_TOP - logoSprite.height) / 2;

  ctx.drawImage(logoSprite, left, top);

  const sweep = ((t % 2) / 2) * (LOGO_COLUMNS + LOGO_ROWS - 2);
  logoHighlights.forEach(([x, y, size, position]) => {
    if (Math.abs(position - sweep) < 10) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(left + x, top + y, size, size);
    }
  });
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

  // first the dark shadow, then the gold face
  [true, false].forEach((shadow) => {
    let column = 0;
    [...word].forEach((letter, i) => {
      SERIF[letter].forEach((line, row) => {
        [...line].forEach((mark, col) => {
          if (mark !== "#") return;
          const x = center - (columns * size) / 2 + (column + col) * size;
          const y = top + row * size;
          if (shadow) {
            ctx.fillStyle = "#6b3d0c";
            ctx.fillRect(x + 7, y + 7, size, size);
          } else {
            const shine = Math.abs(column + col + row - sweep) < 10;
            square(x, y, size, shine ? "#daf5ff" : row < 5 ? "#ffd98a" : "#f2bd5c");
          }
        });
      });
      column += widths[i] + 1;
    });
  });
}

function drawTitle(t) {
  serifText("Merry", CENTER, LOGO_TITLE_TOP, 11, t);
  serifText("Christmas",     CENTER, 458, 12, t);

  // date inside a pixel frame, with lines of squares on each side
  ctx.fillStyle = "rgba(10, 124, 255, 0.22)";
  ctx.fillRect(CENTER - 290, 638, 580, 68);
  ctx.fillStyle = "#5cc7f2";
  [[-290, 632, 580, 6], [-290, 706, 580, 6], [-296, 638, 6, 68], [290, 638, 6, 68]]
    .forEach(([x, y, w, h]) => ctx.fillRect(CENTER + x, y, w, h));
  pixelText(DATE_TEXT, 655, 5, (x, y) => square(x, y, 5, "#ffffff"));

  for (let i = 0; i < 8; i++) {
    ctx.globalAlpha = 0.25 + 0.75 * Math.max(0, Math.sin(t * 4 - i * 0.7));
    square(CENTER - 334 - i * 28, 666, 12, "#f2bd5c");
    square(CENTER + 324 + i * 28, 666, 12, "#f2bd5c");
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

  ctx.fillStyle = "rgba(14, 34, 70, 0.72)";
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
      ctx.fillStyle = i === WISHES.length - 1 ? "#64eaff" : "#ffffff";
      ctx.shadowColor = i === WISHES.length - 1 ? "#00d9ff" : "#bfefff";
      ctx.fillRect(x, y, size, size);
    });
  });
  ctx.restore();
}

function drawTree(t) {
  const step = Math.floor(t * SPEED);

  // soft paper shading behind the numbers, so every fold can be seen
  const PAPER = { D: "#0b243b", M: "#244a69", L: "#4f8a94" };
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
  ctx.fillStyle = "#001330";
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
      glyph(char, CENTER + c * CELL_W, 1772 + r * CELL_H, "#d9984f", 1);
    }
  }
  ctx.globalAlpha = 1;
}

function drawGifts(t) {
  // drawGift(left edge, width, height, box colour, ribbon colour)
  drawGift(410, 9, 6, "#9fe0ff", "#ffd83d", t);
  drawGift(638, 7, 4, "#ffffff", "#36e6ff", t);
  drawGift(878, 7, 5, "#36e6ff", "#ffffff", t);
  drawGift(1070, 9, 6, "#ffffff", "#ffd83d", t);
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

function drawBackgroundMotion(t) {
  ctx.font = "28px Consolas, monospace";
  ctx.textAlign = "center";

  rain.forEach((drop, i) => {
    const head = (drop.start + t * drop.speed) % (H + 500);
    // fainter in the middle, so the title and tree stay easy to read
    const strength = 0.2 + 0.6 * Math.abs(drop.x - CENTER) / CENTER;

    for (let k = 0; k < 12; k++) {
      ctx.globalAlpha = strength * (1 - k / 12);
      ctx.fillStyle = k === 0 ? "#bff4ff" : "#1fa2ff";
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
  const colors = ["0, 229, 255", "10, 124, 255", "110, 80, 255", "0, 190, 255"];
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
    ctx.fillStyle = "#4fdcff";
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
  R: "#ff4438", W: "#ffffff", S: "#ffc9a0", K: "#1b1b2a",
  G: "#35b865", Y: "#ffd23f", B: "#c98a4b",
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

  // gold reins and a sparkle trail
  ctx.fillStyle = "#ffd23f";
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
  drawLogo(t);
  drawTitle(t);
  drawTree(t);
  drawStar(t);
  drawOrnaments(t);
  drawTrunk(t);
  drawGifts(t);
  drawWishes(t);
  drawSanta(t);
  drawEdgeGlow(t);

  requestAnimationFrame(draw);
}

paintBackground();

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
