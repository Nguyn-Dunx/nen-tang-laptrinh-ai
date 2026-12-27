"use client";
import { useEffect, useRef } from "react";
import s from "./sky-effects.module.css";

export type Action = "greet" | "meow" | "stars";
export type Cue = { action: Action; id: number };
type Pen = CanvasRenderingContext2D;

// Draw on a small, fixed pixel grid aligned with the 1440 × 514 meadow.
const width = 720,
  height = 257;
const colors = ["#ffbe33", "#fc657e", "#74fcff", "#bb95ff", "#f9ff97"];
const daylight = ["#ff742f", "#ed306b", "#1656ed", "#bc4ce8", "#ff8319"];
const stars = Array.from({ length: 106 }, (_, i) => ({
  x: Math.floor(4 + ((i * 373.1) % 635)),
  y: Math.floor(3 + ((i * i * 15.3) % 103)),
  phase: i * 2.4,
}));
function pixel(c: Pen, x: number, y: number, size: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), size, size);
}
function shine(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x) - r, Math.round(y), r * 2 + 1, 1);
  c.fillRect(Math.round(x), Math.round(y) - r, 1, r * 2 + 1);
}
function glow(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function nightSky(c: Pen, t: number) {
  stars.forEach(({ x, y, phase }, i) => {
    if ((x < 285 && y > 20) || (y > 80 && x > 432)) return;
    c.globalAlpha = 0.67 + 0.33 * Math.sin(phase + 2.2 * t);
    if (i % 7 === 0) shine(c, x, y, 2, "#cbeaff");
    else pixel(c, x, y, i % 4 ? 1 : 2, "#fffdef");
  });
  c.globalAlpha = 1;
  // Clipped scanlines give the moon its crisp stepped edge.
  const cx = 463,
    cy = 33;
  glow(c, cx, cy, 39, "#d4faff80");
  for (let y = -15; y <= 15; y++) {
    for (let x = -15; x <= 15; x++) {
      if (x * x + y * y > 232 || (x - 7) ** 2 + (y + 5) ** 2 < 177) continue;
      pixel(c, cx + x, cy + y, 1, x * x + y * y > 191 ? "#f9cb77" : "#fff7ce");
    }
  }
  const fly = (t + 1) % 7;
  if (fly < 1.25) {
    for (let i = 0; i < 29; i++) {
      const pos = fly - i * 0.006;
      c.globalAlpha =
        Math.max(0, Math.sin((fly / 1.25) * Math.PI)) * (1 - i / 29);
      pixel(c, 411 - pos * 122, 5 + pos * 66, i < 2 ? 2 : 1, "#fff9dc");
    }
  }
  for (let i = 0; i < 34; i++) {
    const x = 221 + ((i * 59) % 485) + Math.sin(t * 0.65 + i) * 9;
    const y = 188 + ((i * i * 19) % 65) + Math.cos(t * 0.9 + i) * 7;
    if (x > 418 && x < 585 && y < 222) continue;
    c.globalAlpha = 0.6 + 0.38 * Math.sin(t * 1.9 + i);
    glow(c, x, y, 6, "#fff35fbb");
    pixel(c, x, y, i % 4 === 0 ? 2 : 1, "#fffda8");
  }
  c.globalAlpha = 1;
}

// Hand-pixeled balloon. Each cell is one unit in the same grid as the stars.
const balloon = [
  "       nnnnnnn       ",
  "     nnwyyyyoonn     ",
  "   nnwwyyyoorrrrnn   ",
  "  nwwyyyoorrrrooorn  ",
  "  nwyyyoorrrrooorrn  ",
  " nwyyoorrrrroooyorrn ",
  " nwyyoorrrroooyyorrn ",
  "nwyyoorrrrroooyyorrrn",
  "nwyyoorrrrroooyyorrrn",
  "nwyyoorrrrroooyyorrrn",
  "nyyoorrrrroooyyyoorrn",
  "nyyoorrrrroooyyyoorrn",
  " nooorrrroooyyyyoorn ",
  " nooorrrroooyyyyoorn ",
  "  noorrrroooyyyoorn  ",
  "   norrroooyyyoorn   ",
  "    norrrooyyoorn    ",
  "     norrroooorn     ",
  "      nooooorrn      ",
  "       nnnnnnn       ",
  "       n     n       ",
  "       n  y  n       ",
  "       n ooo n       ",
  "      nnnnnnnnn      ",
  "      nyyyooorn      ",
  "       noooorn       ",
  "       nnnnnnn       ",
];
const palette: Record<string, string> = {
  n: "#522b57",
  w: "#fffdec",
  y: "#ffdf60",
  o: "#ff9837",
  r: "#e14341",
};
function makeBalloon() {
  const image = document.createElement("canvas");
  image.width = 21;
  image.height = balloon.length;
  const c = image.getContext("2d");
  if (!c) return image;
  balloon.forEach((line, j) => {
    for (let i = 0; i < line.length; i++) {
      const color = palette[line[i]];
      if (color) pixel(c, i, j, 1, color);
    }
  });
  return image;
}

function meadow(c: Pen, t: number, image: HTMLCanvasElement, cropped: boolean) {
  const x = (cropped ? 426 : 328) + Math.sin(t * 0.5) * 11;
  const y =
    (cropped ? 39 : 61) + Math.sin(t * 1.1) * 5 + Math.cos(t * 0.42) * 8;
  c.imageSmoothingEnabled = false;
  c.drawImage(image, Math.round(x) - 17, Math.round(y) - 18, 34, 44);
  // Wind carries leaves from the tree on the right.
  for (let i = 0; i < 9; i++) {
    const d = (t * 0.104 + i / 9) % 1;
    const x = 655 + 57 * Math.sin(i * 13) - 219 * d + 14 * Math.cos(18 * d + i);
    const y = -10 + 248 * d + 6 * Math.sin(14 * d + i);
    if (x > 475 && x < 593 && y > 78 && y < 179) continue;
    c.globalAlpha = Math.min(1, 8 * d, 6 * (1 - d));
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.rotate(Math.sin(15 * d + i) * 1.4);
    c.scale(1, Math.cos(17 * d + i));
    c.fillStyle = i % 3 === 0 ? "#ef9b22" : "#5e951c";
    c.fillRect(-4, 0, 7, 2);
    c.fillRect(-2, -1, 6, 2);
    c.fillStyle = i % 3 === 0 ? "#ffdf77" : "#d2f45d";
    c.fillRect(-2, -1, 5, 1);
    c.restore();
  }
  for (let i = 0; i < 3; i++) {
    const x = 317 + i * 37 + 18 * Math.cos(t * 0.92 + i * 1.7);
    const y = 190 - 15 * i + 7 * Math.sin(t * 1.65 + i * 3);
    const flap = Math.round(1.6 + 1.3 * Math.sin(t * 14 + i));
    c.globalAlpha = 1;
    const wing = ["#ff9a29", "#a575ff", "#ffe04f"][i];
    for (const side of [-1, 1]) {
      pixel(c, x + side * flap - 1, y - 3, 3, "#423466");
      pixel(c, x + side * flap - 1, y - 4, 3, wing);
      pixel(c, x + side * flap, y, 2, wing);
    }
    pixel(c, x, y - 2, 2, "#292859");
  }
}

function fireworks(c: Pen, elapsed: number, night: boolean, still: boolean) {
  // Five bursts, one for each star printed by the terminal.
  for (let i = 0; i < 5; i++) {
    const age = still ? 1 : elapsed - 0.32 * i;
    if (age < 0 || age > 1.9) continue;
    const x = [395, 548, 459, 605, 351][i],
      y = [85, 46, 80, 76, 36][i];
    if (age < 0.46) {
      for (let j = 0; j < 16; j++) {
        const k = Math.max(0, (age - j * 0.008) / 0.46);
        c.globalAlpha = 1 - j / 16;
        pixel(
          c,
          522 + (x - 522) * k,
          117 + (y - 117) * k - 32 * Math.sin(k * Math.PI),
          j === 0 ? 3 : 2,
          j < 4 ? "#fff5ae" : colors[i],
        );
      }
      continue;
    }
    const d = still ? 0.42 : (age - 0.46) / 1.44;
    const ink = night ? colors[i] : daylight[i];
    c.globalAlpha = 0.42 * (1 - d);
    glow(c, x, y, 40, ink);
    for (let j = 0; j < 40; j++) {
      const theta = (j * Math.PI) / 20 - Math.PI / 2;
      const speed =
        (j % 2 ? 30 : 50) * (1 + 0.21 * Math.cos(5 * theta + Math.PI / 2));
      for (let tail = 0; tail < 4; tail++) {
        const a = Math.max(d - 0.018 * tail, 0);
        const r = speed * (1 - Math.exp(-a * 3.8));
        const px = x + Math.cos(theta) * r;
        const py = y + Math.sin(theta) * r + 28 * a * a;
        c.globalAlpha = (1 - tail * 0.22) * Math.min(1, (1 - d) * 1.8);
        if (!night && tail === 0 && j % 3 === 0)
          pixel(c, px - 1, py - 1, 4, ink);
        pixel(
          c,
          px,
          py,
          tail === 0 ? 2 : 1,
          tail === 0 && j % 3 === 0 ? "#fff" : ink,
        );
      }
    }
  }
  c.globalAlpha = 1;
}

function hearts(c: Pen, elapsed: number, still: boolean) {
  for (let i = 0; i < 5; i++) {
    const a = still ? 0.2 + i * 0.135 : (elapsed - 0.19 * i) / 1.55;
    if (a < 0 || a >= 1) continue;
    const x = 452 + Math.sin(i * 5 + a * 4) * 16,
      y = 145 - 57 * a;
    c.globalAlpha = Math.min(1, 6 * a, 4 * (1 - a));
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.scale(i % 2 ? 1 : 1.5, i % 2 ? 1 : 1.5);
    [
      "01100110",
      "12211221",
      "13222221",
      "12222221",
      "01222210",
      "00122100",
      "00011000",
    ].forEach((row, r) => {
      [...row].forEach((k, col) => {
        if (k !== "0")
          pixel(
            c,
            col,
            r,
            1,
            k === "1" ? "#9e2447" : k === "2" ? "#ff5071" : "#fff",
          );
      });
    });
    c.restore();
  }
  c.globalAlpha = 1;
}

export function SkyEffects({ night, cue }: { night: boolean; cue: Cue }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);
  const start = useRef({ id: 0, time: 0 });
  useEffect(() => {
    const el = canvas.current;
    const context = el?.getContext("2d");
    if (!el || !context) return;
    const c = context;
    const sprite = makeBalloon();
    const cropped = window.matchMedia(
      "(min-width: 781px) and (max-width: 1190px)",
    );
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      last = 0,
      visible = false;
    if (start.current.id !== cue.id)
      start.current = { id: cue.id, time: clock.current };
    function paint(now: number) {
      const still = reduced.matches;
      if (!last || now - last >= 1000 / 30 - 1) {
        if (last && !still) clock.current += Math.min(now - last, 80) / 1000;
        last = now;
        c.clearRect(0, 0, width, height);
        if (night) nightSky(c, clock.current);
        else meadow(c, clock.current, sprite, cropped.matches);
        const elapsed = clock.current - start.current.time;
        if (cue.action === "stars") fireworks(c, elapsed, night, still);
        if (cue.action === "meow") hearts(c, elapsed, still);
      }
      if (!still && visible && !document.hidden)
        frame = requestAnimationFrame(paint);
    }
    function refresh() {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden) paint(performance.now());
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", refresh);
    reduced.addEventListener("change", refresh);
    cropped.addEventListener("change", refresh);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", refresh);
      reduced.removeEventListener("change", refresh);
      cropped.removeEventListener("change", refresh);
    };
  }, [night, cue]);
  return (
    <canvas
      className={s.sky}
      width={width}
      height={height}
      ref={canvas}
      aria-hidden
    />
  );
}
