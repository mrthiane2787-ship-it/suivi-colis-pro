import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Avatar, Button, Card, Field, Row } from '../components/ui';
import { createPayment } from '../lib/payments';
import { supabase, type Profile } from '../lib/supabase';
import { spacing, type as t, useColors } from '../lib/theme';

/** Devise définie par le propriétaire de l'application (aucune valeur par défaut). */
const CURRENCY = process.env.EXPO_PUBLIC_PAYMENT_CURRENCY?.trim().toUpperCase() ?? '';

export default function Send() {
  const c = useColors();
  const params = useLocalSearchParams<{ recipientId?: string }>();
  const [recipient, setRecipient] = useState<Profile | null>(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<Profile[]>([]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!params.recipientId) return;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', params.recipientId)
      .maybeSingle()
      .then(({ data }) => setRecipient((data as Profile | null) ?? null));
  }, [params.recipientId]);

  useEffect(() => {
    if (recipient || query.trim().length < 2) {
      setMatches([]);
      return;
    }
    const h = setTimeout(async () => {
      const { data } = await supabase.rpc('search_profiles', { q: query.trim() });
      setMatches((data as Profile[] | null) ?? []);
    }, 250);
    return () => clearTimeout(h);
  }, [query, recipient]);

  const value = Number(amount.replace(',', '.'));
  const valid = !!recipient && Number.isFinite(value) && value > 0 && !!CURRENCY;

  async function submit() {
    if (!recipient) return;
    setLoading(true);
    const res = await createPayment({ recipientId: recipient.id, amount: value, currency: CURRENCY, note: note.trim() || undefined });
    setLoading(false);
    if (!res.ok) {
      Alert.alert(res.reason === 'not_configured' ? 'Paiements indisponibles' : 'Échec du paiement', res.message);
      return;
    }
    router.replace({ pathname: '/transaction/[id]', params: { id: res.transactionId } });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl }} keyboardShouldPersistTaps="handled">
        {!CURRENCY ? (
          <Card style={{ padding: spacing.lg, marginBottom: spacing.xl, backgroundColor: c.primarySoft, borderWidth: 0 }}>
            <Text style={[t.body, { color: c.text }]}>
              Les paiements ne sont pas encore configurés. L'administrateur de l'application doit définir la devise et le
              prestataire de paiement.
            </Text>
          </Card>
        ) : null}

        <Text style={[t.label, { color: c.textMuted, marginBottom: spacing.sm }]}>Destinataire</Text>
        {recipient ? (
          <Card style={{ marginBottom: spacing.xl }}>
            <Row
              left={<Avatar name={recipient.full_name} />}
              title={recipient.full_name}
              subtitle={recipient.phone}
              right={<Button title="Changer" variant="ghost" onPress={() => setRecipient(null)} />}
            />
          </Card>
        ) : (
          <View style={{ marginBottom: spacing.md }}>
            <Field label="Nom ou téléphone" value={query} onChangeText={setQuery} autoCorrect={false} />
            {matches.length > 0 ? (
              <Card>
                {matches.map((p) => (
                  <Row key={p.id} left={<Avatar name={p.full_name} size={36} />} title={p.full_name} subtitle={p.phone} onPress={() => setRecipient(p)} />
                ))}
              </Card>
            ) : null}
          </View>
        )}

        <Field
          label={CURRENCY ? `Montant (${CURRENCY})` : 'Montant'}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          style={{ fontSize: 28, fontWeight: '700', height: 64 }}
        />
        <Field label="Motif (facultatif)" value={note} onChangeText={setNote} maxLength={140} />

        <Button title="Confirmer l'envoi" onPress={submit} loading={loading} disabled={!valid} />
        <Text style={[t.caption, { color: c.textMuted, textAlign: 'center', marginTop: spacing.md }]}>
          Les éventuels frais et conditions sont fixés par le prestataire de paiement configuré.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
