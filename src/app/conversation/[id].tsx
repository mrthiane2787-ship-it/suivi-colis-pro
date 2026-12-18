import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar, IconButton } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { callPhone, formatDate } from '../../lib/contact';
import { supabase, type Message, type Profile } from '../../lib/supabase';
import { radius, spacing, type as t, useColors } from '../../lib/theme';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const me = session!.user.id;
  const [messages, setMessages] = useState<Message[]>([]);
  const [other, setOther] = useState<Profile | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList<Message>>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [{ data: msgs }, { data: members }] = await Promise.all([
        supabase.from('messages').select('*').eq('conversation_id', id).order('created_at', { ascending: false }).limit(200),
        supabase.from('conversation_members').select('user_id, profiles(*)').eq('conversation_id', id).neq('user_id', me),
      ]);
      if (!active) return;
      setMessages((msgs as Message[] | null) ?? []);
      const p = (members?.[0] as unknown as { profiles: Profile } | undefined)?.profiles;
      setOther(p ?? null);
      await supabase.rpc('mark_conversation_read', { conv: id });
    })();

    const channel = supabase
      .channel(`conv:${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` },
        (payload) => {
          const m = payload.new as Message;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [m, ...prev]));
          if (m.sender_id !== me) supabase.rpc('mark_conversation_read', { conv: id });
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [id, me]);

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id: id, sender_id: me, body })
      .select()
      .single();
    setSending(false);
    if (!error && data) {
      setDraft('');
      setMessages((prev) => (prev.some((x) => x.id === data.id) ? prev : [data as Message, ...prev]));
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Avatar name={other?.full_name} size={30} />
              <Text style={[t.heading, { color: c.text }]} numberOfLines={1}>
                {other?.full_name ?? ''}
              </Text>
            </View>
          ),
          headerRight: () => (
            <IconButton icon="call-outline" label={`Appeler ${other?.full_name ?? ''}`} onPress={() => callPhone(other?.phone)} />
          ),
        }}
      />
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: c.background }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <FlatList
          ref={list}
          inverted
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          renderItem={({ item }) => {
            const mine = item.sender_id === me;
            return (
              <View style={{ alignItems: mine ? 'flex-end' : 'flex-start' }}>
                <View
                  style={[
                    styles.bubble,
                    mine
                      ? { backgroundColor: c.primary, borderBottomRightRadius: 4 }
                      : { backgroundColor: c.surface, borderBottomLeftRadius: 4 },
                  ]}
                >
                  <Text style={[t.body, { color: mine ? c.onPrimary : c.text }]}>{item.body}</Text>
                </View>
                <Text style={[t.caption, { color: c.textMuted, fontSize: 11, marginTop: 2 }]}>{formatDate(item.created_at)}</Text>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', padding: spacing.xl, transform: [{ scaleY: -1 }] }}>
              <Text style={[t.caption, { color: c.textMuted }]}>Envoyez le premier message.</Text>
            </View>
          }
        />
        <View
          style={[
            styles.composer,
            { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, spacing.sm) },
          ]}
        >
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Votre message"
            placeholderTextColor={c.textMuted}
            multiline
            style={[t.body, styles.input, { color: c.text, backgroundColor: c.surfaceMuted }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Envoyer"
            onPress={send}
            disabled={!draft.trim() || sending}
            style={[styles.send, { backgroundColor: c.primary, opacity: !draft.trim() || sending ? 0.4 : 1 }]}
          >
            <Ionicons name="arrow-up" size={20} color={c.onPrimary} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: '80%', paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md + 2, borderRadius: radius.lg },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, maxHeight: 120, minHeight: 40, borderRadius: 20, paddingHorizontal: spacing.lg, paddingTop: 10, paddingBottom: 10 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
