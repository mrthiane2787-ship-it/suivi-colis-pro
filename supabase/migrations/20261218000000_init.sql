-- CF — schéma initial : profils, messagerie, notifications, transactions.
-- Toutes les tables sont protégées par Row Level Security (RLS).
-- Les transactions ne sont jamais écrites par l'application mobile :
-- seule la fonction Edge `create-payment` (clé service_role) peut les créer.

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Profils
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text unique check (phone is null or phone ~ '^\+?[0-9 ]{6,20}$'),
  avatar_url text,
  created_at timestamptz not null default now()
);
create index profiles_name_trgm on public.profiles using gin (full_name gin_trgm_ops);

alter table public.profiles enable row level security;

-- Les utilisateurs connectés peuvent voir les autres profils (nom, téléphone)
-- afin de les contacter ; chacun ne modifie que le sien.
create policy "profils lisibles par les utilisateurs connectés"
  on public.profiles for select to authenticated using (true);
create policy "chacun modifie son profil"
  on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Jetons push : privés, jamais visibles par les autres utilisateurs.
create table public.push_tokens (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null,
  updated_at timestamptz not null default now()
);
alter table public.push_tokens enable row level security;
create policy "jeton push personnel"
  on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Préférences de notification
-- ---------------------------------------------------------------------------
create table public.notification_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  push_enabled boolean not null default true,
  payments boolean not null default true,
  messages boolean not null default true,
  account boolean not null default true
);
alter table public.notification_settings enable row level security;
create policy "préférences personnelles"
  on public.notification_settings for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Création automatique du profil à l'inscription.
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), '')
  );
  insert into public.notification_settings (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('payment', 'message', 'account', 'system')),
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;

create policy "notifications personnelles (lecture)"
  on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications personnelles (marquer lu)"
  on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Seule la colonne read_at est modifiable par l'utilisateur.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------
-- Messagerie
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  last_message_at timestamptz
);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);

-- Fonction utilitaire (security definer pour éviter la récursion RLS).
create function public.is_member(conv uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = conv and user_id = auth.uid()
  );
$$;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

create policy "conversations des membres"
  on public.conversations for select to authenticated using (public.is_member(id));
create policy "membres visibles par les membres"
  on public.conversation_members for select to authenticated using (public.is_member(conversation_id));
create policy "messages lisibles par les membres"
  on public.messages for select to authenticated using (public.is_member(conversation_id));
create policy "envoi de messages par les membres"
  on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_member(conversation_id));

-- Ouvre la conversation privée entre l'utilisateur et `other_user` (la crée si besoin).
create function public.get_or_create_direct_conversation(other_user uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  conv uuid;
begin
  if me is null then raise exception 'non authentifié'; end if;
  if other_user = me then raise exception 'conversation avec soi-même impossible'; end if;
  if not exists (select 1 from public.profiles where id = other_user) then
    raise exception 'utilisateur introuvable';
  end if;

  select a.conversation_id into conv
  from public.conversation_members a
  join public.conversation_members b on b.conversation_id = a.conversation_id
  where a.user_id = me and b.user_id = other_user
    and (select count(*) from public.conversation_members c where c.conversation_id = a.conversation_id) = 2
  limit 1;

  if conv is null then
    insert into public.conversations default values returning id into conv;
    insert into public.conversation_members (conversation_id, user_id) values (conv, me), (conv, other_user);
  end if;
  return conv;
end $$;

create function public.mark_conversation_read(conv uuid)
returns void language sql security definer set search_path = '' as $$
  update public.conversation_members set last_read_at = now()
  where conversation_id = conv and user_id = auth.uid();
$$;

-- Boîte de réception : une ligne par conversation, avec dernier message et non-lus.
create function public.inbox()
returns table (
  conversation_id uuid,
  other_user_id uuid,
  other_name text,
  other_phone text,
  last_body text,
  last_at timestamptz,
  unread_count bigint
) language sql stable security definer set search_path = '' as $$
  select
    c.id,
    p.id,
    p.full_name,
    p.phone,
    lm.body,
    coalesce(lm.created_at, c.created_at),
    (select count(*) from public.messages m
      where m.conversation_id = c.id and m.sender_id <> auth.uid() and m.created_at > me.last_read_at)
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  join public.conversation_members o on o.conversation_id = c.id and o.user_id <> me.user_id
  join public.profiles p on p.id = o.user_id
  left join lateral (
    select m.body, m.created_at from public.messages m
    where m.conversation_id = c.id order by m.created_at desc limit 1
  ) lm on true
  where me.user_id = auth.uid()
  order by coalesce(lm.created_at, c.created_at) desc;
$$;

-- Après chaque message : horodatage de la conversation + notification aux autres membres.
create function public.on_message_created()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  sender_name text;
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  select full_name into sender_name from public.profiles where id = new.sender_id;
  insert into public.notifications (user_id, kind, title, body, data)
  select m.user_id, 'message', sender_name, left(new.body, 140),
         jsonb_build_object('conversation_id', new.conversation_id)
  from public.conversation_members m
  where m.conversation_id = new.conversation_id and m.user_id <> new.sender_id;
  return new;
end $$;

create trigger messages_after_insert
  after insert on public.messages
  for each row execute function public.on_message_created();

-- ---------------------------------------------------------------------------
-- Transactions
-- ---------------------------------------------------------------------------
-- Aucune devise ni aucun prestataire n'est imposé : ils sont fournis par la
-- fonction Edge configurée par le propriétaire de l'application.
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid references public.profiles (id) on delete set null,
  recipient_id uuid references public.profiles (id) on delete set null,
  amount numeric(20, 4) not null check (amount > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed', 'cancelled')),
  note text check (note is null or char_length(note) <= 140),
  provider text,
  provider_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index transactions_sender_idx on public.transactions (sender_id, created_at desc);
create index transactions_recipient_idx on public.transactions (recipient_id, created_at desc);
create unique index transactions_provider_ref_idx on public.transactions (provider, provider_reference)
  where provider_reference is not null;

alter table public.transactions enable row level security;
-- Lecture seule pour les parties concernées ; aucune politique d'écriture côté client.
create policy "transactions des parties concernées"
  on public.transactions for select to authenticated
  using (sender_id = auth.uid() or recipient_id = auth.uid());

create function public.on_transaction_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  label text := case new.status
    when 'pending' then 'en attente'
    when 'completed' then 'effectué'
    when 'failed' then 'échoué'
    else 'annulé' end;
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.status = old.status then return new; end if;

  if new.sender_id is not null then
    insert into public.notifications (user_id, kind, title, body, data)
    values (new.sender_id, 'payment', 'Envoi ' || label, null, jsonb_build_object('transaction_id', new.id));
  end if;
  if new.recipient_id is not null and new.status = 'completed' then
    insert into public.notifications (user_id, kind, title, body, data)
    values (new.recipient_id, 'payment', 'Paiement reçu', null, jsonb_build_object('transaction_id', new.id));
  end if;
  return new;
end $$;

create trigger transactions_before_write
  before insert or update on public.transactions
  for each row execute function public.on_transaction_change();

-- ---------------------------------------------------------------------------
-- Contacts
-- ---------------------------------------------------------------------------
create function public.search_profiles(q text)
returns setof public.profiles language sql stable security definer set search_path = '' as $$
  select * from public.profiles
  where id <> auth.uid()
    and char_length(trim(q)) >= 2
    and (full_name ilike '%' || trim(q) || '%'
         or replace(phone, ' ', '') like '%' || replace(trim(q), ' ', '') || '%')
  order by full_name
  limit 30;
$$;

-- Personnes avec qui l'utilisateur a récemment échangé (messages ou paiements).
create function public.recent_contacts(max_count int default 8)
returns setof public.profiles language sql stable security definer set search_path = '' as $$
  with interactions as (
    select o.user_id as other, coalesce(c.last_message_at, c.created_at) as at
    from public.conversation_members me
    join public.conversation_members o on o.conversation_id = me.conversation_id and o.user_id <> me.user_id
    join public.conversations c on c.id = me.conversation_id
    where me.user_id = auth.uid()
    union all
    select case when t.sender_id = auth.uid() then t.recipient_id else t.sender_id end, t.created_at
    from public.transactions t
    where t.sender_id = auth.uid() or t.recipient_id = auth.uid()
  ), ranked as (
    select other, max(at) as at from interactions where other is not null group by other
  )
  select p.* from ranked r join public.profiles p on p.id = r.other
  order by r.at desc
  limit least(greatest(max_count, 1), 50);
$$;

-- Les fonctions ne sont appelables que par les utilisateurs connectés.
revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_member(uuid),
  public.get_or_create_direct_conversation(uuid),
  public.mark_conversation_read(uuid),
  public.inbox(),
  public.search_profiles(text),
  public.recent_contacts(int)
to authenticated;

-- Temps réel pour la messagerie (soumis aux politiques RLS ci-dessus).
alter publication supabase_realtime add table public.messages;
