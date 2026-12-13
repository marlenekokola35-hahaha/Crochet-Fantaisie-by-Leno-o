'use client';

import { useEffect, useRef, useState } from 'react';
import { NewsletterForm } from './NewsletterForm';
import type { Promotion } from '@/lib/shop/promotion';
import '@/styles/promo.css';

const seen = (key: string) => { try { return window.localStorage.getItem(key) === '1'; } catch { return false; } };
const remember = (key: string) => { try { window.localStorage.setItem(key, '1'); } catch { /* stockage indisponible */ } };

/** Promotion active : bandeau défilant au-dessus de l’en-tête, puis fenêtre d’inscription à la newsletter (une fois). */
export function PromoChrome({ promo }: { promo: Promotion }) {
  const id = `${promo.startsAt}:${promo.percent}:${promo.title}`;
  const [banner, setBanner] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const text = `−${promo.percent} % · ${promo.title} · ${promo.message}`;

  useEffect(() => {
    setBanner(!seen(`promo-bar:${id}`));
    if (seen(`promo-modal:${id}`)) return undefined;
    const timer = window.setTimeout(() => {
      const node = dialog.current;
      if (node && !node.open && !document.querySelector('dialog[open], [data-open="true"]')) node.showModal();
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [id]);

  useEffect(() => {
    document.documentElement.classList.toggle('has-promo', banner);
    return () => document.documentElement.classList.remove('has-promo');
  }, [banner]);

  return (
    <>
      {banner && (
        <aside className="pb" aria-label="Promotion en cours">
          <p className="sr-only">{text}</p>
          <div className="pb__track" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => <span key={i}>{text}</span>)}
          </div>
          <button type="button" aria-label="Masquer la bannière" onClick={() => { remember(`promo-bar:${id}`); setBanner(false); }}>×</button>
        </aside>
      )}
      <dialog ref={dialog} className="pm" aria-labelledby="pm-title" onClose={() => remember(`promo-modal:${id}`)}>
        <button type="button" className="pm__close" aria-label="Fermer" onClick={() => dialog.current?.close()}>×</button>
        <h2 id="pm-title">−{promo.percent} % · {promo.title}</h2>
        <p>{promo.message} Laissez votre e-mail pour recevoir nos offres et nos nouveautés.</p>
        <NewsletterForm source="promo" />
      </dialog>
    </>
  );
}
