import { router } from 'expo-router';
import { Alert, Linking } from 'react-native';
import { supabase } from './supabase';

/** Lance un appel téléphonique via le composeur natif. */
export async function callPhone(phone: string | null | undefined) {
  if (!phone) {
    Alert.alert('Appel impossible', "Ce contact n'a pas renseigné de numéro de téléphone.");
    return;
  }
  const url = `tel:${phone.replace(/[^\d+]/g, '')}`;
  const can = await Linking.canOpenURL(url);
  if (!can) {
    Alert.alert('Appel impossible', "Cet appareil ne peut pas passer d'appels.");
    return;
  }
  await Linking.openURL(url);
}

/** Ouvre (ou crée) la conversation privée avec un autre utilisateur. */
export async function openConversationWith(otherUserId: string) {
  const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
    other_user: otherUserId,
  });
  if (error || !data) {
    Alert.alert('Erreur', "Impossible d'ouvrir la conversation.");
    return;
  }
  router.push({ pathname: '/conversation/[id]', params: { id: String(data) } });
}

export function initials(name: string | null | undefined) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function formatDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
