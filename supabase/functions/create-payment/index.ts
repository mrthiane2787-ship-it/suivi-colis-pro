// Fonction Edge : crée une transaction et la transmet au prestataire configuré.
// Répond 501 tant que le propriétaire n'a pas configuré de prestataire.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import { getConfiguredProvider } from '../_shared/providers.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ message: 'Méthode non autorisée' }, 405);

  const configured = getConfiguredProvider();
  if (!configured) return json({ message: 'Aucun prestataire de paiement configuré.' }, 501);

  const url = Deno.env.get('SUPABASE_URL')!;
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Authentifie l'appelant à partir de son jeton.
  const jwt = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: auth, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !auth.user) return json({ message: 'Non authentifié' }, 401);
  const senderId = auth.user.id;

  let input: { recipientId?: string; amount?: number; currency?: string; note?: string };
  try {
    input = await req.json();
  } catch {
    return json({ message: 'Requête invalide' }, 400);
  }

  const amount = Number(input.amount);
  const currency = String(input.currency ?? '').toUpperCase();
  const allowedCurrency = Deno.env.get('PAYMENT_CURRENCY')?.toUpperCase();
  if (!input.recipientId || input.recipientId === senderId) return json({ message: 'Destinataire invalide' }, 400);
  if (!Number.isFinite(amount) || amount <= 0) return json({ message: 'Montant invalide' }, 400);
  if (!/^[A-Z]{3}$/.test(currency) || (allowedCurrency && currency !== allowedCurrency)) {
    return json({ message: 'Devise non prise en charge' }, 400);
  }

  const { data: recipient } = await admin.from('profiles').select('id').eq('id', input.recipientId).maybeSingle();
  if (!recipient) return json({ message: 'Destinataire introuvable' }, 404);

  const { data: tx, error } = await admin
    .from('transactions')
    .insert({
      sender_id: senderId,
      recipient_id: input.recipientId,
      amount,
      currency,
      note: input.note?.slice(0, 140) ?? null,
      provider: configured.key,
      status: 'pending',
    })
    .select('id')
    .single();
  if (error || !tx) return json({ message: 'Création de la transaction impossible' }, 500);

  try {
    const result = await configured.provider.charge({
      transactionId: tx.id,
      senderId,
      recipientId: input.recipientId,
      amount,
      currency,
      note: input.note,
    });
    await admin.from('transactions').update({ status: result.status, provider_reference: result.reference }).eq('id', tx.id);
    return json({ transaction_id: tx.id, status: result.status });
  } catch (e) {
    console.error('Erreur prestataire', e);
    await admin.from('transactions').update({ status: 'failed' }).eq('id', tx.id);
    return json({ transaction_id: tx.id, status: 'failed', message: 'Le prestataire a refusé le paiement.' });
  }
});
