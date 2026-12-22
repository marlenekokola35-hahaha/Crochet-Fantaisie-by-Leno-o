import type { Metadata } from 'next';
import { JsonLd } from '@/components/shop/JsonLd';
import '@/styles/scroll-video.css';
import '@/styles/home-intro.css';
import { DressScene } from '@/components/landing/DressScene';
import { HomeIntro } from '@/components/landing/HomeIntro';
import '@/styles/contact-minimal.css';
import '@/styles/process-cta.css';
import { AboutTeaser } from '@/components/landing/AboutTeaser';
import { CollectionBlock } from '@/components/landing/CollectionBlock';
import { CollectionLoop } from '@/components/landing/CollectionLoop';
import { CollectionsBlock } from '@/components/landing/CollectionsBlock';
import { FaqExtract } from '@/components/landing/FaqExtract';
import { FinalCta } from '@/components/landing/FinalCta';
import { GalleryBlock } from '@/components/landing/GalleryBlock';
import { LenooCta } from '@/components/landing/LenooCta';
import { OccasionsBlock } from '@/components/landing/OccasionsBlock';
import { ProcessusBlock } from '@/components/landing/ProcessusBlock';
import { SmoothScroll } from '@/components/landing/SmoothScroll';
import { CustomTeaser, PhotographersTeaser } from '@/components/landing/StudioTeasers';
import { ScrollVideo } from '@/components/landing/ScrollVideo';
import { FeedbackVoices } from '@/components/landing/FeedbackVoices';
import { TestimonialsWall } from '@/components/landing/TestimonialsWall';
import { listPublishedTestimonials } from '@/server/services/testimonials.service';
import { EMPTY_FEEDBACK_SUMMARY, getPublicFeedbackSummary } from '@/server/services/feedback.service';
import { FEEDBACK_ENABLED } from '@/lib/constants/feedback';
import { StatsBand } from '@/components/landing/StatsBand';
import { VideosBlock } from '@/components/landing/VideosBlock';
import { Teaser } from '@/components/shop/Teaser';
import { HOME_SCROLL, STATS_CONFIG } from '@/content/home';
import { visibleStats } from '@/lib/home-stats';
import { getHomeStatsCounts } from '@/server/services/home-stats.service';
import { listHomeDresses, listPublicCollections, listPublicDresses } from '@/server/services/rental-catalog.queries';
import { getSiteInfo } from '@/server/services/site-info.service';
import { getHomeVideos } from '@/server/services/videos.service';
import { SEO } from '@/content/seo';
import { RESERVATION_ENABLED } from '@/lib/constants/features';
import { absoluteUrl } from '@/lib/shop/seo';
import { getPublicSettings } from '@/server/services/catalog.queries';

// Page statique régénérée toutes les heures, et immédiatement après chaque modification du back-office.
export const revalidate = 3600;

export const metadata: Metadata = { title: { absolute: SEO.home.title }, description: SEO.home.description, alternates: { canonical: '/' } };

/**
 * Accueil complet (CDC §17.2, 13 blocs, étape 8), dans l'ordre : héros, chiffres, scène vidéo « atelier », aperçu À propos, collection, étapes,
 * processus (vidéo + texte + bouton vers /comment-ca-marche, v0.33), collections (v0.21), moments (liste à image au survol), shooting, sur mesure, galerie (seulement avec de vraies photos),
 * vidéos (seulement avec de vraies vidéos publiées depuis /admin/videos), FAQ, appel à l'action (carte « Réserver maintenant »), contact ; le pied de page vient de la mise en page.
 * Réservation fermée (`NEXT_PUBLIC_RESERVATION_ENABLED=0`) : héros sans bouton vers la collection, chiffres, vidéo, À propos et appel final.
 */
export default async function HomePage() {
  const testimonials = await listPublishedTestimonials().catch(() => []);
  // Avis écrits (étoiles à partir de 5 retours, citations validées par Leno'o) : vide, donc rien d'affiché, tant qu'il n'y en a pas ou si les avis sont coupés.
  const feedback = FEEDBACK_ENABLED ? await getPublicFeedbackSummary() : EMPTY_FEEDBACK_SUMMARY;
  const [settings, counts, info, home, videos, collections, dresses] = await Promise.all([
    getPublicSettings(),
    getHomeStatsCounts(),
    getSiteInfo(),
    RESERVATION_ENABLED ? listHomeDresses() : Promise.resolve({ dresses: [], featured: false }),
    getHomeVideos(),
    RESERVATION_ENABLED ? listPublicCollections() : Promise.resolve([]),
    // Toutes les robes publiées, pour la grille de la section Collections (v0.47) ; une erreur la remplace par les cartes de collection.
    RESERVATION_ENABLED ? listPublicDresses().catch(() => []) : Promise.resolve([]),
  ]);
  const siteUrl = absoluteUrl('/');
  const sameAs = [settings.instagramUrl, settings.tiktokUrl, settings.facebookUrl].filter(Boolean);

  return (
    <>
      <Teaser contactEmail={settings.contactEmail} reservationOpen={RESERVATION_ENABLED} heroVideo={videos.hero} />
      <DressScene>
        <HomeIntro contactEmail={settings.contactEmail} reservationOpen={RESERVATION_ENABLED} />
      </DressScene>
      <StatsBand stats={visibleStats(counts, STATS_CONFIG)} />
      <TestimonialsWall items={testimonials} />
      <FeedbackVoices summary={feedback} />
      <ScrollVideo label={HOME_SCROLL.label} posters={HOME_SCROLL.poster} frames={HOME_SCROLL.frames} beats={HOME_SCROLL.beats} lengthVh={HOME_SCROLL.lengthVh} />
      {/* v0.47 : grille des robes à faire glisser ; tant qu'aucune robe n'est publiée, les grandes cartes de collection restent. */}
      {RESERVATION_ENABLED ? dresses.length > 0 ? <CollectionLoop collections={collections} dresses={dresses} /> : <CollectionsBlock collections={collections} /> : null}
      <AboutTeaser />
      {RESERVATION_ENABLED ? (
        <>
          <CollectionBlock dresses={home.dresses} featured={home.featured} />
          <ProcessusBlock />
          <OccasionsBlock />
          <PhotographersTeaser />
          <CustomTeaser />
          <GalleryBlock />
          <VideosBlock videos={videos.gallery} />
          <FaqExtract rules={info.rules} />
        </>
      ) : (
        <VideosBlock videos={videos.gallery} />
      )}
      <LenooCta whatsappHref={settings.whatsappLink} reservationOpen={RESERVATION_ENABLED} />
      <FinalCta whatsappHref={settings.whatsappLink} reservationOpen={RESERVATION_ENABLED} />
      <SmoothScroll />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: settings.storeName,
          ...(siteUrl ? { url: siteUrl, logo: `${siteUrl.replace(/\/$/, '')}/brand/logo-crochet-fantaisie.jpg` } : {}),
          ...(sameAs.length > 0 ? { sameAs } : {}),
        }}
      />
    </>
  );
}
