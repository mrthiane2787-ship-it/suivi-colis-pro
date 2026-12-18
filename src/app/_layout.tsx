import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { AuthProvider, useAuth } from '../lib/auth';
import { registerForPush } from '../lib/notifications';
import { isBackendConfigured } from '../lib/supabase';
import { spacing, type as t, useColors } from '../lib/theme';

function RootNavigator() {
  const { session, loading } = useAuth();
  const c = useColors();

  useEffect(() => {
    if (session?.user.id) registerForPush(session.user.id).catch(() => {});
  }, [session?.user.id]);

  if (!isBackendConfigured) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, backgroundColor: c.background }}>
        <Text style={[t.title, { color: c.text }]}>Configuration requise</Text>
        <Text style={[t.body, { color: c.textMuted, marginTop: spacing.sm }]}>
          Renseignez EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY dans le fichier .env, puis relancez
          l'application.
        </Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  const signedIn = !!session;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: c.background },
        headerTintColor: c.text,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="conversation/[id]" options={{ title: '' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Détail' }} />
        <Stack.Screen name="send" options={{ title: 'Envoyer', presentation: 'modal' }} />
        <Stack.Screen name="contacts" options={{ title: 'Contacts' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="notification-settings" options={{ title: 'Préférences' }} />
        <Stack.Screen name="edit-profile" options={{ title: 'Modifier le profil' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="auto" />
      <RootNavigator />
    </AuthProvider>
  );
}
