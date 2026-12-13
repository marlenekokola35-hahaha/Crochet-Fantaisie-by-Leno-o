'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SwashTitle } from '@/components/shop/SwashText';
import { PROCESS } from '@/content/process';

const TABS = ['Acheter une création', 'Louer une robe'];

/** Page « Comment ça marche » : on choisit son parcours, les étapes se lisent d'un coup sur une frise. */
export function ProcessJourney({ whatsappHref }: { whatsappHref: string | null }) {
  const [active, setActive] = useState(0);
  return (
    <div className="hj">
      <div className="hj-tabs" role="group" aria-label="Choisir un parcours">
        {PROCESS.tracks.map((track, i) => (
          <button key={track.id} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>{TABS[i] ?? track.title}</button>
        ))}
      </div>
      <noscript><style>{'.hj-card[hidden]{display:block}.hj-tabs{display:none}'}</style></noscript>
      {PROCESS.tracks.map((track, i) => (
        <section key={track.id} className="hj-card" hidden={active !== i} aria-label={track.title}>
          <h3><SwashTitle text={track.title} /></h3>
          <ol>
            {track.steps.map((step, n) => (
              <li key={step.title} className="hj-step">
                <span aria-hidden="true">{n + 1}</span>
                <h4>{step.title}</h4>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      ))}
      <aside className="hj-custom">
        <h3><SwashTitle text={PROCESS.custom.title} /></h3>
        <p>{PROCESS.custom.text}</p>
        {whatsappHref ? <a href={whatsappHref} target="_blank" rel="noopener noreferrer" data-track="whatsapp_page">{PROCESS.custom.cta}</a> : <Link href="/sur-mesure">{PROCESS.custom.cta}</Link>}
        <Link href="/collection">Voir la collection</Link>
      </aside>
    </div>
  );
}
