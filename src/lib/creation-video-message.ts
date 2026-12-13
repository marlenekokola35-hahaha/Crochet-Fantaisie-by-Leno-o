// Message WhatsApp qui accompagne la vidéo d'une tenue de création (lot D). Pas d'e-mail ici : la cliente d'une création est jointe par WhatsApp,
// comme le reste du parcours (RM-52). Texte court, sans promesse de délai ni de prix.

const firstName = (fullName: string): string => fullName.trim().split(/\s+/)[0] ?? '';

export function creationVideoMessage(input: { customerName: string; creationTitle: string; videoUrl: string }): string {
  const name = firstName(input.customerName);
  const greeting = name ? `Bonjour ${name},` : 'Bonjour,';
  return `${greeting} voici la vidéo de votre tenue « ${input.creationTitle} » : ${input.videoUrl}\nDites-moi si elle vous convient, ou ce que vous souhaitez changer.`;
}

/** Lien qui ouvre WhatsApp sur la conversation de la cliente avec le message prêt à envoyer. `null` si le numéro n'a pas de chiffres. */
export function creationVideoWhatsappHref(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, '');
  return digits === '' ? null : `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
