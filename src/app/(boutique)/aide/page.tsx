import type { Metadata } from 'next';
import Link from 'next/link';
import { AIDE } from '@/content/help-delivery';
import { contentPage } from '@/lib/seo/content-pages';
import { SwashTitle } from '@/components/shop/SwashText';

export const revalidate = 3600;
const page = contentPage('/aide');
export const metadata: Metadata = { title: { absolute: page.title }, description: page.description, alternates: { canonical: page.path } };

export default function AidePage() {
  return (
    <article className="container section page-narrow" aria-labelledby="aide-title">
      <h1 id="aide-title"><SwashTitle text={AIDE.title} /></h1>
      <p className="lead">{AIDE.lead}</p>
      <ul className="help-links">
        {AIDE.links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}><strong>{link.label}</strong></Link>
            <span> — {link.text}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
