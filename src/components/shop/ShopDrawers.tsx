'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { clickDay, EMPTY_SELECTION, isSelectionValid, selectionEndDay, type CalendarContext, type Selection, type ViewedDay } from '@/lib/rental/calendar';
import { formatDay } from '@/lib/rental/format';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { CheckoutLite } from './CheckoutLite';
import { usePurchaseCart } from './PurchaseCartProvider';

export interface RentRequest { productId: string; slug: string; name: string; imageUrl: string | null; price24h: number | null }
export const openRent = (detail: RentRequest) => window.dispatchEvent(new CustomEvent('cf:rent', { detail }));

/** Même panneau et même ouverture que le panier. */
function Panel({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.documentElement.classList.add('cd-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('cd-open');
    };
  }, [open, onClose]);
  return (
    <div className="cd-root" data-open={open ? 'true' : 'false'} aria-hidden={open ? undefined : true}>
      <button type="button" className="cd-backdrop" tabIndex={-1} aria-label="Fermer" onClick={onClose} />
      <aside className="cd-panel" role="dialog" aria-modal="true" aria-label={title} data-lenis-prevent="">
        <header className="cd-head">
          <h2 className="cd-title">{title}</h2>
          <button type="button" className="cd-close" onClick={onClose} aria-label="Fermer">✕</button>
        </header>
        <div className="cd-body">{open && children}</div>
      </aside>
    </div>
  );
}

interface SizeData { size?: string | null; label?: string; bufferHours: number; occupations: { startsAt: string; endsAt: string; holdUntil: string | null }[] }

function RentCalendar({ item, onDone }: { item: RentRequest; onDone: () => void }) {
  const { add } = usePurchaseCart();
  const [data, setData] = useState<{ sizes: SizeData[]; earliestDayIso: string } | null>(null);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION);
  const [viewed, setViewed] = useState<ViewedDay>(null);
  const [offset, setOffset] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`/api/v1/dresses/${encodeURIComponent(item.slug)}`)
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(setData)
      .catch(() => setFailed(true));
  }, [item.slug]);

  const size = data?.sizes[sizeIndex];
  const context = useMemo<CalendarContext | null>(
    () =>
      data && {
        occupations: (size?.occupations ?? []).map((o) => ({ startsAt: new Date(o.startsAt), endsAt: new Date(o.endsAt), holdUntil: o.holdUntil ? new Date(o.holdUntil) : null })),
        bufferHours: size?.bufferHours ?? 0,
        earliestDay: new Date(data.earliestDayIso),
        now: new Date(),
      },
    [data, size],
  );
  if (failed) return <p role="alert">Le calendrier ne s’affiche pas. Fermez puis réessayez.</p>;
  if (!context) return <p>Chargement du calendrier…</p>;

  const month = new Date(Date.UTC(context.earliestDay.getUTCFullYear(), context.earliestDay.getUTCMonth() + offset, 1));
  const end = selectionEndDay(selection);
  const ready = Boolean(selection.startDay && end && isSelectionValid(selection, context));

  return (
    <>
      <p>{item.name}</p>
      {data && data.sizes.length > 1 && (
        <label>Taille <select value={sizeIndex} onChange={(event) => { setSizeIndex(Number(event.target.value)); setSelection(EMPTY_SELECTION); }}>{data.sizes.map((s, i) => <option key={i} value={i}>{s.size ?? s.label}</option>)}</select></label>
      )}
      <AvailabilityCalendar
        context={context}
        selection={selection}
        viewed={viewed}
        year={month.getUTCFullYear()}
        monthIndex={month.getUTCMonth()}
        canGoPrev={offset > 0}
        canGoNext={offset < 12}
        onMonthChange={(delta) => setOffset(offset + delta)}
        onDayClick={(day) => {
          const result = clickDay(selection, day, context);
          setSelection(result.selection);
          setViewed(result.viewed);
        }}
      />
      <button
        type="button"
        className="btn btn-block"
        disabled={!ready}
        onClick={() => {
          onDone();
          add({ productId: item.productId, slug: item.slug, name: item.name, imageUrl: item.imageUrl, imageAlt: item.name, size: size?.size ?? size?.label ?? null, unitPrice: item.price24h, mode: 'rent', dates: `${formatDay(selection.startDay!)} → ${formatDay(end!)}` });
        }}
      >
        Ajouter au panier
      </button>
    </>
  );
}

type Zones = { id: string; name: string; fee: number | null }[];

export function ShopDrawers() {
  const [rent, setRent] = useState<RentRequest | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [zones, setZones] = useState<Zones>([]);
  const closeRent = useMemo(() => () => setRent(null), []);
  const closeCheckout = useMemo(
    () => () => {
      window.history.replaceState(null, '', window.location.pathname);
      setCheckout(false);
    },
    [],
  );

  useEffect(() => {
    const onRent = (event: Event) => setRent((event as CustomEvent<RentRequest>).detail);
    const onHash = () => {
      if (window.location.hash !== '#commande') return;
      setReference(new URLSearchParams(window.location.search).get('paiement'));
      setCheckout(true);
      fetch('/api/v1/delivery-zones')
        .then((response) => (response.ok ? response.json() : []))
        .then(setZones)
        .catch(() => setZones([]));
    };
    onHash();
    window.addEventListener('cf:rent', onRent);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('cf:rent', onRent);
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  return (
    <>
      <Panel open={rent !== null} title="Choisir la date" onClose={closeRent}>
        {rent && <RentCalendar key={rent.slug} item={rent} onDone={closeRent} />}
      </Panel>
      <Panel open={checkout} title="Ma commande" onClose={closeCheckout}>
        <CheckoutLite zones={zones} reference={reference} />
      </Panel>
    </>
  );
}
