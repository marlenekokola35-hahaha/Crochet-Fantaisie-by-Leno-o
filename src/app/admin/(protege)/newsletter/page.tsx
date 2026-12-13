import type { Metadata } from 'next';
import Link from 'next/link';
import { NewsletterCampaigns, type CampaignItem } from '@/components/admin/NewsletterCampaigns';
import { SubscribersList } from '@/components/admin/SubscribersList';
import { ADMIN_HOME_PATH } from '@/lib/constants/auth';
import { siteBaseUrl } from '@/lib/shop/seo';
import { requireAdminPage } from '@/server/auth/guards';
import { getEmailConfig } from '@/server/integrations/resend';
import { listCampaigns } from '@/server/services/newsletter-campaign.service';
import { getNewsletterOverview } from '@/server/services/newsletter.service';

export const metadata: Metadata = { title: 'Newsletter' };
export const dynamic = 'force-dynamic';

const iso = (value: Date | null) => (value ? value.toISOString() : null);

export default async function NewsletterPage() {
  const admin = await requireAdminPage();
  if (admin.role !== 'OWNER') {
    return (
      <main>
        <div className="page-head">
          <h1>Newsletter</h1>
        </div>
        <p>Cette page est réservée au compte propriétaire : elle contient des adresses e-mail.</p>
        <p>
          <Link href={ADMIN_HOME_PATH}>Retour au tableau de bord</Link>
        </p>
      </main>
    );
  }

  const [overview, campaigns] = await Promise.all([getNewsletterOverview(), listCampaigns()]);
  const items: CampaignItem[] = campaigns.map((campaign) => ({ ...campaign, createdAt: campaign.createdAt.toISOString(), startedAt: iso(campaign.startedAt), finishedAt: iso(campaign.finishedAt) }));
  const { confirmed, pending, unsubscribed } = overview.counts;
  // Sans clé d'envoi ou sans adresse de site, le formulaire public accepte les inscriptions mais AUCUN message de confirmation ne part : on le dit ici.
  const emailReady = getEmailConfig() !== null;
  const siteReady = siteBaseUrl() !== null;

  return (
    <main>
      <div className="page-head">
        <h1>Newsletter</h1>
      </div>
      <p className="help-text">
        Les visiteurs s’inscrivent depuis le bas du site, en cochant la case de consentement, puis confirment par un lien reçu par e-mail : seules les adresses confirmées reçoivent vos campagnes. Chaque e-mail contient un lien pour se désabonner.
      </p>

      {(!emailReady || !siteReady) && (
        <p className="field-error" role="alert">
          {!emailReady
            ? 'L’envoi d’e-mails n’est pas configuré (RESEND_API_KEY et EMAIL_FROM sur Vercel) : les inscriptions du site restent « en attente de confirmation » et aucune campagne ne peut partir.'
            : 'L’adresse du site n’est pas configurée (NEXT_PUBLIC_SITE_URL sur Vercel) : les liens de confirmation et de désabonnement ne peuvent pas être créés, donc aucun e-mail de newsletter ne part.'}
        </p>
      )}

      <section className="card" aria-labelledby="abonnees">
        <h2 id="abonnees">Abonnées</h2>
        <p>
          <strong>{confirmed}</strong> confirmée(s) · {pending} en attente de confirmation · {unsubscribed} désabonnée(s)
        </p>
        <p className="help-text">Une inscription jamais confirmée est effacée au bout de 7 jours. Une personne désabonnée n’est plus jamais contactée.</p>
        {overview.rows.length > 0 && (
          <p>
            <a className="btn btn-quiet" href="/api/v1/admin/newsletter/export" download>
              Exporter en CSV
            </a>
          </p>
        )}
        <SubscribersList rows={overview.rows} total={confirmed + pending + unsubscribed} />
      </section>

      <section className="stack" aria-labelledby="campagnes">
        <h2 id="campagnes">Campagnes</h2>
        <NewsletterCampaigns campaigns={items} confirmedCount={confirmed} ownerEmail={admin.email} />
      </section>
    </main>
  );
}
