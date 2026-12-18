// Fonction Edge : envoie une notification push Expo pour chaque ligne insérée
// dans `public.notifications`. À brancher via un « Database Webhook » Supabase
// (table notifications, événement INSERT) en ajoutant l'en-tête
// `x-webhook-secret` égal au secret PUSH_WEBHOOK_SECRET.
import { createClient } from 'jsr:@supabase/supabase-js@2';

type NotificationRow = {
  id: string;
  user_id: string;
  kind: 'payment' | 'message' | 'account' | 'system';
  title: string;
  body: string | null;
  data: Record<string, unknown>;
};

const categoryColumn: Record<NotificationRow['kind'], string | null> = {
  payment: 'payments',
  message: 'messages',
  account: 'account',
  system: null,
};

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-webhook-secret') !== secret) return new Response('Interdit', { status: 403 });

  const payload = await req.json();
  const row = payload.record as NotificationRow | undefined;
  if (!row) return new Response('Aucun enregistrement', { status: 400 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const [{ data: settings }, { data: token }] = await Promise.all([
    admin.from('notification_settings').select('*').eq('user_id', row.user_id).maybeSingle(),
    admin.from('push_tokens').select('token').eq('user_id', row.user_id).maybeSingle(),
  ]);

  const column = categoryColumn[row.kind];
  if (!token?.token || !settings?.push_enabled || (column && settings[column] === false)) {
    return new Response('Ignoré', { status: 200 });
  }

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ to: token.token, title: row.title, body: row.body ?? undefined, data: row.data, sound: 'default' }),
  });
  return new Response(await res.text(), { status: res.ok ? 200 : 502 });
});
