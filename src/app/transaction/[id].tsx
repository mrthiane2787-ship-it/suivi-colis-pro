import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Avatar, Button, Card, Divider, Row } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { callPhone, openConversationWith } from '../../lib/contact';
import { formatAmount, statusLabel } from '../../lib/payments';
import { supabase, type Profile, type Transaction } from '../../lib/supabase';
import { spacing, type as t, useColors } from '../../lib/theme';

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = useColors();
  const { session } = useAuth();
  const me = session!.user.id;
  const [tx, setTx] = useState<Transaction | null>(null);
  const [other, setOther] = useState<Profile | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('transactions').select('*').eq('id', id).maybeSingle();
      const found = data as Transaction | null;
      setTx(found);
      const otherId = found ? (found.sender_id === me ? found.recipient_id : found.sender_id) : null;
      if (otherId) {
        const { data: p } = await supabase.from('profiles').select('*').eq('id', otherId).maybeSingle();
        setOther(p as Profile | null);
      }
    })();
  }, [id, me]);

  if (!tx) return <View style={{ flex: 1, backgroundColor: c.background }} />;
  const outgoing = tx.sender_id === me;

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: spacing.xl }}>
      <View style={{ alignItems: 'center', marginBottom: spacing.xl }}>
        <Text style={[t.caption, { color: c.textMuted }]}>{outgoing ? 'Montant envoyé' : 'Montant reçu'}</Text>
        <Text style={{ fontSize: 40, fontWeight: '700', letterSpacing: -1, color: outgoing ? c.text : c.success, marginTop: spacing.xs }}>
          {outgoing ? '−' : '+'}
          {formatAmount(tx.amount, tx.currency)}
        </Text>
        <Text style={[t.body, { color: c.textMuted, marginTop: spacing.xs }]}>{statusLabel[tx.status] ?? tx.status}</Text>
      </View>

      <Card>
        <Row left={<Avatar name={other?.full_name} size={36} />} title={other?.full_name ?? '—'} subtitle={outgoing ? 'Destinataire' : 'Expéditeur'} />
        <Divider />
        <Row icon="calendar-outline" title={new Date(tx.created_at).toLocaleString('fr-FR')} subtitle="Date" />
        {tx.note ? (
          <>
            <Divider />
            <Row icon="document-text-outline" title={tx.note} subtitle="Motif" />
          </>
        ) : null}
        {tx.provider_reference ? (
          <>
            <Divider />
            <Row icon="barcode-outline" title={tx.provider_reference} subtitle="Référence" />
          </>
        ) : null}
      </Card>

      {other ? (
        <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl }}>
          <View style={{ flex: 1 }}>
            <Button title="Appeler" icon="call-outline" variant="secondary" onPress={() => callPhone(other.phone)} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Message" icon="chatbubble-outline" variant="secondary" onPress={() => openConversationWith(other.id)} />
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}
