import Link from 'next/link';

interface Props {
  page: number;
  pages: number;
  total: number;
  /** Adresse de base ; la page s'ajoute en paramètre `page`. Les autres paramètres déjà présents sont conservés par l'appelant. */
  hrefFor: (page: number) => string;
  noun: string;
}

export function AdminPager({ page, pages, total, hrefFor, noun }: Props) {
  if (pages <= 1) return <p className="help-text">{total} {noun}{total > 1 ? 's' : ''}.</p>;
  return (
    <nav className="pagination" aria-label="Pagination">
      {page > 1 ? (
        <Link className="btn btn-quiet btn-small" href={hrefFor(page - 1)}>
          Précédent
        </Link>
      ) : (
        <span />
      )}
      <p className="help-text">
        Page {page} sur {pages} · {total} {noun}{total > 1 ? 's' : ''}
      </p>
      {page < pages ? (
        <Link className="btn btn-quiet btn-small" href={hrefFor(page + 1)}>
          Suivant
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
