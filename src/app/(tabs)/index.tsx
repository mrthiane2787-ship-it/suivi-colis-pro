import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { TransactionRow } from '../../components/TransactionRow';
import { Avatar, Card, Divider, Empty, IconButton, type IconName, Screen, SectionLabel } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { callPhone, openConversationWith } from '../../lib/contact';
import { supabase, type Profile } from '../../lib/supabase';
import { radius, spacing, type as t, useColors } from '../../lib/theme';
import { useTransactions } from '../../lib/useTransactions';

const actions: { icon: IconName; label: string; href: '/send' | '/contacts' | '/messages' | '/payments' }[] = [
  { icon: 'paper-plane-outline', label: 'Envoyer', href: '/send' },
  { icon: 'people-outline', label: 'Contacts', href: '/contacts' },
  { icon: 'chatbubble-outline', label: 'Discuter', href: '/messages' },
  { icon: 'receipt-outline', label: 'Historique', href: '/payments' },
];

export default function Home() {
  const c = useColors();
  const { session, profile } = useAuth();
  const userId = session?.user.id;
  const { items, counterpart, reload } = useTransactions(userId, 5);
  const [contacts, setContacts] = useState<Profile[]>([]);
  const [unread, setUnread] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const loadExtras = useCallback(async () => {
    if (!userId) return;
    const [{ data: recent }, { count }] = await Promise.all([
      supabase.rpc('recent_contacts', { max_count: 8 }),
      supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
    ]);
    setContacts((recent as Profile[] | null) ?? []);
    setUnread(count ?? 0);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadExtras();
    }, [loadExtras]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([reload(), loadExtras()]);
    setRefreshing(false);
  }

  const firstName = profile?.full_name?.split(' ')[0];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={[t.caption, { color: c.textMuted }]}>Bonjour</Text>
            <Text style={[t.title, { color: c.text }]}>{firstName ?? 'Bienvenue'}</Text>
          </View>
          <View>
            <IconButton icon="notifications-outline" label="Notifications" tone="muted" onPress={() => router.push('/notifications')} />
            {unread > 0 ? (
              <View style={[styles.badge, { backgroundColor: c.danger, borderColor: c.background }]}>
                <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
              </View>
            ) : null}
          </View>
        </View>

        <Card style={{ padding: spacing.lg, backgroundColor: c.primary, borderWidth: 0 }}>
          <Text style={[t.label, { color: 'rgba(255,255,255,0.75)' }]}>Votre espace CF</Text>
          <Text style={[t.heading, { color: '#fff', marginTop: spacing.sm }]}>
            Payez, échangez et restez en contact avec vos proches.
          </Text>
          <View style={styles.actions}>
            {actions.map((a) => (
              <Pressable
                key={a.label}
                accessibilityRole="button"
                onPress={() => router.push(a.href)}
                style={({ pressed }) => [styles.action, { opacity: pressed ? 0.7 : 1 }]}
              >
                <View style={styles.actionIcon}>
                  <Ionicons name={a.icon} size={22} color="#fff" />
                </View>
                <Text style={[t.caption, { color: '#fff', fontWeight: '600' }]}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <SectionLabel
          action={
            <Pressable onPress={() => router.push('/contacts')} hitSlop={8}>
              <Text style={[t.caption, { color: c.primary, fontWeight: '600' }]}>Tout voir</Text>
            </Pressable>
          }
        >
          Contacts récents
        </SectionLabel>
        {contacts.length === 0 ? (
          <Card>
            <Empty icon="people-outline" title="Aucun contact récent" text="Recherchez une personne pour lui écrire ou l'appeler." />
          </Card>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
            {contacts.map((p) => (
              <Card key={p.id} style={styles.contact}>
                <Avatar name={p.full_name} size={48} />
                <Text style={[t.caption, { color: c.text, fontWeight: '600', marginTop: spacing.sm }]} numberOfLines={1}>
                  {p.full_name.split(' ')[0]}
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                  <IconButton icon="call-outline" label={`Appeler ${p.full_name}`} onPress={() => callPhone(p.phone)} />
                  <IconButton icon="chatbubble-outline" label={`Écrire à ${p.full_name}`} onPress={() => openConversationWith(p.id)} />
                </View>
              </Card>
            ))}
          </ScrollView>
        )}

        <SectionLabel
          action={
            <Pressable onPress={() => router.push('/payments')} hitSlop={8}>
              <Text style={[t.caption, { color: c.primary, fontWeight: '600' }]}>Historique</Text>
            </Pressable>
          }
        >
          Activité récente
        </SectionLabel>
        <Card>
          {items.length === 0 ? (
            <Empty icon="receipt-outline" title="Aucune transaction" text="Vos paiements apparaîtront ici." />
          ) : (
            items.map((tx, i) => (
              <View key={tx.id}>
                {i > 0 ? <Divider /> : null}
                <TransactionRow tx={tx} userId={userId!} counterpartName={counterpart(tx)} />
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl },
  action: { alignItems: 'center', gap: spacing.xs, flex: 1 },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contact: { width: 112, alignItems: 'center', padding: spacing.md },
});
