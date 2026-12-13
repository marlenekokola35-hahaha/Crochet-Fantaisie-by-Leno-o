'use client';

import { useEffect } from 'react';

/**
 * Ne rend rien. Sur l'accueil, le logo de l'en-tête (`.site-header .brand-logo`) est posé en grand au centre de l'écran, à la place
 * de l'emplacement réservé `[data-hero-logo-slot]` du héros. En défilant il suit la page vers le haut, rétrécit, puis se fixe à sa place
 * normale dans l'en-tête : un seul logo, jamais deux. Le défilement lui-même est lissé par Lenis (SmoothScroll) ; ici on lit seulement
 * `window.scrollY` et on écrit trois variables CSS (`--logo-x`, `--logo-y`, `--logo-s`) lues par `src/styles/hero-logo.css`.
 * `--logo-x` : sur téléphone le logo de l'en-tête est à gauche (13 déc. 2026) ; il part donc du centre de l'écran vers la gauche en même temps qu'il monte. Sur ordinateur il vaut 0.
 * Avant que le script ne charge, le CSS place déjà le logo au centre (mêmes valeurs par défaut) : pas de saut à l'affichage.
 * Mouvement réduit : pas de rétrécissement progressif, le logo passe d'une taille à l'autre d'un coup en arrivant dans l'en-tête.
 */
export function HeroLogoDock() {
  useEffect(() => {
    const root = document.documentElement;
    const slot = document.querySelector<HTMLElement>('[data-hero-logo-slot]');
    const brand = document.querySelector<HTMLElement>('.site-header .brand');
    const logo = brand?.querySelector<HTMLElement>('.brand-logo');
    if (!slot || !brand || !logo) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

    let startX = 0; // écart horizontal entre le centre de l'emplacement et le centre du logo dans l'en-tête (0 sur ordinateur)
    let startY = 0; // centre de l'emplacement dans la page
    let dockY = 0; // centre du logo dans l'en-tête (position d'arrivée)
    let startScale = 1;
    let distance = 1; // défilement nécessaire pour que l'emplacement atteigne l'en-tête

    const measure = () => {
      const slotBox = slot.getBoundingClientRect();
      const brandBox = brand.getBoundingClientRect(); // l'en-tête est fixe, et la transformation de l'image ne change pas la boîte du lien
      startX = slotBox.left + slotBox.width / 2 - (brandBox.left + brandBox.width / 2);
      startY = slotBox.top + window.scrollY + slotBox.height / 2;
      dockY = brandBox.top + brandBox.height / 2;
      startScale = logo.offsetWidth > 0 ? slotBox.width / logo.offsetWidth : 1;
      distance = Math.max(startY - dockY, 1);
    };

    const update = () => {
      const scroll = window.scrollY;
      const progress = Math.min(Math.max(scroll / distance, 0), 1);
      const eased = reduced.matches ? (progress >= 1 ? 1 : 0) : progress;
      root.style.setProperty('--logo-x', `${(startX * (1 - eased)).toFixed(2)}px`);
      root.style.setProperty('--logo-y', `${(Math.max(startY - scroll, dockY) - dockY).toFixed(2)}px`);
      root.style.setProperty('--logo-s', (startScale + (1 - startScale) * eased).toFixed(4));
    };

    const refresh = () => {
      measure();
      update();
    };

    refresh();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', refresh);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(refresh);
    observer?.observe(slot);

    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', refresh);
      observer?.disconnect();
      root.style.removeProperty('--logo-x');
      root.style.removeProperty('--logo-y');
      root.style.removeProperty('--logo-s');
    };
  }, []);

  return null;
}
