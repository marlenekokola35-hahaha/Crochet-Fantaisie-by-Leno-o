import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { DressBooking } from '@/components/shop/DressBooking';
import { JsonLd } from '@/components/shop/JsonLd';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { dressPath } from '@/lib/constants/routes';
import { formatFcfa } from '@/lib/money';
import { earliestPickupDay } from '@/lib/rental/availability';
import { absoluteUrl } from '@/lib/shop/seo';
import { getPublicSettings } from '@/server/services/catalog.queries';
import { getPublicDress, getRentalSettings } from '@/server/services/rental-catalog.queries';
import { resolveProductSlug } from '@/server/services/slug-redirects.service';
import { SwashTitle } from '@/components/shop/SwashText';

// Les disponibilités changent à chaque demande : la fiche est calculée à la demande, jamais figée.
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (!RESERVATION_ENABLED) return {};
  const dress = await getPublicDress(params.slug);
  if (!dress) return {};
  return {
    title: dress.seoTitle ?? `${dress.name} – Location`,
    description: dress.metaDescription ?? dress.description.slice(0, 160),
    alternates: { canonical: dressPath(dress.slug) },
  };
}

/** Fiche robe (CDC §17.4). Le numéro de paiement, la valeur de remplacement et l'identité des autres clientes n'en sortent jamais. */
export default async function DressPage({ params }: PageProps) {
  if (!RESERVATION_ENABLED) notFound();
  const now = new Date();
  const [dress, settings, rental] = await Promise.all([getPublicDress(params.slug, now), getPublicSettings(), getRentalSettings()]);
  if (!dress) {
    // Robe renommée (RM-44) : l'ancien lien déjà partagé redirige de façon permanente vers le nouveau.
    const resolved = await resolveProductSlug(params.slug);
    if (resolved.kind === 'redirect') permanentRedirect(dressPath(resolved.slug));
    notFound();
  }

  const earliestDay = earliestPickupDay(now, rental, 'AVAILABLE');
  const url = absoluteUrl(dressPath(dress.slug));
  const extras: [string, number | null][] = [
    ['Par 24 h supplémentaire', dress.pricePerExtraDay],
    ['Photographe : forfait shooting', dress.pricePhotoShoot],
    ['Photographe : demi-journée', dress.pricePhotoHalfDay],
    ['Photographe : heure supplémentaire', dress.pricePhotoExtraHour],
  ];

  return (
    <article className="container section dress-page" aria-labelledby="dress-title">
      <DressBooking
        storeName={settings.storeName}
        dressName={dress.name}
        reference={dress.reference}
        images={dress.images}
        sizes={dress.sizes}
        earliestDayIso={earliestDay.toISOString()}
        nowIso={now.toISOString()}
        price24h={dress.price24h}
        pricePerExtraDay={dress.pricePerExtraDay}
        depositAmount={dress.depositAmount}
        downPaymentPercent={rental.downPaymentPercent}
        whatsappNumber={settings.whatsappNumber}
      />

      <div className="dress-info">
        <p className="section-kicker">{dress.reference ?? 'Robe événementielle'}</p>
        <h1 id="dress-title" className="dress-title">
          <SwashTitle text={dress.name} />
        </h1>
        <p className="dress-price">{dress.price24h !== null ? `${formatFcfa(dress.price24h)} / 24 h` : 'Tarif à confirmer'}</p>
        <p>{dress.description}</p>

        <ul className="dress-facts">
          {dress.depositAmount !== null && <li>Caution : {formatFcfa(dress.depositAmount)}, restituée après vérification de la robe.</li>}
          {extras.filter((extra): extra is [string, number] => extra[1] !== null).map(([label, amount]) => (
            <li key={label}>
              {label} : {formatFcfa(amount)}
            </li>
          ))}
          <li>Livraison chez vous à Bouaké ; essayage sur place, gratuit, une fois le paiement complet reçu.</li>
          {dress.occasions.length > 0 && <li>Pour : {dress.occasions.join(', ')}.</li>}
        </ul>

        {dress.sizes.some((size) => size.measurements) && (
          <section aria-labelledby="measures-title">
            <h2 id="measures-title" className="dress-section-title">
              Mesures
            </h2>
            {dress.sizes.map((size) =>
              size.measurements ? (
                <p key={size.id}>
                  <strong>{size.size ?? size.label}</strong> : {Object.entries(size.measurements).map(([name, value]) => `${name} ${value}`).join(' · ')}
                </p>
              ) : null,
            )}
          </section>
        )}

        {dress.careInstructions && (
          <section aria-labelledby="care-title">
            <h2 id="care-title" className="dress-section-title">
              Entretien
            </h2>
            <p>{dress.careInstructions}</p>
          </section>
        )}
      </div>

      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'Product', name: dress.name, description: dress.description, ...(dress.image ? { image: dress.image.url } : {}), ...(url ? { url } : {}), ...(dress.reference ? { sku: dress.reference } : {}) }} />
    </article>
  );
}
