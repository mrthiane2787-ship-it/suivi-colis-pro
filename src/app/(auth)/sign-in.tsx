import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Field, Screen, Title } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { spacing, type as t, useColors } from '../../lib/theme';

export default function SignIn() {
  const c = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) Alert.alert('Connexion impossible', 'Adresse e-mail ou mot de passe incorrect.');
  }

  async function resetPassword() {
    if (!email.trim()) {
      Alert.alert('Mot de passe oublié', "Saisissez d'abord votre adresse e-mail.");
      return;
    }
    await supabase.auth.resetPasswordForEmail(email.trim());
    Alert.alert('E-mail envoyé', 'Si un compte existe, vous recevrez un lien de réinitialisation.');
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: spacing.xl, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <Text style={{ fontSize: 44, fontWeight: '800', color: c.primary, letterSpacing: -1.5, marginBottom: spacing.xl }}>
            CF
          </Text>
          <Title subtitle="Heureux de vous revoir.">Connexion</Title>
          <Field
            label="Adresse e-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            placeholder="vous@exemple.com"
          />
          <Field
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
          />
          <Button title="Se connecter" onPress={submit} loading={loading} disabled={!email || !password} />
          <View style={{ marginTop: spacing.sm }}>
            <Button title="Mot de passe oublié ?" variant="ghost" onPress={resetPassword} />
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
            <Text style={[t.body, { color: c.textMuted }]}>Pas encore de compte ? </Text>
            <Link href="/sign-up" style={[t.body, { color: c.primary, fontWeight: '600' }]}>
              Créer un compte
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
