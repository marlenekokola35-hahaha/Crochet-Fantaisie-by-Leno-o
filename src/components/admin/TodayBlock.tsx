import Link from 'next/link';
import { creationAdminPath, reservationAdminPath } from '@/lib/constants/reservation-admin';
import { shortDateTime } from '@/lib/rental/desk/display';
import type { TodayBlockView } from '@/lib/rental/desk/views';

interface Props {
  title: string;
  hint: string;
  block: TodayBlockView;
  /** « creation » : les lignes ouvrent une commande de création plutôt qu'une réservation. */
  kind?: 'reservation' | 'creation';
  /** Libellé de l'heure affichée devant la date (livraison, retour, échéance…). */
  atLabel?: string;
  urgent?: boolean;
}

/** Un bloc de l'écran « Aujourd'hui » : un titre, le nombre d'éléments, puis les premiers (touche pour ouvrir la fiche). Rien s'il est vide. */
export function TodayBlock({ title, hint, block, kind = 'reservation', atLabel, urgent = false }: Props) {
  if (block.count === 0) return null;
  const hidden = block.count - block.items.length;
  return (
    <section className="todo-block" aria-label={title}>
      <h3>
        {title} <span className={urgent ? 'badge badge-warn' : 'todo-count'}>{block.count}</span>
      </h3>
      <p className="help-text">{hint}</p>
      <ul className="order-list">
        {block.items.map((item) => (
          <li key={item.id}>
            <Link href={kind === 'creation' ? creationAdminPath(item.id) : reservationAdminPath(item.id)} className="order-row">
              <span className="order-row-head">
                <strong>{item.customerName}</strong>
                <span className="help-text">
                  {item.dresses} · {item.reference}
                </span>
              </span>
              <span className="order-row-meta">
                <span className="help-text">
                  {item.at ? `${atLabel ? `${atLabel} ` : ''}${shortDateTime(item.at)}` : ''}
                  {item.at && item.detail ? ' · ' : ''}
                  {item.detail ?? ''}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="help-text">… et {hidden} autre{hidden > 1 ? 's' : ''}.</p>}
    </section>
  );
}
