/**
 * Registre des prestataires de paiement — À CONFIGURER PAR LE PROPRIÉTAIRE.
 *
 * CF n'intègre volontairement aucun prestataire, aucune devise et aucun frais.
 * Pour activer les paiements :
 *   1. Implémentez un adaptateur `PaymentProvider` pour le prestataire retenu
 *      (en suivant sa documentation officielle).
 *   2. Ajoutez-le à `providers` ci-dessous sous une clé de votre choix.
 *   3. Définissez le secret `PAYMENT_PROVIDER` avec cette clé :
 *        supabase secrets set PAYMENT_PROVIDER=<clé>
 *      ainsi que les identifiants exigés par le prestataire.
 */

export type ChargeInput = {
  transactionId: string;
  senderId: string;
  recipientId: string;
  amount: number;
  currency: string;
  note?: string;
};

export type ChargeOutput = {
  /** Référence unique côté prestataire. */
  reference: string;
  status: 'pending' | 'completed' | 'failed';
};

export interface PaymentProvider {
  /** Lance l'opération auprès du prestataire. */
  charge(input: ChargeInput): Promise<ChargeOutput>;
}

export const providers: Record<string, PaymentProvider> = {
  // exemple: monPrestataire: new MonPrestataireAdapter(Deno.env.get('MON_PRESTATAIRE_API_KEY')!),
};

export function getConfiguredProvider(): { key: string; provider: PaymentProvider } | null {
  const key = Deno.env.get('PAYMENT_PROVIDER');
  if (!key || !providers[key]) return null;
  return { key, provider: providers[key] };
}
