'use client';

import { useEffect, useRef } from 'react';

/** Grand titre + robe 3D épinglée : elle fait un tour complet pendant le défilement (fluidifié par Lenis sur ordinateur). */
export function DressScene() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return undefined;
    let cancelled = false;
    let dispose = () => {};

    const start = async () => {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
      const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/models/robe-verte.glb');
      if (cancelled) return;

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
      const sun = new THREE.DirectionalLight(0xffffff, 1.8);
      sun.position.set(2, 3, 4);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x556655, 2.2), sun);

      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      gltf.scene.position.sub(box.getCenter(new THREE.Vector3()));
      const pivot = new THREE.Group();
      pivot.add(gltf.scene);
      pivot.scale.setScalar(2 / size.y);
      scene.add(pivot);
      const widest = (2 * Math.hypot(size.x, size.z)) / size.y;

      const resize = () => {
        const { clientWidth, clientHeight } = canvas;
        renderer.setSize(clientWidth, clientHeight, false);
        camera.aspect = clientWidth / Math.max(clientHeight, 1);
        const half = Math.tan((15 * Math.PI) / 180);
        camera.position.z = Math.max(1 / half, widest / 2 / (half * camera.aspect)) * 1.1;
        camera.updateProjectionMatrix();
      };
      const sizes = new ResizeObserver(resize);
      sizes.observe(canvas);
      resize();

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let frame = 0;
      const loop = () => {
        frame = window.requestAnimationFrame(loop);
        const rect = section.getBoundingClientRect();
        if (rect.bottom < 0 || rect.top > window.innerHeight) return;
        const progress = Math.min(Math.max(-rect.top / Math.max(rect.height - window.innerHeight, 1), 0), 1);
        const target = reduced ? 0 : progress * Math.PI * 2;
        pivot.rotation.y += (target - pivot.rotation.y) * 0.12;
        renderer.render(scene, camera);
      };
      loop();
      dispose = () => {
        window.cancelAnimationFrame(frame);
        sizes.disconnect();
        renderer.dispose();
      };
    };

    const near = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      near.disconnect();
      void start().catch((error) => console.warn('Robe 3D indisponible', error));
    }, { rootMargin: '600px' });
    near.observe(section);
    return () => {
      cancelled = true;
      near.disconnect();
      dispose();
    };
  }, []);

  return (
    <section ref={sectionRef} className="intro3d" aria-labelledby="intro3d-title">
      <div className="intro3d__stage">
        <h2 id="intro3d-title" className="intro3d__title">
          L’élégance prend forme, <em>maille après</em> maille
        </h2>
        <canvas ref={canvasRef} className="intro3d__canvas" role="img" aria-label="Robe verte en crochet, en 3D" />
      </div>
    </section>
  );
}
