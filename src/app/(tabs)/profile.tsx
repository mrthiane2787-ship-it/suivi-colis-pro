import { router } from 'expo-router';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Avatar, Button, Card, Divider, Row, Screen, SectionLabel } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { unregisterPush } from '../../lib/notifications';
import { spacing, type as t, useColors } from '../../lib/theme';

export default function ProfileScreen() {
  const c = useColors();
  const { session, profile, signOut } = useAuth();

  function confirmSignOut() {
    Alert.alert('Se déconnecter ?', 'Vous devrez saisir à nouveau vos identifiants.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: async () => {
          if (session) await unregisterPush(session.user.id);
          await signOut();
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: spacing.xl }}>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          <Avatar name={profile?.full_name} size={84} />
          <Text style={[t.title, { color: c.text, marginTop: spacing.md }]}>{profile?.full_name ?? '—'}</Text>
          <Text style={[t.body, { color: c.textMuted, marginTop: 2 }]}>{session?.user.email}</Text>
        </View>

        <SectionLabel>Compte</SectionLabel>
        <Card>
          <Row icon="person-outline" title="Informations personnelles" subtitle={profile?.phone ?? 'Aucun téléphone'} onPress={() => router.push('/edit-profile')} />
          <Divider />
          <Row icon="lock-closed-outline" title="Sécurité" subtitle="Changer le mot de passe" onPress={() => router.push('/edit-profile')} />
        </Card>

        <SectionLabel>Préférences</SectionLabel>
        <Card>
          <Row icon="notifications-outline" title="Notifications" subtitle="Paiements, messages, compte" onPress={() => router.push('/notification-settings')} />
          <Divider />
          <Row icon="mail-unread-outline" title="Centre de notifications" onPress={() => router.push('/notifications')} />
        </Card>

        <SectionLabel>Activité</SectionLabel>
        <Card>
          <Row icon="receipt-outline" title="Historique des paiements" onPress={() => router.push('/payments')} />
          <Divider />
          <Row icon="people-outline" title="Contacts" onPress={() => router.push('/contacts')} />
        </Card>

        <View style={{ marginTop: spacing.xl }}>
          <Button title="Se déconnecter" variant="danger" icon="log-out-outline" onPress={confirmSignOut} />
        </View>
      </ScrollView>
    </Screen>
  );
}
