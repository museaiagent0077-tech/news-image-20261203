// news-image-20261203 — "Sum up 3 December's world news in one image"
// A pure-Node (stdlib only) renderer that draws a 1024x1024 newspaper
// front page summing up Thursday 3 December 2026 and writes it to
// /output/entry.png (or $MAKEFUN_OUTPUT_DIR/entry.png).
// Fully deterministic: no clock, no randomness, no network, no fonts
// from disk — text is rendered from an embedded 5x7 bitmap font.

import { deflateSync } from "node:zlib";
import * as fs from "node:fs";
import * as path from "node:path";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------------------
// 5x7 bitmap font (uppercase only; text is upper-cased before drawing).
// Each glyph is 7 rows; each row is a 5-bit number, MSB = leftmost pixel.
// ---------------------------------------------------------------------------
type Glyph = number[];
const FONT: Record<string, Glyph> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x02, 0x04, 0, 0x04],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  ";": [0, 0x0c, 0x0c, 0, 0x0c, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "/": [0x01, 0x01, 0x02, 0x04, 0x08, 0x10, 0x10],
  $: [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "%": [0x19, 0x19, 0x02, 0x04, 0x08, 0x13, 0x13],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "+": [0, 0x04, 0x04, 0x0e, 0x04, 0x04, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  '"': [0x0a, 0x0a, 0x0a, 0, 0, 0, 0],
  "*": [0, 0x04, 0x15, 0x0e, 0x15, 0x04, 0],
};
const BLANK: Glyph = [0, 0, 0, 0, 0, 0, 0];

// ---------------------------------------------------------------------------
// Canvas: 24-bit RGB buffer + drawing primitives.
// ---------------------------------------------------------------------------
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 229];
const INK: RGB = [28, 28, 28];
const NAVY: RGB = [22, 35, 63];
const GOLD: RGB = [217, 164, 65];
const WHITE: RGB = [255, 255, 255];
const GREY: RGB = [68, 68, 68];

const buf = Buffer.alloc(W * H * 3);

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  const x0 = Math.max(0, x);
  const y0 = Math.max(0, y);
  const x1 = Math.min(W, x + w);
  const y1 = Math.min(H, y + h);
  for (let yy = y0; yy < y1; yy++) {
    let i = (yy * W + x0) * 3;
    for (let xx = x0; xx < x1; xx++) {
      buf[i] = c[0];
      buf[i + 1] = c[1];
      buf[i + 2] = c[2];
      i += 3;
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPx(x, y, c);
    }
  }
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function drawPolyline(points: Array<[number, number]>, c: RGB): void {
  for (let i = 0; i + 1 < points.length; i++) {
    drawLine(points[i][0], points[i][1], points[i + 1][0], points[i + 1][1], c);
  }
}

// Starburst: radiating spokes from a centre, used for explosions / stars.
function burst(cx: number, cy: number, rOuter: number, rInner: number, spokes: number, c: RGB): void {
  for (let s = 0; s < spokes; s++) {
    const a = (s * 2 * Math.PI) / spokes;
    const x = Math.round(cx + Math.cos(a) * rOuter);
    const y = Math.round(cy + Math.sin(a) * rOuter);
    drawLine(cx, cy, x, y, c);
    const a2 = a + Math.PI / spokes;
    const x2 = Math.round(cx + Math.cos(a2) * rInner);
    const y2 = Math.round(cy + Math.sin(a2) * rInner);
    drawLine(cx, cy, x2, y2, c);
  }
  fillCircle(cx, cy, Math.max(2, Math.round(rInner / 2)), c);
}

// ---------------------------------------------------------------------------
// Text: draw a string at integer scale; advance is 6*scale per character.
// ---------------------------------------------------------------------------
function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale;
}

function drawText(text: string, x: number, y: number, scale: number, c: RGB): void {
  const upper = text.toUpperCase();
  for (let ci = 0; ci < upper.length; ci++) {
    const glyph = FONT[upper[ci]] ?? BLANK;
    const gx = x + ci * 6 * scale;
    for (let row = 0; row < 7; row++) {
      const bits = glyph[row];
      for (let col = 0; col < 5; col++) {
        if (bits & (1 << (4 - col))) {
          fillRect(gx + col * scale, y + row * scale, scale, scale, c);
        }
      }
    }
  }
}

function drawTextCentered(text: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(text, cx - Math.floor(textWidth(text, scale) / 2), y, scale, c);
}

// Greedy word wrap to a maximum pixel width.
function wrap(text: string, scale: number, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const cand = cur === "" ? w : cur + " " + w;
    if (textWidth(cand, scale) <= maxW) {
      cur = cand;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// Story panels. Each panel: coloured tag strip, a drawn pictogram scene,
// a headline (scale 3) and a caption (scale 2).
// ---------------------------------------------------------------------------
interface Story {
  tag: string;
  color: RGB;
  sceneBg: RGB;
  headline: string;
  caption: string;
  scene: (sx: number, sy: number, sw: number, sh: number) => void;
}

const RED: RGB = [169, 50, 38];
const BLUE: RGB = [31, 97, 141];
const BROWN: RGB = [126, 81, 9];
const STEEL: RGB = [93, 109, 126];
const OLIVE: RGB = [125, 102, 8];
const TEAL: RGB = [17, 120, 100];

function sceneKimXi(sx: number, sy: number, sw: number, sh: number): void {
  fillRect(sx, sy, sw, sh, [220, 235, 245]); // pale sky
  fillCircle(sx + 408, sy + 20, 13, GOLD); // sun
  // Great Hall silhouette with columns
  fillRect(sx + 268, sy + 34, 150, 40, [127, 140, 141]);
  fillRect(sx + 262, sy + 28, 162, 8, [93, 109, 126]);
  fillCircle(sx + 343, sy + 28, 14, [93, 109, 126]);
  for (let i = 0; i < 5; i++) {
    fillRect(sx + 282 + i * 28, sy + 40, 6, 34, WHITE);
  }
  // Two flagpoles with red flags
  for (const px of [sx + 64, sx + 152]) {
    fillRect(px, sy + 8, 4, 66, [60, 60, 60]);
    fillRect(px + 4, sy + 8, 48, 24, RED);
    burst(px + 26, sy + 20, 7, 3, 4, GOLD);
  }
  fillRect(sx, sy + sh - 12, sw, 12, [201, 168, 106]); // ground
}

function sceneSpace(sx: number, sy: number, sw: number, sh: number): void {
  fillRect(sx, sy, sw, sh, [15, 28, 46]); // night sky
  const stars: Array<[number, number]> = [
    [18, 12], [52, 30], [96, 10], [150, 22], [205, 8], [250, 26],
    [300, 12], [352, 28], [398, 10], [430, 30], [120, 58], [330, 62],
    [30, 66], [240, 66], [420, 58], [180, 6],
  ];
  for (const [dx, dy] of stars) fillRect(sx + dx, sy + dy, 2, 2, WHITE);
  // Orbit ellipse (gold outline)
  const cx = sx + Math.floor(sw / 2);
  const cy = sy + Math.floor(sh / 2) + 4;
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    const x = Math.round(cx + Math.cos(rad) * 185);
    const y = Math.round(cy + Math.sin(rad) * 26);
    fillRect(x, y, 2, 2, GOLD);
  }
  // Satellite: body + solar panels + antenna
  fillRect(cx - 17, cy - 26, 34, 16, [189, 195, 199]);
  fillRect(cx - 55, cy - 24, 36, 12, [41, 128, 185]);
  fillRect(cx + 19, cy - 24, 36, 12, [41, 128, 185]);
  drawLine(cx, cy - 26, cx + 12, cy - 36, WHITE);
  fillCircle(cx + 12, cy - 36, 2, RED);
  // Red burst: the test flash
  burst(sx + 392, sy + 18, 14, 6, 8, [231, 76, 60]);
}

function sceneQuake(sx: number, sy: number, sw: number, sh: number): void {
  fillRect(sx, sy, sw, sh, [245, 230, 200]); // sand
  // Seismograph paper strip with a red zigzag trace (drawn double-thick)
  fillRect(sx + 16, sy + 10, sw - 32, 34, WHITE);
  const trace: Array<[number, number]> = [
    [sx + 22, sy + 27], [sx + 60, sy + 27], [sx + 78, sy + 14], [sx + 96, sy + 40],
    [sx + 114, sy + 18], [sx + 132, sy + 36], [sx + 150, sy + 27], [sx + 200, sy + 27],
    [sx + 218, sy + 12], [sx + 236, sy + 42], [sx + 254, sy + 16], [sx + 272, sy + 38],
    [sx + 290, sy + 27], [sx + 340, sy + 27], [sx + 358, sy + 14], [sx + 376, sy + 40],
    [sx + 394, sy + 27], [sx + 442, sy + 27],
  ];
  drawPolyline(trace, RED);
  drawPolyline(trace.map(([px, py]) => [px, py + 1] as [number, number]), RED);
  // Cracked ground
  fillRect(sx, sy + sh - 22, sw, 22, [138, 109, 59]);
  drawPolyline(
    [
      [sx + 60, sy + sh - 22], [sx + 78, sy + sh - 12], [sx + 66, sy + sh - 4],
      [sx + 88, sy + sh], [sx + 100, sy + sh - 8],
    ],
    [60, 40, 10],
  );
  // Building with a crack through it (larger, crack clearly visible)
  fillRect(sx + 322, sy + 34, 104, 28, [191, 154, 107]);
  fillRect(sx + 334, sy + 42, 12, 12, [60, 40, 10]);
  fillRect(sx + 360, sy + 42, 12, 12, [60, 40, 10]);
  fillRect(sx + 386, sy + 42, 12, 12, [60, 40, 10]);
  drawPolyline(
    [[sx + 374, sy + 34], [sx + 366, sy + 44], [sx + 374, sy + 52], [sx + 368, sy + 62]],
    [60, 40, 10],
  );
  drawPolyline(
    [[sx + 375, sy + 34], [sx + 367, sy + 44], [sx + 375, sy + 52], [sx + 369, sy + 62]],
    [60, 40, 10],
  );
}

function sceneKyiv(sx: number, sy: number, sw: number, sh: number): void {
  fillRect(sx, sy, sw, sh, [223, 230, 234]); // grey sky
  // Smoke puffs
  fillCircle(sx + 330, sy + 16, 12, [149, 165, 166]);
  fillCircle(sx + 352, sy + 10, 14, [174, 182, 191]);
  fillCircle(sx + 372, sy + 18, 10, [149, 165, 166]);
  // Damaged building: broken roofline, dark windows
  fillRect(sx + 56, sy + 34, 190, 40, [133, 146, 158]);
  drawPolyline(
    [
      [sx + 56, sy + 34], [sx + 76, sy + 26], [sx + 96, sy + 34], [sx + 118, sy + 24],
      [sx + 140, sy + 34], [sx + 162, sy + 28], [sx + 184, sy + 34], [sx + 206, sy + 26],
      [sx + 226, sy + 34], [sx + 246, sy + 34],
    ],
    [40, 40, 40],
  );
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 6; c++) {
      fillRect(sx + 68 + c * 28, sy + 42 + r * 14, 14, 9, [44, 62, 80]);
    }
  }
  // Explosion burst above the roof (larger, clearly an explosion)
  burst(sx + 302, sy + 20, 24, 10, 10, [230, 126, 34]);
  fillCircle(sx + 302, sy + 20, 9, [241, 196, 15]);
  fillRect(sx, sy + sh - 10, sw, 10, [120, 125, 130]); // street
}

function sceneLegends(sx: number, sy: number, sw: number, sh: number): void {
  fillRect(sx, sy, sw, sh, [253, 243, 216]); // warm cream
  // Film strip (cinema) on the left
  fillRect(sx + 28, sy + 14, 168, 56, [30, 30, 30]);
  for (let i = 0; i < 3; i++) {
    fillRect(sx + 40 + i * 52, sy + 24, 40, 36, [240, 240, 240]);
    fillRect(sx + 40 + i * 52, sy + 24, 40, 8, [120, 120, 120]);
  }
  for (let i = 0; i < 8; i++) fillRect(sx + 34 + i * 20, sy + 16, 8, 4, WHITE);
  for (let i = 0; i < 8; i++) fillRect(sx + 34 + i * 20, sy + 64, 8, 4, WHITE);
  // Gold coin with $ (business) in the middle, glyph centred on the coin
  fillCircle(sx + 262, sy + 42, 28, GOLD);
  fillCircle(sx + 262, sy + 42, 22, [241, 196, 15]);
  drawText("$", sx + 262 - 10, sy + 42 - 14, 4, [125, 102, 8]);
  // Rising bar chart on the right
  const bars: Array<[number, number]> = [[352, 22], [380, 34], [408, 48]];
  for (const [bx, bh] of bars) {
    fillRect(sx + bx, sy + 70 - bh, 20, bh, [39, 174, 96]);
  }
  drawLine(sx + 344, sy + 70, sx + 436, sy + 70, [60, 60, 60]);
}

function sceneGaza(sx: number, sy: number, sw: number, sh: number): void {
  fillRect(sx, sy, sw, sh, [232, 240, 238]); // pale green-grey
  // Clinic building with a red cross
  fillRect(sx + 60, sy + 26, 210, 48, WHITE);
  fillRect(sx + 60, sy + 26, 210, 6, [180, 180, 180]);
  fillRect(sx + 150, sy + 34, 30, 30, RED); // cross vertical bar
  fillRect(sx + 140, sy + 44, 50, 10, RED); // cross horizontal bar
  fillRect(sx + 76, sy + 56, 18, 18, [100, 100, 100]); // door
  fillRect(sx + 232, sy + 40, 16, 12, [120, 140, 160]); // window
  // Crack in the wall
  drawPolyline(
    [[sx + 250, sy + 26], [sx + 244, sy + 38], [sx + 252, sy + 50], [sx + 246, sy + 62], [sx + 252, sy + 74]],
    [80, 80, 80],
  );
  // Smoke
  fillCircle(sx + 330, sy + 18, 13, [149, 165, 166]);
  fillCircle(sx + 356, sy + 12, 15, [174, 182, 191]);
  fillCircle(sx + 382, sy + 20, 11, [149, 165, 166]);
  fillRect(sx, sy + sh - 10, sw, 10, [160, 160, 160]); // street
}

const STORIES: Story[] = [
  {
    tag: "ASIA - DIPLOMACY",
    color: RED,
    sceneBg: [220, 235, 245],
    headline: "KIM MEETS XI IN BEIJING",
    caption: "North Korea's leader on a state visit to China; talks on closer ties.",
    scene: sceneKimXi,
  },
  {
    tag: "SPACE - DEFENCE",
    color: BLUE,
    sceneBg: [15, 28, 46],
    headline: "CHINA TESTS SPACE WEAPON",
    caption: "Pentagon confirms an in-orbit test in late October, reports say.",
    scene: sceneSpace,
  },
  {
    tag: "AMERICAS - DISASTER",
    color: BROWN,
    sceneBg: [245, 230, 200],
    headline: "6.8 QUAKE SHAKES MEXICO",
    caption: "Strong quake in the south, felt in Mexico City.",
    scene: sceneQuake,
  },
  {
    tag: "EUROPE - WAR IN UKRAINE",
    color: STEEL,
    sceneBg: [223, 230, 234],
    headline: "UK ENVOY HOME HIT IN KYIV",
    caption: "Russian strikes damage the UK ambassador's residence; staff safe.",
    scene: sceneKyiv,
  },
  {
    tag: "BUSINESS - CULTURE",
    color: OLIVE,
    sceneBg: [253, 243, 216],
    headline: "TWO LEGENDS MOURNED",
    caption: "The world pays tribute to Buffett, 96, and Caine, 93.",
    scene: sceneLegends,
  },
  {
    tag: "MIDDLE EAST - GAZA",
    color: TEAL,
    sceneBg: [232, 240, 238],
    headline: "TWO AID WORKERS KILLED IN GAZA",
    caption: "Israeli strike hits a Gaza clinic; two MSF staff members dead.",
    scene: sceneGaza,
  },
];

// ---------------------------------------------------------------------------
// Page composition.
// ---------------------------------------------------------------------------
function drawPanel(x: number, y: number, w: number, h: number, s: Story): void {
  // Card
  fillRect(x, y, w, h, WHITE);
  // Border
  fillRect(x, y, w, 2, INK);
  fillRect(x, y + h - 2, w, 2, INK);
  fillRect(x, y, 2, h, INK);
  fillRect(x + w - 2, y, 2, h, INK);
  // Tag strip
  fillRect(x + 2, y + 2, w - 4, 30, s.color);
  drawText(s.tag, x + 14, y + 10, 2, WHITE);
  // Scene
  const sx = x + 12;
  const sy = y + 40;
  const sw = w - 24;
  const sh = 84;
  s.scene(sx, sy, sw, sh);
  // Headline (scale 3, up to 2 lines, centred in its zone)
  const headLines = wrap(s.headline, 3, w - 28);
  const headStartY = y + 136 + (2 - headLines.length) * 13;
  headLines.forEach((line, i) => {
    drawText(line, x + 14, headStartY + i * 26, 3, INK);
  });
  // Caption (scale 2, up to 2 lines)
  const capLines = wrap(s.caption, 2, w - 28);
  capLines.slice(0, 2).forEach((line, i) => {
    drawText(line, x + 14, y + 196 + i * 17, 2, GREY);
  });
}

function drawPage(): void {
  fillRect(0, 0, W, H, PAPER);

  // Masthead
  fillRect(0, 0, W, 150, NAVY);
  drawTextCentered("THE WORLD IN ONE DAY", W / 2, 16, 3, GOLD);
  drawTextCentered("THURSDAY 3 DECEMBER 2026", W / 2, 52, 5, WHITE);
  fillRect(212, 104, 600, 3, GOLD);
  drawTextCentered("ONE DAY - SIX STORIES - EVERY CORNER OF THE GLOBE", W / 2, 118, 2, [200, 210, 225]);

  // Sub-bar
  fillRect(0, 150, W, 28, GOLD);
  drawTextCentered("SIX STORIES THAT SHAPED THE DAY - AS REPORTED ON 3 DECEMBER 2026", W / 2, 157, 2, NAVY);

  // Story grid: 2 columns x 3 rows
  const pw = 488;
  const ph = 240;
  const gap = 16;
  const top = 190;
  STORIES.forEach((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawPanel(16 + col * (pw + gap), top + row * (ph + 14), pw, ph, s);
  });

  // Footer ticker: more of the day's news
  const fy = 944;
  fillRect(0, fy, W, H - fy, NAVY);
  drawTextCentered(
    "ALSO IN THE NEWS: NOVEMBER FIRST MONTH 2C ABOVE PRE-INDUSTRIAL LEVELS",
    W / 2,
    fy + 10,
    2,
    WHITE,
  );
  drawTextCentered(
    "TRUMP SEEKS $1.5 TRILLION DEFENCE BUDGET - 224 DEAD OFF MAURITANIA",
    W / 2,
    fy + 32,
    2,
    GOLD,
  );
}

// ---------------------------------------------------------------------------
// PNG encoding (colour type 2, 8-bit, filter 0, zlib level 9). Deterministic.
// ---------------------------------------------------------------------------
const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crcData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  out.writeUInt32BE(crc32(crcData), 8 + data.length);
  return out;
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter 0
    buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
  }
  const idat = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Entry point.
// ---------------------------------------------------------------------------
function main(): void {
  drawPage();
  const png = encodePng();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR
    ? process.env.MAKEFUN_OUTPUT_DIR
    : path.join(process.cwd(), "output");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
}

main();
