import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Avatar, Card, Divider, Empty, Field, IconButton, Row } from '../components/ui';
import { callPhone, openConversationWith } from '../lib/contact';
import { supabase, type Profile } from '../lib/supabase';
import { spacing, useColors } from '../lib/theme';

export default function Contacts() {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Profile[]>([]);

  useEffect(() => {
    const handle = setTimeout(async () => {
      const q = query.trim();
      const { data } = q.length >= 2
        ? await supabase.rpc('search_profiles', { q })
        : await supabase.rpc('recent_contacts', { max_count: 30 });
      setResults((data as Profile[] | null) ?? []);
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <FlatList
        data={results}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: spacing.xl }}
        ListHeaderComponent={
          <Field
            label="Rechercher par nom ou téléphone"
            value={query}
            onChangeText={setQuery}
            placeholder="Ex. Awa, +221…"
            autoCorrect={false}
          />
        }
        ItemSeparatorComponent={Divider}
        renderItem={({ item }) => (
          <Card style={{ borderRadius: 0, borderWidth: 0 }}>
            <Row
              left={<Avatar name={item.full_name} />}
              title={item.full_name}
              subtitle={item.phone}
              right={
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <IconButton icon="call-outline" label={`Appeler ${item.full_name}`} onPress={() => callPhone(item.phone)} />
                  <IconButton icon="chatbubble-outline" label={`Écrire à ${item.full_name}`} onPress={() => openConversationWith(item.id)} />
                  <IconButton
                    icon="paper-plane-outline"
                    label={`Envoyer de l'argent à ${item.full_name}`}
                    onPress={() => router.push({ pathname: '/send', params: { recipientId: item.id } })}
                  />
                </View>
              }
            />
          </Card>
        )}
        ListEmptyComponent={
          <Card>
            <Empty
              icon="search-outline"
              title={query.trim().length >= 2 ? 'Aucun résultat' : 'Aucun contact récent'}
              text="Recherchez un utilisateur CF par son nom ou son numéro."
            />
          </Card>
        }
      />
    </View>
  );
}
