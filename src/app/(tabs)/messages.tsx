import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { Avatar, Card, Divider, Empty, IconButton, Row, Screen, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { formatDate } from '../../lib/contact';
import { supabase } from '../../lib/supabase';
import { spacing, type as t, useColors } from '../../lib/theme';

type InboxItem = {
  conversation_id: string;
  other_user_id: string;
  other_name: string;
  other_phone: string | null;
  last_body: string | null;
  last_at: string | null;
  unread_count: number;
};

export default function Messages() {
  const c = useColors();
  const { session } = useAuth();
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.rpc('inbox');
    setItems((data as InboxItem[] | null) ?? []);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Rafraîchit la boîte de réception à chaque nouveau message reçu.
  useEffect(() => {
    const channel = supabase
      .channel('inbox')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load, session?.user.id]);

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(i) => i.conversation_id}
        contentContainerStyle={{ padding: spacing.xl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListHeaderComponent={
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Title subtitle="Vos conversations privées.">Messages</Title>
            <IconButton icon="create-outline" label="Nouvelle conversation" onPress={() => router.push('/contacts')} />
          </View>
        }
        ItemSeparatorComponent={Divider}
        renderItem={({ item }) => (
          <Card style={{ borderRadius: 0, borderWidth: 0 }}>
            <Row
              left={<Avatar name={item.other_name} />}
              title={item.other_name}
              subtitle={item.last_body ?? 'Nouvelle conversation'}
              onPress={() => router.push({ pathname: '/conversation/[id]', params: { id: item.conversation_id } })}
              right={
                <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
                  {item.last_at ? <Text style={[t.caption, { color: c.textMuted }]}>{formatDate(item.last_at)}</Text> : null}
                  {item.unread_count > 0 ? (
                    <View style={{ backgroundColor: c.primary, borderRadius: 10, minWidth: 20, paddingHorizontal: 6, alignItems: 'center' }}>
                      <Text style={{ color: c.onPrimary, fontSize: 12, fontWeight: '700' }}>{item.unread_count}</Text>
                    </View>
                  ) : null}
                </View>
              }
            />
          </Card>
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <Card>
              <Empty icon="chatbubbles-outline" title="Aucune conversation" text="Touchez le crayon pour écrire à un contact." />
            </Card>
          )
        }
      />
    </Screen>
  );
}
