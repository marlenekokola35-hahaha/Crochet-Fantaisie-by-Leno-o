// Page « À propos » (CDC §17.8, v1.13). Texte fourni par la cliente le 10 déc. 2026, relu pour la clarté (aucun fait ajouté).
// Titres de section : un mot (mise en page éditoriale). Les « croquis de Famich » sont INTERNES : jamais cités sur le site.
export const ABOUT = {
  pageTitle: 'Leno’o',
  pageTag: '(À propos de Crochet Fantaisie by Leno’o)',
  tagline: 'Chaque maille raconte une histoire.',
  sections: [
    {
      id: 'passion',
      title: 'Passion',
      paragraphs: [
        'Tout a commencé en 2022. Kokola Marlène Emmanuella, connue sous le nom de Leno’o et fondatrice de la boutique, est alors en première année de licence. Ce qui n’est qu’une découverte du crochet devient vite bien plus qu’un passe-temps : maille après maille, une passion naît, et elle ne l’a plus quittée.',
        'Avec le temps, Leno’o a appris, essayé, et laissé son imagination créer des pièces toujours plus originales. Aujourd’hui, elle travaille seule, du dessin des modèles à leur confection, en passant par le choix des matières et les finitions.',
        'C’est ainsi qu’est née Crochet Fantaisie by Leno’o : une marque portée par l’envie de faire du crochet bien plus qu’un savoir-faire, une véritable expression de créativité.',
      ],
    },
    {
      id: 'vision',
      title: 'Vision',
      paragraphs: [
        'Chaque création mérite une attention particulière. Le crochet est un art de patience, de précision et d’imagination, où chaque maille donne vie à une idée.',
        'Notre ambition : faire découvrir une autre manière de porter le crochet, à travers des tenues élégantes, originales, pensées pour les moments qui comptent. Cérémonie, anniversaire, shooting ou occasion spéciale : chaque création apporte une touche de caractère et d’authenticité.',
      ],
      figure: { src: '/video/robe-fin.jpg', alt: 'Robe verte en crochet, ornée de perles et de franges, présentée sur un mannequin.' },
    },
    {
      id: 'matiere',
      title: 'Matière',
      paragraphs: [
        'Chaque tenue est faite à la main. De la première esquisse aux dernières finitions, chaque étape demande de la concentration, de la créativité et beaucoup de minutie.',
        'Nous soignons le choix des fils, l’harmonie des couleurs, les textures et les détails qui donnent à chaque modèle son identité. Parce que la beauté se trouve aussi dans le travail qu’on ne voit pas, nous privilégions une confection artisanale où chaque maille compte.',
      ],
      figure: { src: '/video/robe-maille.jpg', alt: 'Mains en train de crocheter un fil vert, un croquis de robe posé à côté.' },
    },
  ],
  closing: {
    title: 'Robes',
    signature: 'Crochet Fantaisie by Leno’o — une passion, un savoir-faire, une création à la fois.',
    ctaOpen: 'Découvrir la collection',
    ctaClosed: 'Être prévenue de l’ouverture',
  },
} as const;
