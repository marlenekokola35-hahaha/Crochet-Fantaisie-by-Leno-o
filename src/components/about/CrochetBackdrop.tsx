'use client';

import { useEffect, useRef } from 'react';

/** Nombre de tours du crochet entre le haut et le bas de la page. */
const TURNS = 2;

/**
 * Crochet 3D en fond de la page « À propos » (15 déc. 2026). Il reste à l'écran pendant toute la lecture et tournoie avec le défilement.
 * La couche s'arrête avec la page : elle ne passe jamais sur le pied de page. Animation réduite : crochet immobile.
 * Sans WebGL ou sans modèle, la page reste lisible, simplement sans fond.
 */
export function CrochetBackdrop() {
  const layerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    if (!layer || !canvas) return undefined;
    let cancelled = false;
    let dispose = () => {};

    const start = async () => {
      const THREE = await import('three');
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      const { RoomEnvironment } = await import('three/examples/jsm/environments/RoomEnvironment.js');
      const gltf = await new GLTFLoader().loadAsync('/models/crochet-vert.glb');
      if (cancelled) return;

      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const scene = new THREE.Scene();
      // Environnement de studio : sans lui, la pointe en métal serait noire.
      const pmrem = new THREE.PMREMGenerator(renderer);
      const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = environment.texture;
      const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

      const box = new THREE.Box3().setFromObject(gltf.scene);
      gltf.scene.position.sub(box.getCenter(new THREE.Vector3()));
      const face = new THREE.Group();
      face.add(gltf.scene);
      face.rotation.y = Math.PI / 2; // le modèle est de profil : on le présente de face
      const pivot = new THREE.Group();
      pivot.add(face);
      scene.add(pivot);

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const half = Math.tan((15 * Math.PI) / 180);
      let dirty = true;

      const resize = () => {
        const { clientWidth, clientHeight } = canvas;
        renderer.setSize(clientWidth, clientHeight, false);
        camera.aspect = clientWidth / Math.max(clientHeight, 1);
        // Grand écran : le crochet occupe ≈ 85 % de la hauteur. Téléphone : il remplit la largeur.
        camera.position.z = Math.max(1.15, 1.08 / camera.aspect) / (2 * half);
        camera.updateProjectionMatrix();
        dirty = true;
      };
      const sizes = new ResizeObserver(resize);
      sizes.observe(canvas);
      resize();

      let shown = 0;
      let frame = 0;
      const loop = () => {
        frame = window.requestAnimationFrame(loop);
        const rect = layer.getBoundingClientRect();
        const progress = Math.min(Math.max(-rect.top / Math.max(rect.height - window.innerHeight, 1), 0), 1);
        const gap = (reduced ? 0 : progress) - shown;
        if (!dirty && Math.abs(gap) < 0.0002) return; // rien ne bouge : on ne redessine pas
        shown += gap * 0.1;
        dirty = false;
        pivot.rotation.y = shown * Math.PI * 2 * TURNS;
        pivot.rotation.z = Math.sin(shown * Math.PI * 2) * 0.35;
        renderer.render(scene, camera);
      };
      loop();
      dispose = () => {
        window.cancelAnimationFrame(frame);
        sizes.disconnect();
        environment.dispose();
        pmrem.dispose();
        renderer.dispose();
      };
    };

    void start().catch((error) => console.warn('Crochet 3D indisponible', error));
    return () => {
      cancelled = true;
      dispose();
    };
  }, []);

  return (
    <div ref={layerRef} className="apropos__bg" aria-hidden="true">
      <canvas ref={canvasRef} className="apropos__canvas" />
    </div>
  );
}
