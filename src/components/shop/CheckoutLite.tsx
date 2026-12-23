'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CHECKOUT_ENABLED } from '@/lib/constants/features';
import { dressPath } from '@/lib/constants/routes';
import { formatFcfa } from '@/lib/money';
import { whatsappLink } from '@/lib/shop/whatsapp';
import { usePurchaseCart } from './PurchaseCartProvider';

interface Zone { id: string; name: string; fee: number | null }

async function call(url: string, body?: string) {
  const response = await fetch(url, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  const json = await response.json().catch(() => null);
  if (!response.ok) throw new Error(json?.error?.message ?? 'Une erreur est survenue. Réessayez.');
  return json?.data ?? json;
}

/** Commande : récapitulatif, coordonnées, réception, total, confirmation. */
export function CheckoutLite({ zones, reference }: { zones: Zone[]; reference: string | null }) {
  const { cart, remove, whatsappNumber } = usePurchaseCart();
  const buys = cart.lines.filter((line) => !line.mode);
  const rents = cart.lines.filter((line) => line.mode);
  const [inBouake, setInBouake] = useState(true);
  const [zoneId, setZoneId] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [whatsapp, setWhatsapp] = useState<string | null>(null);
  const attempt = useRef({ content: '', key: '' });

  const bouake = zones.find((zone) => /bouak/i.test(zone.name));
  const choices = zones.filter((zone) => zone !== bouake);
  const zone = inBouake ? bouake : (choices.find((item) => item.id === zoneId) ?? choices[0]);
  const priced = buys.every((line) => line.unitPrice !== null);
  const subtotal = buys.reduce((sum, line) => sum + (line.unitPrice ?? 0) * line.quantity, 0);
  const total = priced && zone?.fee != null ? subtotal + zone.fee : null;
  const online = CHECKOUT_ENABLED && priced && buys.every((line) => !line.slug.startsWith('illustration-'));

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
    const place = zone?.name ?? (inBouake ? 'Bouaké' : value('city'));
    const sizes = buys.filter((line) => line.size).map((line) => `${line.name} : taille ${line.size}`);

    if (!online) {
      const text = [
        'Bonjour, je souhaite commander :',
        ...buys.map((line) => `- ${line.quantity} × ${line.name}${line.size ? ` (taille ${line.size})` : ''} : ${line.unitPrice === null ? 'prix sur demande' : formatFcfa(line.unitPrice * line.quantity)}`),
        `Total : ${total === null ? 'à confirmer' : formatFcfa(total)}`,
        `Nom : ${value('fullName')}`,
        `Téléphone : ${value('phone')}`,
        `${inBouake ? 'Livraison' : 'Expédition'} : ${place}, ${value('address')}`,
        value('note'),
      ].filter(Boolean).join('\n');
      const link = whatsappLink(whatsappNumber, text);
      if (link) window.location.assign(link);
      else setMessage('La commande en ligne n’est pas encore ouverte. Contactez la boutique.');
      return;
    }

    const items = new Map<string, number>();
    for (const line of buys) items.set(line.productId, (items.get(line.productId) ?? 0) + line.quantity);
    const payload = {
      fullName: value('fullName'), phone: value('phone'), email: value('email'), address: value('address'),
      zoneType: 'INTERIOR', ...(zone ? { deliveryZoneId: zone.id } : { placeName: place }),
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
      buys.forEach((line) => remove(line.key));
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
      {!reference && rents.map((line) => (
        <p key={line.key}>Location : {line.name}. <Link href={`${dressPath(line.slug)}#louer`}>Choisir les dates et réserver</Link></p>
      ))}
      {!reference && buys.length === 0 && !message && rents.length === 0 && <p>Votre panier est vide.</p>}
      {!reference && buys.length > 0 && (
        <form className="checkout-form" onSubmit={submit}>
          <h2>Votre commande</h2>
          <ul className="co-recap">
            {buys.map((line) => (
              <li key={line.key}>
                <span>{line.quantity} × {line.name}{line.size && ` (${line.size})`}</span>
                <span>{line.unitPrice === null ? 'Prix sur demande' : formatFcfa(line.unitPrice * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <h2>Vos informations</h2>
          <label>Nom et prénom<input name="fullName" autoComplete="name" required minLength={2} /></label>
          <label>Téléphone (WhatsApp)<input name="phone" type="tel" autoComplete="tel" required /></label>
          <label>Email (facultatif)<input name="email" type="email" autoComplete="email" /></label>
          <fieldset>
            <legend>Réception</legend>
            <label><input type="radio" name="mode" checked={inBouake} onChange={() => setInBouake(true)} /> Livraison à Bouaké</label>
            <label><input type="radio" name="mode" checked={!inBouake} onChange={() => setInBouake(false)} /> Expédition en Côte d’Ivoire</label>
            <label><input type="radio" name="mode" disabled /> International (bientôt)</label>
          </fieldset>
          {!inBouake && (choices.length > 0 ? (
            <label>Ville<select value={zone?.id} onChange={(event) => setZoneId(event.target.value)}>{choices.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          ) : (
            <label>Ville<input name="city" required /></label>
          ))}
          <label>Adresse (quartier, repère)<input name="address" required minLength={5} /></label>
          <label>Note (facultatif)<textarea name="note" rows={2} /></label>
          <dl className="co-recap">
            <div><dt>Sous-total</dt><dd>{priced ? formatFcfa(subtotal) : 'Prix sur demande'}</dd></div>
            <div><dt>Livraison</dt><dd>{zone?.fee != null ? formatFcfa(zone.fee) : 'À confirmer'}</dd></div>
            <div className="co-total"><dt>Total</dt><dd>{total === null ? 'À confirmer' : formatFcfa(total)}</dd></div>
          </dl>
          <label className="co-check"><input type="checkbox" name="confirm" required /> Mes informations sont exactes.</label>
          <button type="submit" className="btn btn-block" disabled={busy}>{busy ? 'Un instant…' : online ? 'Confirmer et payer' : 'Confirmer sur WhatsApp'}</button>
        </form>
      )}
    </section>
  );
}
