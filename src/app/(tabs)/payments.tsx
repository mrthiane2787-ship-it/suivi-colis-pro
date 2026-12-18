import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { TransactionRow } from '../../components/TransactionRow';
import { Button, Card, Divider, Empty, Screen, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { radius, spacing, type as t, useColors } from '../../lib/theme';
import { useTransactions } from '../../lib/useTransactions';

type Filter = 'all' | 'out' | 'in';
const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tout' },
  { key: 'out', label: 'Envoyés' },
  { key: 'in', label: 'Reçus' },
];

export default function Payments() {
  const c = useColors();
  const { session } = useAuth();
  const userId = session!.user.id;
  const { items, loading, reload, counterpart } = useTransactions(userId, 200);
  const [filter, setFilter] = useState<Filter>('all');

  const visible = useMemo(
    () =>
      items.filter((tx) =>
        filter === 'all' ? true : filter === 'out' ? tx.sender_id === userId : tx.recipient_id === userId,
      ),
    [items, filter, userId],
  );

  return (
    <Screen>
      <FlatList
        data={visible}
        keyExtractor={(tx) => tx.id}
        contentContainerStyle={{ padding: spacing.xl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        ListHeaderComponent={
          <View>
            <Title subtitle="Envoyez de l'argent et suivez vos opérations.">Paiements</Title>
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}>
                <Button title="Envoyer" icon="paper-plane-outline" onPress={() => router.push('/send')} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="Contacts" icon="people-outline" variant="secondary" onPress={() => router.push('/contacts')} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl, marginBottom: spacing.md }}>
              {filters.map((f) => {
                const active = f.key === filter;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => setFilter(f.key)}
                    style={{
                      paddingVertical: spacing.sm,
                      paddingHorizontal: spacing.lg,
                      borderRadius: radius.pill,
                      backgroundColor: active ? c.text : c.surface,
                    }}
                  >
                    <Text style={[t.caption, { fontWeight: '600', color: active ? c.background : c.text }]}>{f.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        }
        renderItem={({ item, index }) => (
          <Card
            style={{
              borderRadius: 0,
              borderTopLeftRadius: index === 0 ? radius.lg : 0,
              borderTopRightRadius: index === 0 ? radius.lg : 0,
              borderBottomLeftRadius: index === visible.length - 1 ? radius.lg : 0,
              borderBottomRightRadius: index === visible.length - 1 ? radius.lg : 0,
              borderWidth: 0,
            }}
          >
            {index > 0 ? <Divider /> : null}
            <TransactionRow tx={item} userId={userId} counterpartName={counterpart(item)} />
          </Card>
        )}
        ListEmptyComponent={
          loading ? undefined : (
            <Card>
              <Empty icon="receipt-outline" title="Aucune transaction" text="L'historique de vos paiements s'affichera ici." />
            </Card>
          )
        }
      />
    </Screen>
  );
}
