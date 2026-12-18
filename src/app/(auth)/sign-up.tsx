import { Link } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Button, Field, Screen, Title } from '../../components/ui';
import { supabase } from '../../lib/supabase';
import { spacing, type as t, useColors } from '../../lib/theme';

export default function SignUp() {
  const c = useColors();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit() {
    if (password.length < 8) {
      Alert.alert('Mot de passe trop court', 'Utilisez au moins 8 caractères.');
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // Lu par le déclencheur SQL handle_new_user pour créer le profil.
      options: { data: { full_name: fullName.trim(), phone: phone.trim() || null } },
    });
    setLoading(false);
    if (error) {
      Alert.alert('Inscription impossible', error.message);
      return;
    }
    if (!data.session) {
      Alert.alert('Vérifiez vos e-mails', 'Un lien de confirmation vous a été envoyé pour activer votre compte.');
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, padding: spacing.xl, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <Title subtitle="Quelques informations pour commencer.">Créer un compte</Title>
          <Field label="Nom complet" value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" />
          <Field
            label="Téléphone (facultatif)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
          />
          <Field
            label="Adresse e-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <Field
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            placeholder="8 caractères minimum"
          />
          <Button title="Créer mon compte" onPress={submit} loading={loading} disabled={!fullName || !email || !password} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
            <Text style={[t.body, { color: c.textMuted }]}>Déjà inscrit ? </Text>
            <Link href="/sign-in" style={[t.body, { color: c.primary, fontWeight: '600' }]}>
              Se connecter
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
