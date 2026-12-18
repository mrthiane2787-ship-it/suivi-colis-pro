import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { Button, Card, Divider, Empty, Row, type IconName } from '../components/ui';
import { formatDate } from '../lib/contact';
import { supabase, type AppNotification } from '../lib/supabase';
import { spacing, useColors } from '../lib/theme';

const icons: Record<AppNotification['kind'], IconName> = {
  payment: 'wallet-outline',
  message: 'chatbubble-outline',
  account: 'person-outline',
  system: 'information-circle-outline',
};

export default function NotificationsScreen() {
  const c = useColors();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
    setItems((data as AppNotification[] | null) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function markAllRead() {
    await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    load();
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: spacing.xl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListHeaderComponent={
          <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }}>
            <View style={{ flex: 1 }}>
              <Button title="Tout marquer comme lu" variant="secondary" onPress={markAllRead} disabled={!items.some((n) => !n.read_at)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button title="Préférences" variant="ghost" icon="options-outline" onPress={() => router.push('/notification-settings')} />
            </View>
          </View>
        }
        ItemSeparatorComponent={Divider}
        renderItem={({ item }) => (
          <Card style={{ borderRadius: 0, borderWidth: 0, opacity: item.read_at ? 0.6 : 1 }}>
            <Row
              icon={icons[item.kind]}
              title={item.title}
              subtitle={[item.body, formatDate(item.created_at)].filter(Boolean).join(' · ')}
              right={!item.read_at ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary }} /> : undefined}
            />
          </Card>
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <Card>
              <Empty icon="notifications-off-outline" title="Aucune notification" />
            </Card>
          )
        }
      />
    </View>
  );
}
