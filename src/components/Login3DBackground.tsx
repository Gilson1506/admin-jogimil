import { useEffect, useRef } from 'react';

interface Login3DBackgroundProps {
  isDark: boolean;
}

/**
 * Fundo 3D interativo em Canvas (rede neural + poliedro 3D rotativo com paralaxe de rato).
 */
export function Login3DBackground({ isDark }: Login3DBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || 600;
      height = rect.height || 600;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetMouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      targetMouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Gerar pontos 3D em esfera de Fibonacci (partículas) + anéis orbitais
    const PARTICLE_COUNT = 72;
    const particles: Array<{ x: number; y: number; z: number; size: number }> = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const y = 1 - (i / (PARTICLE_COUNT - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const radius = 210 + (i % 3) * 38;
      particles.push({
        x: Math.cos(theta) * r * radius,
        y: y * radius,
        z: Math.sin(theta) * r * radius,
        size: 1.3 + (i % 4) * 0.45,
      });
    }

    // Vértices de um icosaedro 3D central
    const t = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ];
    const icoScale = 125;
    const icoVerts = rawVerts.map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return { x: (x / len) * icoScale, y: (y / len) * icoScale, z: (z / len) * icoScale };
    });
    const icoEdges: Array<[number, number]> = [
      [0, 11], [0, 5], [0, 1], [0, 7], [0, 10],
      [1, 5], [5, 11], [11, 10], [10, 7], [7, 1],
      [3, 9], [3, 4], [3, 2], [3, 6], [3, 8],
      [4, 9], [2, 4], [6, 2], [8, 6], [9, 8],
      [4, 5], [9, 5], [2, 11], [6, 10], [8, 7],
      [1, 9], [5, 4], [11, 2], [10, 6], [7, 8],
    ];

    const project = (x: number, y: number, z: number, rx: number, ry: number, cx: number, cy: number) => {
      // Rotação Y
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      // Rotação X
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const fov = 560;
      const scale = fov / (fov + z2 + 120);
      return {
        sx: cx + x1 * scale,
        sy: cy + y2 * scale,
        z: z2,
        scale,
      };
    };

    let angleY = 0;
    let angleX = 0.28;

    const render = () => {
      mouseX += (targetMouseX - mouseX) * 0.05;
      mouseY += (targetMouseY - mouseY) * 0.05;
      angleY += 0.0042;
      angleX += 0.0018;

      const rx = angleX + mouseY * 0.25;
      const ry = angleY + mouseX * 0.35;

      ctx.clearRect(0, 0, width, height);

      // Centro ligeiramente deslocado para a direita para equilibrar com a tipografia à esquerda
      const cx = width * 0.62;
      const cy = height * 0.48;

      // Halo radial subtil
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.55);
      if (isDark) {
        glow.addColorStop(0, 'rgba(37, 117, 252, 0.22)');
        glow.addColorStop(0.5, 'rgba(59, 130, 246, 0.06)');
        glow.addColorStop(1, 'rgba(12, 13, 16, 0)');
      } else {
        glow.addColorStop(0, 'rgba(0, 92, 230, 0.14)');
        glow.addColorStop(0.5, 'rgba(59, 130, 246, 0.05)');
        glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Projetar partículas 3D
      const projected = particles.map((p) => ({
        ...project(p.x, p.y, p.z, rx * 0.7, ry * 0.7, cx, cy),
        size: p.size,
      }));

      // Ligações 3D próximas
      const maxDist = 115;
      for (let i = 0; i < projected.length; i++) {
        for (let j = i + 1; j < projected.length; j++) {
          const dx = projected[i].sx - projected[j].sx;
          const dy = projected[i].sy - projected[j].sy;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (isDark ? 0.22 : 0.16);
            ctx.strokeStyle = isDark
              ? `rgba(96, 165, 250, ${alpha.toFixed(3)})`
              : `rgba(0, 92, 230, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(projected[i].sx, projected[i].sy);
            ctx.lineTo(projected[j].sx, projected[j].sy);
            ctx.stroke();
          }
        }
      }

      // Desenhar partículas
      for (const p of projected) {
        const depthAlpha = Math.max(0.15, Math.min(0.85, p.scale * 0.8));
        ctx.fillStyle = isDark
          ? `rgba(147, 197, 253, ${depthAlpha.toFixed(3)})`
          : `rgba(0, 92, 230, ${(depthAlpha * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.size * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Projetar e desenhar icosaedro 3D wireframe central
      const projIco = icoVerts.map((v) => project(v.x, v.y, v.z, rx, ry, cx, cy));
      for (const [a, b] of icoEdges) {
        const va = projIco[a];
        const vb = projIco[b];
        const avgScale = (va.scale + vb.scale) * 0.5;
        const alpha = Math.max(0.12, Math.min(0.55, avgScale * 0.45));
        ctx.strokeStyle = isDark
          ? `rgba(59, 130, 246, ${alpha.toFixed(3)})`
          : `rgba(0, 92, 230, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(va.sx, va.sy);
        ctx.lineTo(vb.sx, vb.sy);
        ctx.stroke();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
