/**
 * The football pitch floor finish. Unlike the other finishes it is not a
 * repeating pattern: each room gets one pitch drawn to fit it, with its long
 * side along the room's longer side.
 */
import * as THREE from 'three';
import type { Vec2 } from '../model/types';

export const PITCH_FLOOR = 'pitchPaint';

const GRASS = ['#3f8a46', '#4a9a52'];
const cache = new Map<string, THREE.MeshStandardMaterial>();

/** Draw a pitch `L` long and `W` wide (pixels) at the origin, its markings in `line` wide strokes. */
export function drawPitch(g: CanvasRenderingContext2D, L: number, W: number, metres: number) {
  const n = Math.max(4, Math.round(metres / 1.4));
  for (let i = 0; i < n; i++) {
    g.fillStyle = GRASS[i % 2];
    g.fillRect((L * i) / n, 0, L / n + 1, W);
  }
  const margin = Math.min(L, W) * 0.05;
  const l = L - 2 * margin;
  const w = W - 2 * margin;
  g.save();
  g.translate(margin, margin);
  g.strokeStyle = g.fillStyle = '#f4f3ef';
  g.lineWidth = Math.max(2, Math.min(L, W) * 0.012);
  g.strokeRect(0, 0, l, w);
  g.beginPath();
  g.moveTo(l / 2, 0);
  g.lineTo(l / 2, w);
  g.stroke();
  const dot = (x: number, y: number) => {
    g.beginPath();
    g.arc(x, y, g.lineWidth * 1.3, 0, Math.PI * 2);
    g.fill();
  };
  g.beginPath();
  g.arc(l / 2, w / 2, w * 0.13, 0, Math.PI * 2);
  g.stroke();
  dot(l / 2, w / 2);
  for (const end of [0, l]) {
    const s = end === 0 ? 1 : -1;
    for (const [depth, width] of [[l * 0.16, w * 0.6], [l * 0.055, w * 0.27]]) g.strokeRect(Math.min(end, end + s * depth), (w - width) / 2, depth, width);
    dot(end + s * l * 0.105, w / 2);
    // The arc at the edge of the penalty area.
    g.beginPath();
    const a = Math.acos(Math.min(1, (l * 0.055) / (w * 0.13)));
    g.arc(end + s * l * 0.105, w / 2, w * 0.13, s > 0 ? -a : Math.PI - a, s > 0 ? a : Math.PI + a);
    g.stroke();
    for (const y of [0, w]) {
      g.beginPath();
      g.arc(end, y, w * 0.03, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.restore();
}

/** The pitch material for a room, mapped onto its bounding box in plan metres. */
export function pitchFloor(polygon: Vec2[]): THREE.MeshStandardMaterial {
  const xs = polygon.map((p) => p.x);
  const ys = polygon.map((p) => p.y);
  const [minX, minY] = [Math.min(...xs), Math.min(...ys)];
  const w = Math.max(...xs) - minX;
  const d = Math.max(...ys) - minY;
  const key = [minX, minY, w, d].map((n) => n.toFixed(2)).join();
  let m = cache.get(key);
  if (m) return m;
  const long = Math.max(w, d);
  const ppm = Math.min(128, 2048 / long);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(8, Math.round(w * ppm));
  canvas.height = Math.max(8, Math.round(d * ppm));
  const g = canvas.getContext('2d')!;
  // The corner arcs and the outline sit a little in from the walls.
  if (w >= d) drawPitch(g, canvas.width, canvas.height, long);
  else {
    g.translate(canvas.width, 0);
    g.rotate(Math.PI / 2);
    drawPitch(g, canvas.height, canvas.width, long);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.repeat.set(1 / w, 1 / d);
  map.offset.set(-minX / w, -minY / d);
  m = new THREE.MeshStandardMaterial({ map, roughness: 0.75 });
  cache.set(key, m);
  return m;
}
