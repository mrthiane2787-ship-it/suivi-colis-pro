/**
 * Couche de paiement — volontairement neutre.
 *
 * L'application ne choisit AUCUN prestataire de paiement, AUCUNE devise et
 * AUCUN frais. Toute opération passe par la fonction Edge Supabase
 * `create-payment`, que le propriétaire de l'application branche sur le
 * prestataire de son choix (voir supabase/functions/create-payment et le README).
 * Tant qu'elle n'est pas configurée, elle répond « not_configured ».
 */
import { supabase } from './supabase';

export type PaymentRequest = {
  recipientId: string;
  amount: number;
  currency: string;
  note?: string;
};

export type PaymentResult =
  | { ok: true; transactionId: string; status: string }
  | { ok: false; reason: 'not_configured' | 'rejected' | 'network'; message: string };

export async function createPayment(req: PaymentRequest): Promise<PaymentResult> {
  const { data, error } = await supabase.functions.invoke('create-payment', { body: req });

  if (error) {
    // L'erreur HTTP 501 signifie que le propriétaire n'a pas encore configuré de prestataire.
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 501) {
      return {
        ok: false,
        reason: 'not_configured',
        message: "Les paiements ne sont pas encore activés par l'administrateur de l'application.",
      };
    }
    return { ok: false, reason: 'network', message: 'Impossible de joindre le service de paiement.' };
  }

  if (!data?.transaction_id) {
    return { ok: false, reason: 'rejected', message: data?.message ?? 'Paiement refusé.' };
  }
  return { ok: true, transactionId: data.transaction_id, status: data.status };
}

/** Affiche un montant avec la devise enregistrée sur la transaction, sans en supposer aucune. */
export function formatAmount(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);
  } catch {
    return `${amount.toLocaleString('fr-FR')} ${currency}`.trim();
  }
}

export const statusLabel: Record<string, string> = {
  pending: 'En attente',
  completed: 'Effectuée',
  failed: 'Échouée',
  cancelled: 'Annulée',
};
