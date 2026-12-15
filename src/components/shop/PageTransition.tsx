'use client';

import { gsap } from 'gsap';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { LOADER_EXIT_EVENT, hasSeenIntro } from '@/lib/shop/loader';
import { prefersReducedMotion } from '@/lib/shop/motion';

/**
 * Transition entre les pages : « Transition de page SVG stroke (ralentie) » (transition_deux.html).
 * Deux grands traits (or, puis vert) se dessinent par-dessus la page, la page change derrière, puis les traits se retirent.
 *
 * Réglages du fichier d'origine, repris tels quels : 1,65 s par mouvement, décalage de 0,14 s entre les deux traits,
 * épaisseur 850 quand le trait recouvre l'écran, 200 quand il est retiré. Tout est dans `TIMING` ci-dessous.
 *
 * Ordre (13 déc. 2026) : les traits couvrent d'abord l'écran, PUIS la navigation démarre ; ils se retirent quand la nouvelle page est affichée.
 * La page est préchargée pendant le dessin pour limiter l'attente. Filet de sécurité si la page n'arrive pas.
 *
 * Sont laissés au navigateur, sans animation : ctrl/cmd/maj + clic, nouvel onglet, téléchargement, lien externe,
 * simple ancre ou changement de modal sur la même page, `data-no-transition`, et « réduire les animations ».
 *
 * OUVERTURE DU SITE (15 déc. 2026) : à chaque chargement de page (première visite, actualisation, lien partagé), les traits couvrent déjà l'écran dans le HTML
 * du serveur (classe `is-opening` : aucun clignotement), puis se retirent pour ouvrir le site.
 *  - Première visite de la session : le loader (FirstLoadLoader) passe devant, quitte l'écran, et les traits se retirent derrière lui (événement `cf:loader-exit`).
 *  - Actualisation ou visite suivante : pas de loader, les traits se retirent dès que la page est affichée.
 *  - « Réduire les animations » : aucune ouverture. Sans JavaScript, ou si rien ne se passe : un filet de sécurité CSS retire le calque (ui.css).
 */
export const TIMING = {
  /** Durée du dessin (couvrir) et du retrait (découvrir), pour chaque trait. */
  duration: 1.65,
  /** Décalage entre le premier et le second trait. */
  stagger: 0.14,
  ease: 'power2.inOut',
  /** Épaisseur du trait quand il couvre l'écran / quand il est retiré (unités du viewBox). */
  strokeCovered: 850,
  strokeRevealed: 200,
  /** Si la nouvelle page n'est pas arrivée ce nombre de millisecondes après la fin du dessin, on découvre quand même. */
  arrivalTimeoutMs: 4000,
  /** Laisse à la nouvelle page le temps de peindre son premier écran avant de retirer les traits. */
  paintDelayMs: 80,
  /** Ouverture : si le loader n'a jamais annoncé sa sortie (il a un filet de sécurité de 8 s), on ouvre quand même après ce délai. */
  openingWaitMs: 9000,
} as const;

/** Événement navigateur qui demande la fermeture du menu mobile (la transition le déclenche avant de recouvrir l'écran). */
export const CLOSE_MENU_EVENT = 'cf:close-menu';

const PATH_ONE =
  'M227.549 1818.76C227.549 1818.76 406.016 2207.75 569.049 2130.26C843.431 1999.85 -264.104 1002.3 227.549 876.262C552.918 792.849 773.647 2456.11 1342.05 2130.26C1885.43 1818.76 14.9644 455.772 760.548 137.262C1342.05 -111.152 1663.5 2266.35 2209.55 1972.76C2755.6 1679.18 1536.63 384.467 1826.55 137.262C2013.5 -22.1463 2209.55 381.262 2209.55 381.262';
const PATH_TWO =
  'M1661.28 2255.51C1661.28 2255.51 2311.09 1960.37 2111.78 1817.01C1944.47 1696.67 718.456 2870.17 499.781 2255.51C308.969 1719.17 2457.51 1613.83 2111.78 963.512C1766.05 313.198 427.949 2195.17 132.281 1455.51C-155.219 736.292 2014.78 891.514 1708.78 252.012C1437.81 -314.29 369.471 909.169 132.281 566.512C18.1772 401.672 244.781 193.012 244.781 193.012';

/** Lien à intercepter : clic simple, même site, autre page. Renvoie null pour tout ce qui doit rester à la charge du navigateur. */
export function shouldIntercept(event: MouseEvent, currentHref: string): HTMLAnchorElement | null {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!anchor || anchor.hasAttribute('download') || anchor.hasAttribute('data-no-transition')) return null;
  if (anchor.target && anchor.target !== '_self') return null;
  const here = new URL(currentHref);
  const url = new URL(anchor.href, here);
  if (url.origin !== here.origin) return null;
  if (url.pathname === here.pathname) return null; // ancre, modal ou paramètres : même page
  return anchor;
}

export function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();
  const overlayRef = useRef<HTMLDivElement>(null);
  const pathsRef = useRef<SVGPathElement[]>([]);
  const lengths = useRef<number[]>([]);
  const busy = useRef(false);
  const startedFrom = useRef<string | null>(null);
  const coverDone = useRef(false);
  const arrived = useRef(false);
  const timers = useRef<number[]>([]);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  const clearTimers = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  const reveal = () => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    clearTimers();
    overlay.classList.remove('is-covering', 'is-opening');
    timeline.current?.kill();
    const tl = gsap.timeline({
      onComplete: () => {
        overlay.style.visibility = 'hidden';
        busy.current = false;
        coverDone.current = false;
        arrived.current = false;
        startedFrom.current = null;
      },
    });
    pathsRef.current.forEach((path, index) => {
      tl.to(path, { strokeDashoffset: lengths.current[index] ?? 0, attr: { 'stroke-width': TIMING.strokeRevealed }, duration: TIMING.duration, ease: TIMING.ease }, index * TIMING.stagger);
    });
    timeline.current = tl;
  };

  const maybeReveal = () => {
    if (!busy.current || !coverDone.current || !arrived.current) return;
    timers.current.push(window.setTimeout(reveal, TIMING.paintDelayMs));
  };

  // La nouvelle page est affichée (l'adresse a changé depuis le clic).
  useEffect(() => {
    if (busy.current && startedFrom.current !== null && pathname !== startedFrom.current) {
      arrived.current = true;
      maybeReveal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return undefined;
    pathsRef.current = Array.from(overlay.querySelectorAll('path'));
    // Longueurs mesurées une fois : le trait est « retiré » quand le décalage vaut sa longueur.
    lengths.current = pathsRef.current.map((path) => path.getTotalLength());
    // Ouverture du site : les traits partent de l'état « écran couvert » (celui du HTML du serveur) ; sinon, de l'état « retirés ».
    const opening = !prefersReducedMotion();
    pathsRef.current.forEach((path, index) => {
      const length = lengths.current[index] ?? 0;
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = opening ? '0' : `${length}`;
      path.setAttribute('stroke-width', `${opening ? TIMING.strokeCovered : TIMING.strokeRevealed}`);
    });
    let openingFrame = 0;
    let openingWait: number | undefined;
    let opened = false;
    const removeOpeningListener = () => window.removeEventListener(LOADER_EXIT_EVENT, openSite);
    function openSite() {
      if (opened) return;
      opened = true;
      removeOpeningListener();
      window.clearTimeout(openingWait);
      // Deux images d'attente : la page a eu le temps de peindre son premier écran derrière les traits.
      openingFrame = window.requestAnimationFrame(() => {
        openingFrame = window.requestAnimationFrame(reveal);
      });
    }
    if (opening) {
      busy.current = true; // aucun clic n'est intercepté pendant l'ouverture
      overlay.style.visibility = 'visible';
      overlay.classList.add('is-covering');
      let storage: Storage | null = null;
      try {
        storage = window.sessionStorage;
      } catch {
        storage = null;
      }
      if (hasSeenIntro(storage)) {
        openSite(); // pas de loader : actualisation ou visite suivante
      } else {
        window.addEventListener(LOADER_EXIT_EVENT, openSite);
        openingWait = window.setTimeout(openSite, TIMING.openingWaitMs);
      }
    } else {
      overlay.classList.remove('is-opening');
      overlay.style.visibility = 'hidden';
    }

    const onClick = (event: MouseEvent) => {
      if (busy.current || prefersReducedMotion()) return;
      const anchor = shouldIntercept(event, window.location.href);
      if (!anchor) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      busy.current = true;
      coverDone.current = false;
      arrived.current = false;
      startedFrom.current = window.location.pathname;
      const url = new URL(anchor.href, window.location.href);

      // Un menu ou un panier ouvert passerait au-dessus du calque (couche supérieure du navigateur) : on le referme.
      document.querySelectorAll('dialog[open]').forEach((dialog) => (dialog as HTMLDialogElement).close());
      window.dispatchEvent(new CustomEvent(CLOSE_MENU_EVENT));

      overlay.style.visibility = 'visible';
      overlay.classList.add('is-covering');
      timeline.current?.kill();
      const tl = gsap.timeline({
        onComplete: () => {
          coverDone.current = true;
          // L'écran est couvert : la nouvelle page peut arriver, jamais avant.
          router.push(`${url.pathname}${url.search}${url.hash}`);
          // Filet de sécurité : si la page ne change pas (erreur réseau, redirection vers la même adresse), on ne laisse jamais l'écran bloqué.
          timers.current.push(
            window.setTimeout(() => {
              arrived.current = true;
              maybeReveal();
            }, TIMING.arrivalTimeoutMs),
          );
          maybeReveal();
        },
      });
      pathsRef.current.forEach((path, index) => {
        tl.to(path, { strokeDashoffset: 0, attr: { 'stroke-width': TIMING.strokeCovered }, duration: TIMING.duration, ease: TIMING.ease }, index * TIMING.stagger);
      });
      timeline.current = tl;

      // La page est seulement préchargée pendant le dessin ; elle ne s'affiche qu'une fois l'écran couvert.
      router.prefetch(`${url.pathname}${url.search}`);
    };

    // Retour arrière depuis le cache du navigateur : jamais d'écran recouvert.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        overlay.classList.remove('is-opening', 'is-covering');
        overlay.style.visibility = 'hidden';
        busy.current = false;
      }
    };

    document.addEventListener('click', onClick, true);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('pageshow', onPageShow);
      removeOpeningListener();
      window.clearTimeout(openingWait);
      window.cancelAnimationFrame(openingFrame);
      clearTimers();
      timeline.current?.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  return (
    <div ref={overlayRef} className="page-transition is-opening" aria-hidden="true">
      <div className="page-transition__stroke page-transition__stroke--gold">
        <svg viewBox="0 0 2453 2273" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
          <path d={PATH_ONE} strokeWidth={TIMING.strokeCovered} strokeLinecap="round" />
        </svg>
      </div>
      <div className="page-transition__stroke page-transition__stroke--green">
        <svg viewBox="0 0 2250 2535" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false">
          <path d={PATH_TWO} strokeWidth={TIMING.strokeCovered} strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
