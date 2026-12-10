import { formatFcfa } from '@/lib/money';

// Textes du paiement en ligne de l'acompte (SasPay) : propositions à valider avec Leno'o. Le bloc ne s'affiche que si le paiement en ligne
// est configuré ET qu'un acompte est attendu. La caution n'est jamais payée en ligne.

export const ONLINE_PAY_TITLE = 'Payer l’acompte en ligne';

export const onlinePayIntro = (amount: number): string =>
  `Pour confirmer votre réservation, réglez l’acompte de ${formatFcfa(amount)} en ligne, en paiement sécurisé par SasPay. Votre réservation est confirmée dès que le paiement est vérifié.`;

export const onlinePayButton = (amount: number): string => `Payer ${formatFcfa(amount)}`;

export const ONLINE_PAY_REDIRECTING = 'Redirection vers le paiement…';

export const ONLINE_PAY_CHECKING = 'Nous vérifions votre paiement auprès de SasPay…';
export const ONLINE_PAY_CHECKING_HINT = 'Cela prend quelques secondes. Gardez cette page ouverte.';
export const ONLINE_PAY_NOT_CONFIRMED =
  'Nous n’avons pas encore reçu la confirmation de SasPay. Si vous avez payé, écrivez-nous sur WhatsApp avec votre référence : nous retrouverons votre paiement.';

export const onlinePayReceived = (amount: number, confirmed: boolean): string =>
  `Acompte reçu en ligne : ${formatFcfa(amount)}.${confirmed ? ' Votre réservation est confirmée.' : ''}`;

export const ONLINE_PAY_ALTERNATIVE = 'Vous préférez payer autrement (Wave, Orange Money, MTN, Moov) ? Leno’o vous donne ses numéros sur WhatsApp.';
