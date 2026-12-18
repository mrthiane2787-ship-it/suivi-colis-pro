import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { supabase, type Profile, type Transaction } from './supabase';

/** Charge les transactions de l'utilisateur et les noms des contreparties. */
export function useTransactions(userId: string | undefined, limit = 50) {
  const [items, setItems] = useState<Transaction[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const { data } = await supabase
      .from('transactions')
      .select('*')
      .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
      .order('created_at', { ascending: false })
      .limit(limit);
    const txs = (data as Transaction[] | null) ?? [];
    setItems(txs);

    const ids = [...new Set(txs.flatMap((x) => [x.sender_id, x.recipient_id]).filter((x): x is string => !!x && x !== userId))];
    if (ids.length) {
      const { data: profiles } = await supabase.from('profiles').select('id, full_name').in('id', ids);
      setNames(Object.fromEntries(((profiles as Pick<Profile, 'id' | 'full_name'>[]) ?? []).map((p) => [p.id, p.full_name])));
    }
    setLoading(false);
  }, [userId, limit]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const counterpart = (tx: Transaction) => {
    const other = tx.sender_id === userId ? tx.recipient_id : tx.sender_id;
    return other ? names[other] : undefined;
  };

  return { items, loading, reload: load, counterpart };
}
