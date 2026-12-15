// Page « À propos » (CDC §17.8, v1.13). Texte fourni par la cliente le 10 déc. 2026, relu pour la clarté (aucun fait ajouté).
// Titres de section : un mot (mise en page éditoriale). Les « croquis de Famich » sont INTERNES : jamais cités sur le site.
export const ABOUT = {
  pageTitle: 'Leno’o',
  /** Le même titre, avec le N en calligraphie (accolades : voir SwashText). */
  pageTitleSwash: 'Le{n}o’o',
  pageTag: '(À propos de Crochet Fantaisie by Leno’o)',
  tagline: 'Chaque maille raconte une histoire.',
  sections: [
    {
      id: 'passion',
      title: 'Passion',
      paragraphs: [
        'Tout commence en 2022. Kokola Marlène Emmanuella, connue sous le nom de Leno’o, découvre le crochet alors qu’elle est en première année de licence. Ce qui n’est au départ qu’une découverte devient rapidement bien plus qu’un passe-temps. Maille après maille, une passion prend forme et ne la quitte plus.',
        'Au fil du temps, Leno’o apprend, expérimente et laisse son imagination donner naissance à des créations toujours plus originales. Du premier dessin aux dernières finitions, elle développe seule son savoir-faire et façonne progressivement son propre univers créatif.',
        'C’est ainsi qu’est née Crochet Fantaisie by Leno’o : une marque portée par la passion du fait main, l’envie de créer et la volonté de faire du crochet une véritable expression artistique.',
      ],
      figure: { src: '/brand/lenoo-portrait.webp', alt: 'Portrait de Leno’o' },
      side: 'droite',
    },
    {
      id: 'vision',
      title: 'Vision',
      paragraphs: [
        'Chaque création mérite une attention particulière.',
        'Pour Leno’o, le crochet est un art qui demande patience, précision et imagination. Chaque maille participe à donner vie à une idée, chaque détail contribue à révéler le caractère d’une création.',
        'Son ambition est de proposer une autre manière de vivre l’élégance à travers des pièces artisanales, originales et pensées pour les moments qui comptent.',
        'Mariage, anniversaire, cérémonie, gala ou shooting : chaque occasion devient une invitation à porter une création qui exprime une personnalité et laisse un souvenir.',
      ],
      figure: { src: '/video/robe-fin.jpg', alt: 'Robe verte en crochet, ornée de perles et de franges, présentée sur un mannequin.' },
      side: 'gauche',
    },
    {
      id: 'matiere',
      title: 'Matière',
      paragraphs: [
        'Chaque création prend forme à la main.',
        'De la première esquisse aux dernières finitions, chaque étape demande de la concentration, de la créativité et beaucoup de minutie.',
        'Le choix des fils, l’harmonie des couleurs, les textures et les détails participent à l’identité de chaque modèle. Rien n’est laissé au hasard : chaque assemblage, chaque finition et chaque maille contribuent à donner vie à une pièce singulière.',
        'Parce que la beauté réside aussi dans le travail que l’on ne voit pas immédiatement, Leno’o accorde une attention particulière à la confection artisanale et à la qualité de ses réalisations.',
      ],
      figure: { src: '/video/robe-maille.jpg', alt: 'Mains en train de crocheter un fil vert, un croquis de robe posé à côté.' },
      side: 'droite',
    },
  ],
  closing: {
    title: 'Robes',
    paragraphs: [
        'Aujourd’hui, Crochet Fantaisie by Leno’o donne une nouvelle dimension à son univers avec une collection de robes événementielles confectionnées avec soin.',
        'Des créations imaginées pour les mariages, les soirées, les anniversaires et les grandes occasions, proposées à la location à Bouaké pour permettre à chacune de porter une tenue d’exception le temps d’un événement.',
        'Pour celles qui souhaitent une pièce qui leur ressemble davantage, Leno’o propose également des créations sur mesure, destinées à la location ou à l’achat.',
        'De la première idée à la tenue achevée, chaque projet est une nouvelle occasion de donner forme à la créativité.',
        'Crochet Fantaisie by Leno’o : une passion, un savoir-faire et des créations pensées pour les moments qui comptent.',
    ],
    signature: 'L’élégance prend forme, maille après maille.',
    ctaOpen: 'Découvrir la collection',
    ctaClosed: 'Être prévenue de l’ouverture',
  },
} as const;
