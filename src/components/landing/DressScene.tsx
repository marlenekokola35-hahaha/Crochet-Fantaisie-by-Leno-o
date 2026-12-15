'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { SwashText } from '@/components/shop/SwashText';

/** Taille de la robe : hauteur de la robe ÷ hauteur de l'écran (plus grand = robe plus grande, plus rognée). */
const DRESS_HEIGHT_VS_SCREEN = 1.75;
/** Largeur de monde visible sur un écran étroit : ≈ la largeur de la robe vue de face, donc elle remplit la largeur d'un téléphone. */
const DRESS_WIDTH_ON_PHONE = 0.62;

/**
 * Robe 3D épinglée, avec le grand titre CENTRÉ au milieu de l'écran (15 déc. 2026). Pendant 200 % de la hauteur d'écran la scène reste fixe : la robe fait un tour
 * complet et la caméra descend le long de la robe en défilant, comme sur la vidéo de référence. Puis TOUTE la scène (robe + titre) monte avec le texte d'introduction
 * (les enfants), qui arrive juste en dessous : plus rien ne reste collé pendant que le texte monte.
 * Même rendu sur ordinateur et sur téléphone : la robe est plus grande que l'écran (elle remplit la largeur d'un téléphone).
 * Animation réduite : robe entière et immobile. Le défilement est fluidifié par Lenis sur ordinateur.
 */
export function DressScene({ children }: { children?: ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    const canvas = canvasRef.current;
    if (!section || !pin || !canvas) return undefined;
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
      pivot.scale.setScalar(2 / size.y); // la robe mesure 2 unités de haut, de y = -1 (franges) à y = +1 (tête du mannequin)
      scene.add(pivot);
      const widest = (2 * Math.hypot(size.x, size.z)) / size.y;

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const half = Math.tan((15 * Math.PI) / 180);
      const view = { yStart: 0, yEnd: 0 };

      const resize = () => {
        const { clientWidth, clientHeight } = canvas;
        renderer.setSize(clientWidth, clientHeight, false);
        const aspect = clientWidth / Math.max(clientHeight, 1);
        camera.aspect = aspect;
        // Hauteur du monde visible à l'écran. Animation réduite : la robe tient en entier, même en largeur pendant qu'elle tourne.
        const visible = reduced
          ? Math.max(2.5, (widest * 1.08) / aspect)
          : Math.max(2 / DRESS_HEIGHT_VS_SCREEN, DRESS_WIDTH_ON_PHONE / aspect);
        camera.position.z = visible / (2 * half);
        if (reduced) {
          view.yStart = 0.05 * visible; // robe entière, un peu plus basse que le centre
          view.yEnd = view.yStart;
        } else {
          view.yStart = 1 - 0.38 * visible; // haut de la robe à 12 % sous le bord haut de l'écran
          view.yEnd = -1 + 0.44 * visible; // bas des franges à 6 % au-dessus du bord bas
        }
        camera.updateProjectionMatrix();
      };
      const sizes = new ResizeObserver(resize);
      sizes.observe(canvas);
      resize();

      let shown = 0;
      let frame = 0;
      const loop = () => {
        frame = window.requestAnimationFrame(loop);
        const rect = pin.getBoundingClientRect(); // la zone où la scène est épinglée (le texte d'introduction vient après)
        if (rect.bottom < 0 || rect.top > window.innerHeight) return;
        const progress = Math.min(Math.max(-rect.top / Math.max(rect.height - window.innerHeight, 1), 0), 1);
        shown += ((reduced ? 0 : progress) - shown) * 0.12;
        pivot.rotation.y = shown * Math.PI * 2; // un tour complet pendant que la scène est épinglée
        camera.position.y = view.yStart + (view.yEnd - view.yStart) * shown;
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
      <div ref={pinRef} className="intro3d__pin">
        <div className="intro3d__stage">
          <canvas ref={canvasRef} className="intro3d__canvas" role="img" aria-label="Robe verte en crochet, en 3D" />
          <h2 id="intro3d-title" className="intro3d__title">
            {/* Deux lettres en calligraphie (13 déc. 2026), comme les autres titres du site : le « a » d'élégance et le « l » de maille. */}
            <SwashText text="L’élég{a}nce prend forme, " />
            <em>maille après</em> <SwashText text="mai{l}le" />
          </h2>
        </div>
      </div>
      {children}
    </section>
  );
}
