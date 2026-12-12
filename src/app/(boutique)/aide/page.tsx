import { PageShell } from '@/components/shop/PageShell';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AIDE } from '@/content/help-delivery';
import { contentPage } from '@/lib/seo/content-pages';

export const revalidate = 3600;
const page = contentPage('/aide');
export const metadata: Metadata = { title: { absolute: page.title }, description: page.description, alternates: { canonical: page.path } };

export default function AidePage() {
  return (
    <PageShell title={AIDE.title} intro={AIDE.lead}>
      <ul className="help-links">
        {AIDE.links.map((link) => (
          <li key={link.href}>
            <Link href={link.href}><strong>{link.label}</strong></Link>
            <span> — {link.text}</span>
          </li>
        ))}
      </ul>
    </PageShell>
  );
}
