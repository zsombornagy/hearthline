/**
 * Screens on TVs, monitors and games machines. Away from walk mode they look
 * as they always did: a dark glass TV, or a monitor's even glow. While you
 * walk near one, it plays a little looping animation, drawn into a small
 * canvas per channel that every screen of that kind shares.
 */
import * as THREE from 'three';
import type { Kit, V3 } from './kit';

export type Channel = 'tv' | 'desktop' | 'retro' | 'arcade' | 'racing';

/** Canvas size of every channel: small, so drawing costs next to nothing. */
const W = 160;
const H = 96;

interface Feed {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}
const feeds = new Map<Channel, Feed>();

/** One canvas per channel, created on first use; none outside a browser. */
function feed(channel: Channel): Feed | undefined {
  if (typeof document === 'undefined') return undefined;
  let f = feeds.get(channel);
  if (!f) {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    // The retro channels look right with chunky pixels.
    if (channel === 'retro' || channel === 'arcade') texture.magFilter = THREE.NearestFilter;
    f = { canvas, ctx, texture };
    feeds.set(channel, f);
  }
  return f;
}

interface ScreenMaterial {
  material: THREE.MeshStandardMaterial;
  /** The glow it shows when not playing, or null for a dark screen. */
  idle: THREE.Color | null;
  idleIntensity: number;
}
const materials = new Map<string, ScreenMaterial>();

/**
 * The material of a screen on `channel`. `idle` is the colour it glows when
 * not playing (a monitor's desktop); leave it out for a dark TV screen.
 */
export function screenMaterial(channel: Channel, idle?: string, idleIntensity = 0.6) {
  const key = `${channel}|${idle ?? ''}|${idleIntensity}`;
  let s = materials.get(key);
  if (!s) {
    const material = new THREE.MeshStandardMaterial({
      color: '#07090c',
      roughness: 0.1,
      metalness: 0.5,
      emissive: idle ?? '#000000',
      emissiveIntensity: idle ? idleIntensity : 1,
      // Always mapped, so switching to the animation never recompiles the shader.
      emissiveMap: feed(channel)?.texture ?? null,
    });
    s = { material, idle: idle ? new THREE.Color(idle) : null, idleIntensity };
    materials.set(key, s);
  }
  return s.material;
}

/**
 * A screen face `w` × `h` in front of a box face, like `Kit.box` places a thin
 * box: `at` is the bottom centre, the face points +z before `rot`.
 */
export function addScreen(k: Kit, w: number, h: number, at: V3, material: THREE.Material, rot: V3 = [0, 0, 0]) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(at[0], at[1] + h / 2, at[2] + 0.0012);
  mesh.rotation.set(...rot);
  mesh.name = 'screen';
  return k.add(mesh);
}

// ── Playing ──────────────────────────────────────────────────────────────

let playing = false;

/** Start or stop the animations. Stopped screens go back to their idle look. */
export function setPlaying(on: boolean) {
  if (on === playing) return;
  playing = on;
  for (const s of materials.values()) {
    if (on) {
      s.material.emissive.set('#ffffff');
      s.material.emissiveIntensity = 1;
    } else {
      s.material.emissive.copy(s.idle ?? new THREE.Color('#000000'));
      s.material.emissiveIntensity = s.idle ? s.idleIntensity : 1;
    }
  }
  if (!on) {
    // A plain white feed makes the emissive colour show evenly, as before.
    for (const f of feeds.values()) {
      f.ctx.fillStyle = '#fff';
      f.ctx.fillRect(0, 0, W, H);
      f.texture.needsUpdate = true;
    }
  }
}

/** Draw the next picture of every channel in use, at time `t` in seconds. */
export function drawScreens(t: number) {
  for (const [channel, f] of feeds) {
    DRAW[channel](f.ctx, t);
    f.texture.needsUpdate = true;
  }
}

const DRAW: Record<Channel, (c: CanvasRenderingContext2D, t: number) => void> = {
  tv: (c, t) => (Math.floor(t / 14) % 2 ? bouncingLogo(c, t) : hoppingBlob(c, t)),
  desktop,
  retro: pong,
  arcade: invaders,
  racing,
};

/** A round orange creature hopping over fences under a smiling sun. */
function hoppingBlob(c: CanvasRenderingContext2D, t: number) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#5fb7ec');
  sky.addColorStop(1, '#cfeeff');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  // The sun, its rays turning.
  c.save();
  c.translate(132, 20);
  c.rotate(t * 0.6);
  c.fillStyle = '#ffd23f';
  for (let i = 0; i < 8; i++) {
    c.rotate(Math.PI / 4);
    c.fillRect(13, -2, 7, 4);
  }
  c.beginPath();
  c.arc(0, 0, 11, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.fillStyle = '#7a4a00';
  c.fillRect(128, 18, 2, 2);
  c.fillRect(135, 18, 2, 2);
  c.beginPath();
  c.arc(132.5, 22, 4, 0.2, Math.PI - 0.2);
  c.strokeStyle = '#7a4a00';
  c.lineWidth = 1;
  c.stroke();
  // Clouds drifting.
  c.fillStyle = '#ffffff';
  for (const [x0, y, s] of [[20, 18, 1], [90, 30, 0.7]] as const) {
    const x = ((x0 - t * 8 * s) % (W + 40) + W + 40) % (W + 40) - 20;
    for (const [dx, dy, r] of [[0, 0, 7], [8, -3, 8], [16, 0, 6]]) {
      c.beginPath();
      c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
      c.fill();
    }
  }
  // Rolling hills and the ground scrolling by.
  const scroll = t * 40;
  c.fillStyle = '#7cc35a';
  for (let i = -1; i < 4; i++) {
    const x = i * 70 - (scroll * 0.3) % 70;
    c.beginPath();
    c.ellipse(x + 35, 78, 50, 20, 0, Math.PI, 0);
    c.fill();
  }
  c.fillStyle = '#4f9a3a';
  c.fillRect(0, 76, W, H - 76);
  // Fence posts coming past; the blob hops over each.
  c.fillStyle = '#a5743f';
  for (let i = 0; i < 3; i++) {
    const x = ((i * 64 - scroll) % 192 + 192) % 192 - 10;
    c.fillRect(x, 62, 5, 14);
    c.fillRect(x - 4, 66, 13, 3);
  }
  const hop = Math.abs(Math.sin(t * Math.PI * (40 / 64)));
  const squash = hop < 0.15 ? 1 + (0.15 - hop) * 2 : 1;
  const y = 76 - 10 * (1 / squash) - hop * 26;
  c.fillStyle = '#ff8a3d';
  c.beginPath();
  c.ellipse(40, y, 11 * squash, 10 / squash, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(44, y - 3, 3.2, 0, Math.PI * 2);
  c.arc(50, y - 3, 3.2, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#222';
  c.fillRect(45, y - 4, 2, 2);
  c.fillRect(51, y - 4, 2, 2);
}

/** A logo drifting round the screen, changing colour at each edge. */
function bouncingLogo(c: CanvasRenderingContext2D, t: number) {
  c.fillStyle = '#05060a';
  c.fillRect(0, 0, W, H);
  const w = 64;
  const h = 22;
  const bounce = (p: number, span: number) => {
    const n = Math.floor(p / span);
    const f = p % span;
    return { at: n % 2 ? span - f : f, n };
  };
  const x = bounce(t * 31, W - w);
  const y = bounce(t * 23, H - h);
  const colours = ['#ffb547', '#5fc8ff', '#ff5a8a', '#7ee081', '#c58aff'];
  c.fillStyle = colours[(x.n + y.n) % colours.length];
  c.fillRect(x.at, y.at, w, h);
  c.fillStyle = '#05060a';
  c.font = 'bold 11px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('HEARTHLINE', x.at + w / 2, y.at + h / 2 + 1);
}

/** A desktop with a code editor typing away. */
function desktop(c: CanvasRenderingContext2D, t: number) {
  const wall = c.createLinearGradient(0, 0, W, H);
  wall.addColorStop(0, '#2c6e8f');
  wall.addColorStop(1, '#6a4a8f');
  c.fillStyle = wall;
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#1e2127';
  c.fillRect(12, 8, 136, 78);
  c.fillStyle = '#3a3f4a';
  c.fillRect(12, 8, 136, 9);
  for (const [i, col] of ['#ff5f57', '#febc2e', '#28c840'].entries()) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(18 + i * 7, 12.5, 2, 0, Math.PI * 2);
    c.fill();
  }
  // Lines of "code" appear one after another and scroll up.
  const lines = 9;
  const typed = t * 1.6;
  const first = Math.max(0, Math.floor(typed) - lines + 1);
  const colours = ['#c678dd', '#61afef', '#98c379', '#e5c07b', '#56b6c2', '#abb2bf'];
  for (let i = 0; i < lines; i++) {
    const n = first + i;
    if (n > typed) break;
    const indent = ((n * 7) % 3) * 8;
    const words = 1 + ((n * 5) % 4);
    let x = 18 + indent;
    const y = 21 + i * 7;
    const done = n < Math.floor(typed) ? 1 : typed % 1;
    for (let wd = 0; wd < words; wd++) {
      const len = 8 + ((n * 13 + wd * 7) % 20);
      const shown = Math.min(len, Math.max(0, done * (words * 24) - wd * 24));
      c.fillStyle = colours[(n + wd) % colours.length];
      c.fillRect(x, y, shown, 3);
      x += len + 4;
    }
  }
  if (Math.floor(t * 2) % 2) {
    c.fillStyle = '#e6e6e6';
    c.fillRect(18 + 60 * (typed % 1), 21 + Math.min(lines - 1, Math.floor(typed)) * 7 - 1, 2, 5);
  }
}

/** Two paddles playing pong in green phosphor. */
function pong(c: CanvasRenderingContext2D, t: number) {
  c.fillStyle = '#031006';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#5bff8a';
  for (let y = 4; y < H; y += 10) c.fillRect(W / 2 - 1, y, 2, 5);
  // The ball zigzags across; each paddle follows it with a little lag.
  const across = (t * 70) % (2 * (W - 24));
  const bx = 12 + (across < W - 24 ? across : 2 * (W - 24) - across);
  const down = (t * 47) % (2 * (H - 8));
  const by = 4 + (down < H - 8 ? down : 2 * (H - 8) - down);
  const follow = (x: number) => Math.max(2, Math.min(H - 22, by - 10 + Math.sin(t * 3 + x) * 6));
  c.fillRect(6, follow(0), 4, 20);
  c.fillRect(W - 10, follow(1), 4, 20);
  c.fillRect(bx, by, 4, 4);
  c.font = 'bold 12px monospace';
  c.textAlign = 'center';
  const score = Math.floor(t / 9);
  c.fillText(String(score % 10), W / 2 - 20, 16);
  c.fillText(String(Math.floor(score * 0.7) % 10), W / 2 + 20, 16);
  // Scanlines.
  c.fillStyle = 'rgba(0, 0, 0, 0.28)';
  for (let y = 0; y < H; y += 2) c.fillRect(0, y, W, 1);
}

/** Rows of little invaders marching, and a ship shooting back. */
function invaders(c: CanvasRenderingContext2D, t: number) {
  c.fillStyle = '#05030f';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#6b5fa8';
  for (let i = 0; i < 24; i++) c.fillRect((i * 37) % W, (i * 23 + Math.floor(t * 6)) % H, 1, 1);
  const march = Math.sin(t * 0.8) * 18;
  const step = Math.floor(t * 2) % 2;
  const colours = ['#ff5a8a', '#ffb547', '#7ee081'];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 7; col++) {
      const x = 30 + col * 15 + march;
      const y = 10 + row * 12;
      c.fillStyle = colours[row];
      c.fillRect(x, y, 9, 5);
      c.fillRect(x + 2 - step, y + 5, 2, 2);
      c.fillRect(x + 5 + step, y + 5, 2, 2);
      c.fillStyle = '#05030f';
      c.fillRect(x + 2, y + 1, 1, 1);
      c.fillRect(x + 6, y + 1, 1, 1);
    }
  }
  const ship = W / 2 + Math.sin(t * 1.3) * 50;
  c.fillStyle = '#5fc8ff';
  c.fillRect(ship - 6, 84, 12, 4);
  c.fillRect(ship - 1, 81, 2, 3);
  const shot = (t * 90) % 80;
  c.fillStyle = '#fff';
  c.fillRect(Math.round(W / 2 + Math.sin((t - shot / 90) * 1.3) * 50) - 1, 80 - shot, 2, 4);
}

/** A road rushing towards you, curving left and right. */
function racing(c: CanvasRenderingContext2D, t: number) {
  const sky = c.createLinearGradient(0, 0, 0, 44);
  sky.addColorStop(0, '#ff7a45');
  sky.addColorStop(1, '#ffd08a');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, 44);
  c.fillStyle = '#3d2a5a';
  for (let i = 0; i < 6; i++) {
    const x = ((i * 40 - t * 6) % 240 + 240) % 240 - 40;
    c.beginPath();
    c.moveTo(x, 44);
    c.lineTo(x + 20, 26 + (i % 3) * 4);
    c.lineTo(x + 40, 44);
    c.fill();
  }
  c.fillStyle = '#3f8a3a';
  c.fillRect(0, 44, W, H - 44);
  const bend = Math.sin(t * 0.7) * 40;
  for (let y = 44; y < H; y++) {
    const d = (y - 44) / (H - 44);
    const centre = W / 2 + bend * (1 - d) * (1 - d);
    const half = 6 + d * 70;
    const band = Math.floor((1 / (d + 0.05)) * 3 + t * 18) % 2;
    c.fillStyle = band ? '#5a5a62' : '#4e4e56';
    c.fillRect(centre - half, y, half * 2, 1);
    c.fillStyle = band ? '#ffffff' : '#d23b3b';
    c.fillRect(centre - half - 3 * d - 1, y, 3 * d + 1, 1);
    c.fillRect(centre + half, y, 3 * d + 1, 1);
    if (band) {
      c.fillStyle = '#f2f2f2';
      c.fillRect(centre - d * 1.5, y, d * 3 + 0.5, 1);
    }
  }
}

/** Catalogue pieces with a screen, so walk mode knows when one is near. */
export const SCREEN_ITEMS = new Set(['tvWall', 'tvWallLarge', 'tvUnit', 'laptop', 'monitor', 'gamingDesk', 'racingSim', 'arcade', 'retroPC', 'crtSetup']);
