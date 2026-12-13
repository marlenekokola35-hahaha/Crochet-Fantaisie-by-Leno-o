'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { putJson } from '@/lib/api-client';
import { promotionSchema, type Promotion } from '@/lib/shop/promotion';

export function PromotionForm({ initial }: { initial: Promotion | null }) {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = promotionSchema.safeParse({ ...Object.fromEntries(data), active: data.get('active') === 'on' });
    if (!parsed.success) return setStatus(parsed.error.issues[0]?.message ?? 'Vérifiez les champs.');
    setBusy(true);
    const result = await putJson('/api/v1/admin/promotion', parsed.data);
    setBusy(false);
    setStatus(result.ok ? 'Promotion enregistrée.' : result.error.message);
  }

  return (
    <form className="card card-wide promo-form" onSubmit={submit} noValidate>
      <label className="promo-form__switch">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? false} /> Promotion activée
      </label>
      <label>Titre<input name="title" maxLength={80} defaultValue={initial?.title ?? ''} /></label>
      <label>Message<textarea name="message" maxLength={200} rows={3} defaultValue={initial?.message ?? ''} /></label>
      <label>Remise sur la location (%)<input name="percent" type="number" min={1} max={70} defaultValue={initial?.percent ?? 10} /></label>
      <label>Début<input name="startsAt" type="date" defaultValue={initial?.startsAt ?? ''} /></label>
      <label>Fin (incluse)<input name="endsAt" type="date" defaultValue={initial?.endsAt ?? ''} /></label>
      <button className="btn" type="submit" disabled={busy}>Enregistrer</button>
      <p role="status">{status}</p>
      <p>
        Pour l’annoncer par e-mail : <Link href="/admin/newsletter">écrire une campagne</Link>.
      </p>
    </form>
  );
}
