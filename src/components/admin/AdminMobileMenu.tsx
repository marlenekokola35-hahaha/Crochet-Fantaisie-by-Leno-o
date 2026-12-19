'use client';

import { gsap } from 'gsap';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { copyrightLine } from '@/content/copyright';
import { ADMIN_HOME_PATH } from '@/lib/constants/auth';
import { prefersReducedMotion } from '@/lib/shop/motion';

/** La fermeture rejoue l'ouverture à l'envers, CLOSE_SPEED fois plus vite (même réglage que le menu de la landing, MobileMenu). */
const CLOSE_SPEED = 1.8;
/** Largeur à partir de laquelle la barre latérale remplace ce tiroir (56,25 rem = 900 px, comme admin.css). */
const DESKTOP_QUERY = '(min-width: 56.25rem)';

interface AdminMobileMenuProps {
  /** Première lettre du nom du compte, affichée dans le bouton rond. */
  initial: string;
  /** Nom du compte et liens numérotés (rendu côté serveur, `AdminAccount variant="drawer"`). */
  children: ReactNode;
  /** Pied du tiroir : bouton « Se déconnecter » (rendu côté serveur). */
  foot?: ReactNode;
}

/**
 * Tiroir du compte pour téléphone et tablette : le même que le menu plein écran de la landing (MobileMenu) — deux panneaux verts qui se déploient
 * comme un coffre, liens numérotés en capitales Bodoni qui montent un à un, mention de droits en pied. Le logo prend la place de l'ancien titre
 * « Mon compte » ; la croix en or ferme. <dialog> natif : focus piégé, Échap ferme, le reste de la page est inerte.
 * « Réduire les animations » : il s'ouvre et se ferme sans mouvement.
 */
export function AdminMobileMenu({ initial, children, foot }: AdminMobileMenuProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const closing = useRef(false);
  const reduced = useRef(false);
  const pathname = usePathname();

  // Construction de la timeline une fois, comme MobileMenu : états de départ posés par GSAP, panneaux, puis liens, puis pied.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    reduced.current = prefersReducedMotion();
    const context = gsap.context(() => {
      gsap.set('.admin-drawer-panel', { scaleY: 0 });
      gsap.set('.admin-drawer-bar', { opacity: 0 });
      gsap.set('.admin-drawer-link', { yPercent: 110 });
      gsap.set('.admin-drawer-rise', { opacity: 0, y: 40 });
      const tl = gsap.timeline({ paused: true });
      tl.to('.admin-drawer-panel', { scaleY: 1, duration: 0.85, ease: 'power4.inOut', stagger: 0.05 })
        .to('.admin-drawer-bar', { opacity: 1, duration: 0.4, ease: 'power2.out' }, '-=0.5')
        .to('.admin-drawer-link', { yPercent: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07 }, '-=0.3')
        .to('.admin-drawer-rise', { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }, '-=0.5');
      timeline.current = tl;
    }, dialog);
    return () => {
      context.revert();
      timeline.current = null;
    };
  }, []);

  function open() {
    const dialog = dialogRef.current;
    const tl = timeline.current;
    if (!dialog || dialog.open) return;
    closing.current = false;
    dialog.showModal();
    tl?.eventCallback('onReverseComplete', null);
    if (reduced.current) tl?.progress(1);
    else tl?.timeScale(1).play();
    const focusTimer = window.setTimeout(() => dialog.querySelector<HTMLElement>('.admin-drawer-link')?.focus({ preventScroll: true }), reduced.current ? 0 : 500);
    dialog.addEventListener('close', () => window.clearTimeout(focusTimer), { once: true });
  }

  function close() {
    const dialog = dialogRef.current;
    const tl = timeline.current;
    if (!dialog || !dialog.open || closing.current) return;
    if (!tl || reduced.current) {
      dialog.close();
      return;
    }
    closing.current = true;
    tl.eventCallback('onReverseComplete', () => dialog.close());
    tl.timeScale(CLOSE_SPEED).reverse();
  }

  // Un clic sur un lien change de page : le tiroir se referme (en se repliant).
  useEffect(() => {
    close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Passage en grand écran : la barre latérale prend le relais, le tiroir se ferme tout de suite.
  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => {
      if (media.matches) dialogRef.current?.close();
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  /** Dès que le <dialog> est fermé (par n'importe quel chemin), la timeline revient au départ : la prochaine ouverture rejoue tout le mouvement. */
  function handleClosed() {
    closing.current = false;
    const tl = timeline.current;
    if (!tl) return;
    tl.eventCallback('onReverseComplete', null);
    tl.pause(0);
  }

  function handleContentClick(event: MouseEvent<HTMLElement>) {
    // Lien qui ne change pas de page (ouverture de la boutique dans un autre onglet) : on referme aussi.
    if ((event.target as HTMLElement).closest('a')) close();
  }

  return (
    <>
      <button type="button" className="admin-account-btn" aria-haspopup="dialog" aria-label="Ouvrir le menu du compte" onClick={open}>
        <span aria-hidden="true">{initial}</span>
      </button>

      <dialog
        ref={dialogRef}
        className="admin-drawer"
        aria-label="Menu du compte"
        onCancel={(event) => {
          // Échap : on referme avec le mouvement, pas d'un coup.
          event.preventDefault();
          close();
        }}
        onClose={handleClosed}
      >
        <div className="admin-drawer-panels" aria-hidden="true">
          <div className="admin-drawer-panel admin-drawer-panel-top" />
          <div className="admin-drawer-panel admin-drawer-panel-bottom" />
        </div>

        <div className="admin-drawer-bar">
          {/* Le logo remplace l'ancien titre « Mon compte » ; il ramène au tableau de bord et referme le tiroir. */}
          <Link href={ADMIN_HOME_PATH} className="admin-drawer-logo" aria-label="Back-office Crochet Fantaisie : tableau de bord" onClick={close}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark-transparent.png" alt="" width={64} height={64} />
          </Link>
          <button type="button" className="admin-drawer-close" aria-label="Fermer le menu" onClick={close}>
            <span className="admin-drawer-line admin-drawer-line-1" aria-hidden="true" />
            <span className="admin-drawer-line admin-drawer-line-2" aria-hidden="true" />
          </button>
        </div>

        <div className="admin-drawer-body" onClick={handleContentClick}>
          {children}
        </div>

        <div className="admin-drawer-foot admin-drawer-rise">
          {foot}
          <p className="admin-drawer-meta">{copyrightLine()}</p>
        </div>
      </dialog>
    </>
  );
}
