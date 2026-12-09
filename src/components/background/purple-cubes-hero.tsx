"use client";

import React, { useEffect, useRef } from "react";

interface CubeNode {
  x: number;
  y: number;
  z: number;
  size: number;
  rotX: number;
  rotY: number;
  speedX: number;
  speedY: number;
  floatPhase: number;
  alpha: number;
}

export function PurpleCubesHero() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const canvas = document.createElement("canvas");
    canvas.className = "w-full h-full block";
    canvas.setAttribute("aria-hidden", "true");
    container.innerHTML = "";
    container.appendChild(canvas);

    let disposed = false;
    let rafId = 0;

    // Try Three.js WebGL 3D floating cubes; gracefully fall back to 2D isometric cube canvas if WebGL is unavailable.
    const initScene = async () => {
      try {
        const THREE = await import("three");
        if (disposed) return;

        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || 680;
        const isMobile = width < 768;
        const renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(isMobile ? 54 : 48, width / height, 0.1, 100);
        camera.position.set(0, 0, isMobile ? 16 : 14);

        const ambient = new THREE.AmbientLight(0x8b5cf6, 1.4);
        scene.add(ambient);

        const pointPurple = new THREE.PointLight(0xa855f7, 45, 40);
        pointPurple.position.set(5, 6, 8);
        scene.add(pointPurple);

        const pointViolet = new THREE.PointLight(0x6d28d9, 36, 40);
        pointViolet.position.set(-7, -4, 6);
        scene.add(pointViolet);

        const specs = [
          { x: -6.2, y: 2.3, z: -2.0, s: 1.55, speed: 0.32 },
          { x: 6.1, y: 2.0, z: -1.6, s: 1.85, speed: 0.25 },
          { x: -4.6, y: -2.6, z: -1.0, s: 1.3, speed: 0.4 },
          { x: 5.0, y: -2.4, z: -2.5, s: 1.45, speed: 0.28 },
          { x: 0.2, y: 3.6, z: -4.2, s: 2.1, speed: 0.18 },
          { x: -8.3, y: -0.4, z: -4.8, s: 2.2, speed: 0.22 },
          { x: 8.1, y: -0.3, z: -4.4, s: 1.95, speed: 0.24 },
          { x: -2.2, y: -3.7, z: -3.5, s: 1.1, speed: 0.36 },
          { x: 2.6, y: 3.1, z: -3.8, s: 1.05, speed: 0.34 },
        ];

        const cubes: Array<{
          group: InstanceType<typeof THREE.Group>;
          baseY: number;
          phase: number;
          speed: number;
          specX: number;
        }> = [];

        const boxBodyMat = new THREE.MeshStandardMaterial({
          color: 0x160a2e,
          emissive: 0x3b0764,
          emissiveIntensity: isMobile ? 0.55 : 0.75,
          roughness: 0.28,
          metalness: 0.65,
          transparent: true,
          opacity: isMobile ? 0.42 : 0.72,
        });

        const edgeMat = new THREE.LineBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: isMobile ? 0.45 : 0.78,
        });

        specs.forEach((spec, idx) => {
          const scaleFactor = isMobile ? 0.58 : 1;
          const xFactor = isMobile ? 0.42 : 1;
          const group = new THREE.Group();
          const geom = new THREE.BoxGeometry(spec.s * scaleFactor, spec.s * scaleFactor, spec.s * scaleFactor);
          const mesh = new THREE.Mesh(geom, boxBodyMat);
          const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom), edgeMat);
          group.add(mesh);
          group.add(edges);
          group.position.set(spec.x * xFactor, spec.y, spec.z);
          group.rotation.set(idx * 0.5, idx * 0.8, idx * 0.3);
          scene.add(group);
          cubes.push({ group, baseY: spec.y, phase: idx * 0.9, speed: spec.speed, specX: spec.x });
        });

        const onResize = () => {
          if (!container || disposed) return;
          const w = container.clientWidth || window.innerWidth;
          const h = container.clientHeight || 680;
          const mob = w < 768;
          camera.fov = mob ? 54 : 48;
          camera.position.z = mob ? 16 : 14;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          boxBodyMat.opacity = mob ? 0.42 : 0.72;
          edgeMat.opacity = mob ? 0.45 : 0.78;
          cubes.forEach((c) => {
            c.group.position.x = c.specX * (mob ? 0.42 : 1);
            const s = mob ? 0.58 : 1;
            c.group.scale.set(s, s, s);
          });
          renderer.setSize(w, h, false);
        };
        window.addEventListener("resize", onResize);

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const start = performance.now();

        const renderFrame = (now: number) => {
          if (disposed) return;
          const t = (now - start) * 0.001;
          cubes.forEach((item) => {
            if (!reducedMotion) {
              item.group.rotation.x += 0.003 * item.speed * 2;
              item.group.rotation.y += 0.004 * item.speed * 2;
              item.group.position.y = item.baseY + Math.sin(t * 0.9 + item.phase) * 0.32;
            }
          });
          renderer.render(scene, camera);
          if (!reducedMotion) {
            rafId = requestAnimationFrame(renderFrame);
          }
        };

        rafId = requestAnimationFrame(renderFrame);

        return () => {
          window.removeEventListener("resize", onResize);
          renderer.dispose();
        };
      } catch {
        // 2D perspective cube backdrop fallback when WebGL is unavailable
        if (disposed) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const cubes: CubeNode[] = [
          { x: 0.14, y: 0.28, z: 1, size: 68, rotX: 0.3, rotY: 0.6, speedX: 0.008, speedY: 0.01, floatPhase: 0.2, alpha: 0.55 },
          { x: 0.85, y: 0.24, z: 1, size: 78, rotX: 0.5, rotY: 1.1, speedX: 0.006, speedY: 0.009, floatPhase: 1.4, alpha: 0.55 },
          { x: 0.2, y: 0.78, z: 1, size: 54, rotX: 0.7, rotY: 0.4, speedX: 0.009, speedY: 0.007, floatPhase: 2.3, alpha: 0.45 },
          { x: 0.8, y: 0.76, z: 1, size: 62, rotX: 0.2, rotY: 0.9, speedX: 0.007, speedY: 0.008, floatPhase: 3.1, alpha: 0.5 },
          { x: 0.5, y: 0.16, z: 1, size: 46, rotX: 0.8, rotY: 0.2, speedX: 0.006, speedY: 0.008, floatPhase: 0.8, alpha: 0.38 },
        ];

        const drawFallback = (now: number) => {
          if (disposed || !container) return;
          const w = container.clientWidth || 1280;
          const h = container.clientHeight || 680;
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
          }
          ctx.clearRect(0, 0, w, h);
          const t = now * 0.001;

          cubes.forEach((c) => {
            const mob = w < 768;
            const cx = c.x * w;
            const cy = c.y * h + Math.sin(t + c.floatPhase) * (mob ? 6 : 10);
            const s = mob ? c.size * 0.54 : c.size;
            const a = mob ? c.alpha * 0.62 : c.alpha;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.sin(t * 0.4 + c.floatPhase) * 0.25);
            ctx.fillStyle = `rgba(38, 16, 74, ${a * 0.65})`;
            ctx.strokeStyle = `rgba(192, 132, 252, ${a})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.rect(-s / 2, -s / 2, s, s);
            ctx.fill();
            ctx.stroke();
            ctx.strokeRect(-s / 2 + 12, -s / 2 - 12, s, s);
            ctx.restore();
          });

          rafId = requestAnimationFrame(drawFallback);
        };
        rafId = requestAnimationFrame(drawFallback);
      }
    };

    let cleanupThree: (() => void) | undefined;
    initScene().then((fn) => {
      cleanupThree = fn;
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (cleanupThree) cleanupThree();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="global-purple-bg"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#05030a]"
    >
      {/* Stationary Neon Purple Radial Auras */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 50% 25%, rgba(147, 51, 234, 0.30) 0%, rgba(88, 28, 135, 0.16) 42%, rgba(5, 3, 10, 0.96) 80%), radial-gradient(ellipse 55% 45% at 85% 75%, rgba(126, 34, 206, 0.14) 0%, transparent 70%), radial-gradient(ellipse 55% 45% at 15% 75%, rgba(109, 40, 217, 0.12) 0%, transparent 70%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(168, 85, 247, 0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(168, 85, 247, 0.22) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
        }}
      />
      <div ref={containerRef} className="absolute inset-0 w-full h-full opacity-90" />
    </div>
  );
}
