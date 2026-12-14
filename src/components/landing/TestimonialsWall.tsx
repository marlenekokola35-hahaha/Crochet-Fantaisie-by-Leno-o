/** Captures de messages de clientes (gérées dans /admin/temoignages). Rien tant qu'il n'y en a pas. */
export function TestimonialsWall({ items }: { items: ReadonlyArray<{ id: string; imageUrl: string; alt: string }> }) {
  if (items.length === 0) return null;
  return (
    <section id="temoignages" className="voices-wall" aria-labelledby="temoignages-titre">
      <h2 id="temoignages-titre">Témoignages</h2>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.imageUrl.replace('/upload/', '/upload/f_auto,q_auto,w_640/')} alt={item.alt} loading="lazy" decoding="async" />
          </li>
        ))}
      </ul>
    </section>
  );
}
