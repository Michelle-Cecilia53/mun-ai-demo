"use client";

import { useEffect, useRef, useState } from "react";
import {
  createGlobeSurface,
  createGlobeNetwork,
} from "@/components/globe-surface";

export function HeroGlobe() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const base = process.env.NEXT_PUBLIC_DEMO_BASE ?? "";

  useEffect(() => {
    const host = hostRef.current!;
    const abort = new AbortController();
    let disposed = false;
    let release: (() => void) | undefined;

    async function setup() {
      const [three, images] = await Promise.all([
        import("three"),
        Promise.all(
          [
            "earth_atmos_2048.jpg",
            "earth_normal_2048.jpg",
            "earth_specular_2048.jpg",
          ].map(async (name) => {
            const response = await fetch(`${base}/images/${name}`, {
              signal: abort.signal,
            });
            if (!response.ok) throw new Error("Globe texture unavailable");
            return createImageBitmap(await response.blob());
          }),
        ),
      ]);
      if (disposed) {
        images.forEach((image) => image.close());
        return;
      }

      const renderer = new three.WebGLRenderer({
        alpha: true,
        antialias: true,
      });
      const scene = new three.Scene();
      const camera = new three.PerspectiveCamera(43, 1, 0.1, 20);
      camera.position.z = 3.3;
      const { map: texture, normalMap } = createGlobeSurface(three, images);
      images.forEach((image) => image.close());
      const geometry = new three.SphereGeometry(1, 96, 64);
      const material = new three.MeshPhongMaterial({
        map: texture,
        normalMap,
        normalScale: new three.Vector2(0.65, 0.65),
        shininess: 24,
        specular: new three.Color("#14252b"),
      });
      const globe = new three.Group();
      const axis = new three.Group();
      axis.rotation.z = -0.14;
      axis.rotation.x = 0.12;
      axis.add(globe);
      scene.add(axis);
      globe.add(new three.Mesh(geometry, material));
      globe.rotation.y = -Math.PI / 2 + 0.3;

      scene.add(new three.AmbientLight("#b8c9da", 1.35));
      const sunlight = new three.DirectionalLight("#fff0d0", 2.4);
      sunlight.position.set(-3, 3, 4);
      scene.add(sunlight);
      const rim = new three.DirectionalLight("#4b9dba", 1.3);
      rim.position.set(3, -1, -2);
      scene.add(rim);

      const network = createGlobeNetwork(three);
      globe.add(network.network);

      host.appendChild(renderer.domElement);
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let inView = true;
      let frame = 0;
      let previous = 0;
      function draw(time: number) {
        frame = 0;
        if (disposed || !inView || document.hidden) {
          previous = 0;
          return;
        }
        if (!motion.matches && previous) {
          globe.rotation.y +=
            (Math.min((time - previous) / 1000, 0.1) * Math.PI * 2) / 120;
        }
        previous = time;
        renderer.render(scene, camera);
        if (!motion.matches) frame = requestAnimationFrame(draw);
      }
      function resume() {
        cancelAnimationFrame(frame);
        previous = 0;
        frame = requestAnimationFrame(draw);
      }
      const resize = new ResizeObserver(() => {
        const { width, height } = host.getBoundingClientRect();
        if (!width || !height) return;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        resume();
      });
      const visibility = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        resume();
      });
      const onContextLost = (event: Event) => {
        event.preventDefault();
        setReady(false);
      };
      const onContextRestored = () => {
        setReady(true);
        resume();
      };
      renderer.domElement.addEventListener("webglcontextlost", onContextLost);
      renderer.domElement.addEventListener(
        "webglcontextrestored",
        onContextRestored,
      );
      document.addEventListener("visibilitychange", resume);
      motion.addEventListener("change", resume);
      resize.observe(host);
      visibility.observe(host);
      release = () => {
        cancelAnimationFrame(frame);
        resize.disconnect();
        visibility.disconnect();
        document.removeEventListener("visibilitychange", resume);
        motion.removeEventListener("change", resume);
        renderer.domElement.removeEventListener(
          "webglcontextlost",
          onContextLost,
        );
        renderer.domElement.removeEventListener(
          "webglcontextrestored",
          onContextRestored,
        );
        geometry.dispose();
        material.dispose();
        texture.dispose();
        normalMap.dispose();
        network.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
      const { width, height } = host.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      setReady(true);
      resume();
    }
    setup().catch(() => {
      if (!disposed) {
        release?.();
        setReady(false);
      }
    });
    return () => {
      disposed = true;
      abort.abort();
      release?.();
    };
  }, [base]);

  return (
    <div className="hero-globe" data-ready={ready}>
      <img
        className="hero-globe-fallback"
        src={`${base}/images/diplomatic-globe.png`}
        alt=""
      />
      <div className="hero-globe-canvas" ref={hostRef} />
    </div>
  );
}
