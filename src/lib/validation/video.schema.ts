import { z } from 'zod';
import { VIDEO_SLOTS, VIDEO_SOURCES, VIDEO_TITLE_MAX } from '@/lib/constants/video';
import { VIDEO_LINK_MAX_LENGTH, parseVideoLink } from '@/lib/video-link';

// Saisie d'une vidéo depuis le back-office. Le navigateur peut vérifier le lien pour répondre vite ; le serveur refait TOUT (origine du fichier,
// analyse du lien, emplacement) : rien de ce qui vient du navigateur n'est cru.

const id = z.string().trim().min(1).max(64);

export const videoUploadSchema = z.object({
  url: z.string().trim().url().max(600),
  publicId: z.string().trim().min(1).max(300),
});

export const videoInputSchema = z
  .object({
    slot: z.enum(VIDEO_SLOTS, { errorMap: () => ({ message: 'Choisis où afficher la vidéo.' }) }),
    source: z.enum(VIDEO_SOURCES, { errorMap: () => ({ message: 'Choisis un fichier ou un lien.' }) }),
    title: z.string({ required_error: 'Donne un titre à la vidéo.' }).trim().min(2, 'Le titre est trop court.').max(VIDEO_TITLE_MAX, `Le titre est trop long (${VIDEO_TITLE_MAX} caractères maximum).`),
    productId: id.nullish(),
    creationOrderId: id.nullish(),
    isPublished: z.boolean().default(true),
    upload: videoUploadSchema.nullish(),
    link: z.string().max(VIDEO_LINK_MAX_LENGTH + 100).nullish(),
  })
  .superRefine((value, context) => {
    if (value.source === 'UPLOAD' && !value.upload) context.addIssue({ code: 'custom', path: ['upload'], message: 'Envoie d’abord le fichier vidéo.' });
    if (value.source === 'LINK') {
      if (!value.link || value.link.trim() === '') context.addIssue({ code: 'custom', path: ['link'], message: 'Colle le lien de la vidéo.' });
      else {
        const parsed = parseVideoLink(value.link);
        if (parsed.kind === 'error') context.addIssue({ code: 'custom', path: ['link'], message: parsed.message });
      }
    }
    if (value.slot === 'HOME_HERO' && value.source !== 'UPLOAD') {
      context.addIssue({ code: 'custom', path: ['source'], message: 'Le fond du haut de l’accueil demande un fichier vidéo (lecture automatique sans son). Pour un lien TikTok ou YouTube, choisis « Vidéos de l’accueil ».' });
    }
    if (value.slot === 'DRESS' && !value.productId) context.addIssue({ code: 'custom', path: ['productId'], message: 'Choisis la robe.' });
    if (value.slot === 'CREATION' && !value.creationOrderId) context.addIssue({ code: 'custom', path: ['creationOrderId'], message: 'Choisis la commande de création.' });
    if ((value.slot === 'HOME_HERO' || value.slot === 'HOME_GALLERY') && (value.productId || value.creationOrderId)) {
      context.addIssue({ code: 'custom', path: ['slot'], message: 'Une vidéo de l’accueil n’est liée ni à une robe ni à une commande.' });
    }
    if (value.slot === 'DRESS' && value.creationOrderId) context.addIssue({ code: 'custom', path: ['creationOrderId'], message: 'Une vidéo de robe n’est pas liée à une commande.' });
    if (value.slot === 'CREATION' && value.productId) context.addIssue({ code: 'custom', path: ['productId'], message: 'Une vidéo de création n’est pas liée à une robe.' });
  });

export const videoUpdateSchema = z
  .object({
    title: z.string().trim().min(2, 'Le titre est trop court.').max(VIDEO_TITLE_MAX, `Le titre est trop long (${VIDEO_TITLE_MAX} caractères maximum).`).optional(),
    isPublished: z.boolean().optional(),
  })
  .strict()
  .refine((value) => value.title !== undefined || value.isPublished !== undefined, { message: 'Rien à modifier.' });

export const videoMoveSchema = z.object({ direction: z.enum(['up', 'down']) }).strict();
export const videoLinkCheckSchema = z.object({ url: z.string().max(VIDEO_LINK_MAX_LENGTH + 100) }).strict();

export type VideoFormInput = z.input<typeof videoInputSchema>;
export type VideoData = z.output<typeof videoInputSchema>;
export type VideoUpdatePayload = z.input<typeof videoUpdateSchema>;
export type VideoMovePayload = z.input<typeof videoMoveSchema>;
