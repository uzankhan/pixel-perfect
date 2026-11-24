import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { palette } from '../palette';

export function facadeTexture(type: number) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new CanvasTexture(canvas);
  ctx.fillStyle = type === 3 ? palette.brick : palette.concrete; ctx.fillRect(0, 0, 512, 1024);
  const cols = type === 3 ? 8 : 12, rows = 42;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const light = Math.sin(row * 82 + col * 42) > .5;
      ctx.fillStyle = light ? palette.glass : palette.glassDark;
      const gap = type === 3 ? 13 : 3;
      ctx.fillRect(col * 512 / cols + gap, row * 1024 / rows + 3, 512 / cols - gap * 1.5, 1024 / rows - 5);
      if (type !== 3) {
        ctx.fillStyle = palette.ambient; ctx.globalAlpha = .22;
        ctx.fillRect(col * 512 / cols + gap, row * 1024 / rows + 3, 512 / cols - gap * 1.5, 3);
        ctx.globalAlpha = 1;
      }
    }
  }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  return texture;
}
export function roadTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new CanvasTexture(canvas);
  ctx.fillStyle = palette.road; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3500; i++) {
    ctx.globalAlpha = .07; ctx.fillStyle = i % 2 ? palette.white : palette.black;
    ctx.fillRect((i * 137.4) % 512, (i * 63.8) % 512, 2, 2);
  }
  ctx.globalAlpha = 1;
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping; texture.repeat.set(80, 80); return texture;
}
export function emblemTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = palette.white; ctx.strokeStyle = palette.white; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(64, 67, 10, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(64, 38, 8, 0, Math.PI * 2); ctx.fill();
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(64 + direction * 8, 48 + i * 10);
        ctx.lineTo(64 + direction * (27 + i * 2), 32 + i * 15);
        ctx.lineTo(64 + direction * (39 + i * 2), 10 + i * 31); ctx.stroke();
      }
    }
  }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace; return texture;
}