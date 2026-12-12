-- Numéro WhatsApp de la MARQUE (CDC D-42) : +225 07 09 06 25 50. Remplace, une seule fois, le numéro personnel enregistré avant le 12 déc. 2026.
-- Base neuve : la ligne n'existe pas encore à ce stade (le seed la crée ensuite avec ce même numéro), cette requête ne touche alors aucune ligne.
-- Jamais rejouée : `prisma migrate deploy` n'applique une migration qu'une fois, donc un numéro changé ensuite dans « Réglages » est conservé.
UPDATE "StoreSettings" SET "sellerWhatsApp" = '+225 07 09 06 25 50' WHERE "id" = 'singleton';
