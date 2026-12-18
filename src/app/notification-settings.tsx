import { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, Text } from 'react-native';
import { Card, Divider, Row, SectionLabel } from '../components/ui';
import { useAuth } from '../lib/auth';
import { registerForPush, unregisterPush } from '../lib/notifications';
import { supabase, type NotificationSettings } from '../lib/supabase';
import { spacing, type as t, useColors } from '../lib/theme';

type Key = Exclude<keyof NotificationSettings, 'user_id'>;

const categories: { key: Key; title: string; subtitle: string }[] = [
  { key: 'payments', title: 'Paiements', subtitle: 'Envois, réceptions et changements de statut' },
  { key: 'messages', title: 'Messages', subtitle: 'Nouveaux messages reçus' },
  { key: 'account', title: 'Compte et sécurité', subtitle: 'Connexions et modifications du profil' },
];

export default function NotificationSettingsScreen() {
  const c = useColors();
  const { session } = useAuth();
  const userId = session!.user.id;
  const [settings, setSettings] = useState<NotificationSettings | null>(null);

  useEffect(() => {
    supabase
      .from('notification_settings')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle()
      .then(({ data }) =>
        setSettings(
          (data as NotificationSettings | null) ?? { user_id: userId, push_enabled: true, payments: true, messages: true, account: true },
        ),
      );
  }, [userId]);

  async function toggle(key: Key, value: boolean) {
    if (!settings) return;
    const next = { ...settings, [key]: value };
    setSettings(next);
    if (key === 'push_enabled') {
      if (value) {
        const token = await registerForPush(userId);
        if (!token) Alert.alert('Notifications push', "Autorisez les notifications dans les réglages de l'appareil.");
      } else {
        await unregisterPush(userId);
      }
    }
    const { error } = await supabase.from('notification_settings').upsert(next);
    if (error) {
      setSettings(settings);
      Alert.alert('Erreur', "Impossible d'enregistrer vos préférences.");
    }
  }

  if (!settings) return null;

  return (
    <ScrollView style={{ backgroundColor: c.background }} contentContainerStyle={{ padding: spacing.xl }}>
      <Card>
        <Row
          icon="phone-portrait-outline"
          title="Notifications push"
          subtitle="Recevoir des alertes sur cet appareil"
          right={<Switch value={settings.push_enabled} onValueChange={(v) => toggle('push_enabled', v)} trackColor={{ true: c.primary }} />}
        />
      </Card>
      <SectionLabel>Catégories</SectionLabel>
      <Card>
        {categories.map((cat, i) => (
          <Card key={cat.key} style={{ borderWidth: 0 }}>
            {i > 0 ? <Divider /> : null}
            <Row
              title={cat.title}
              subtitle={cat.subtitle}
              right={
                <Switch
                  value={settings[cat.key]}
                  onValueChange={(v) => toggle(cat.key, v)}
                  disabled={!settings.push_enabled}
                  trackColor={{ true: c.primary }}
                />
              }
            />
          </Card>
        ))}
      </Card>
      <Text style={[t.caption, { color: c.textMuted, marginTop: spacing.md }]}>
        Les notifications restent toujours consultables dans le centre de notifications.
      </Text>
    </ScrollView>
  );
}
