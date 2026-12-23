'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatFcfa } from '@/lib/money';
import { usePurchaseCart } from './PurchaseCartProvider';

interface Zone { id: string; name: string; fee: number | null }

async function call(url: string, body?: string) {
  const response = await fetch(url, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new Error(json?.error?.message ?? 'Une erreur est survenue. Réessayez.');
  return json?.data ?? json;
}

export function CheckoutLite({ zones, reference }: { zones: Zone[]; reference: string | null }) {
  const { cart, remove } = usePurchaseCart();
  const lines = cart.lines.filter((line) => !line.mode && !line.slug.startsWith('illustration-'));
  const [inBouake, setInBouake] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const attempt = useRef({ content: '', key: '' });
  const bouake = zones.find((zone) => /bouak/i.test(zone.name));
  const choices = zones.filter((zone) => zone !== bouake);

  useEffect(() => {
    if (!reference) return;
    call(`/api/v1/orders/${encodeURIComponent(reference)}/pay`)
      .then((state) => setMessage(state.received ? `Paiement reçu : ${formatFcfa(state.received.amount)}. Merci !` : 'Paiement en cours de vérification. Actualisez la page dans un instant.'))
      .catch((error: Error) => setMessage(error.message));
  }, [reference]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const items = new Map<string, number>();
    for (const line of lines) items.set(line.productId, (items.get(line.productId) ?? 0) + line.quantity);
    const zoneId = inBouake ? bouake?.id : value('zone');
    const sizes = lines.filter((line) => line.size).map((line) => `${line.name} : taille ${line.size}`);
    const payload = {
      fullName: value('fullName'), phone: value('phone'), email: value('email'), address: value('address'),
      zoneType: 'INTERIOR', ...(zoneId ? { deliveryZoneId: zoneId } : { placeName: inBouake ? 'Bouaké' : value('city') }),
      customerNote: [...sizes, value('note')].filter(Boolean).join('\n'),
      infoConfirmed: data.get('confirm') === 'on',
      items: [...items].map(([productId, quantity]) => ({ productId, quantity })),
    };
    const content = JSON.stringify(payload);
    if (attempt.current.content !== content) attempt.current = { content, key: crypto.randomUUID() };
    setBusy(true);
    setMessage('');
    try {
      const order = await call('/api/v1/orders', JSON.stringify({ ...payload, idempotencyKey: attempt.current.key }));
      lines.forEach((line) => remove(line.key));
      try {
        const payment = await call(`/api/v1/orders/${order.reference}/pay`, '{}');
        window.location.assign(payment.checkoutUrl);
      } catch {
        setWhatsapp(order.whatsappUrl);
        setMessage(`Commande ${order.reference} enregistrée. Le paiement sera fait après confirmation des frais de livraison.`);
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="container section co" aria-labelledby="co-title">
      <h1 id="co-title">Ma commande</h1>
      {message && <p role="status">{message}</p>}
      {whatsapp && <a className="btn-secondary" href={whatsapp}>Envoyer sur WhatsApp</a>}
      {!reference && lines.length === 0 && !message && <p>Aucun article à acheter dans votre panier.</p>}
      {!reference && lines.length > 0 && (
        <form onSubmit={submit}>
          <ul>{lines.map((line) => <li key={line.key}>{line.quantity} × {line.name} — {line.unitPrice === null ? 'prix sur demande' : formatFcfa(line.unitPrice)}</li>)}</ul>
          <label>Nom et prénom<input name="fullName" autoComplete="name" required /></label>
          <label>Téléphone<input name="phone" type="tel" autoComplete="tel" required /></label>
          <label>Email<input name="email" type="email" autoComplete="email" /></label>
          <fieldset>
            <legend>Réception</legend>
            <label><input type="radio" name="mode" checked={inBouake} onChange={() => setInBouake(true)} /> Livraison à Bouaké{bouake?.fee != null && ` (${formatFcfa(bouake.fee)})`}</label>
            <label><input type="radio" name="mode" checked={!inBouake} onChange={() => setInBouake(false)} /> Expédition en Côte d’Ivoire</label>
            <label><input type="radio" name="mode" disabled /> International (bientôt)</label>
          </fieldset>
          {!inBouake && (choices.length > 0 ? (
            <label>Ville<select name="zone" required>{choices.map((zone) => <option key={zone.id} value={zone.id}>{zone.name}{zone.fee != null && ` — ${formatFcfa(zone.fee)}`}</option>)}</select></label>
          ) : (
            <label>Ville<input name="city" required /></label>
          ))}
          <label>Adresse (quartier, repère)<input name="address" required minLength={5} /></label>
          <label>Note<textarea name="note" rows={2} /></label>
          <label><input type="checkbox" name="confirm" required /> Je confirme ma commande.</label>
          <button type="submit" className="btn-secondary" disabled={busy}>{busy ? 'Un instant…' : 'Payer'}</button>
        </form>
      )}
    </section>
  );
}
