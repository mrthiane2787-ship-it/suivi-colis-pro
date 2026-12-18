import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { formatDate } from '../lib/contact';
import { formatAmount, statusLabel } from '../lib/payments';
import type { Transaction } from '../lib/supabase';
import { type as t, useColors } from '../lib/theme';
import { Row } from './ui';

export function TransactionRow({
  tx,
  userId,
  counterpartName,
}: {
  tx: Transaction;
  userId: string;
  counterpartName?: string;
}) {
  const c = useColors();
  const outgoing = tx.sender_id === userId;
  return (
    <Row
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: tx.id } })}
      left={
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: c.surfaceMuted,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={outgoing ? 'arrow-up' : 'arrow-down'} size={18} color={outgoing ? c.text : c.success} />
        </View>
      }
      title={counterpartName ?? (outgoing ? 'Envoi' : 'Réception')}
      subtitle={`${formatDate(tx.created_at)} · ${statusLabel[tx.status] ?? tx.status}`}
      right={
        <Text style={[t.body, { fontWeight: '600', color: outgoing ? c.text : c.success }]}>
          {outgoing ? '−' : '+'}
          {formatAmount(tx.amount, tx.currency)}
        </Text>
      }
    />
  );
}
