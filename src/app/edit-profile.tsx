import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Button, Field, SectionLabel } from '../components/ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { spacing, useColors } from '../lib/theme';

export default function EditProfile() {
  const c = useColors();
  const { session, profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone.trim() || null })
      .eq('id', session!.user.id);
    if (!error && password) {
      if (password.length < 8) {
        setSaving(false);
        Alert.alert('Mot de passe trop court', 'Utilisez au moins 8 caractères.');
        return;
      }
      const res = await supabase.auth.updateUser({ password });
      if (res.error) {
        setSaving(false);
        Alert.alert('Erreur', 'Le mot de passe n’a pas pu être modifié.');
        return;
      }
    }
    setSaving(false);
    if (error) {
      Alert.alert('Erreur', error.code === '23505' ? 'Ce numéro est déjà utilisé.' : 'Enregistrement impossible.');
      return;
    }
    await refreshProfile();
    router.back();
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl }} keyboardShouldPersistTaps="handled">
        <Field label="Nom complet" value={fullName} onChangeText={setFullName} autoComplete="name" />
        <Field label="Téléphone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
        <Field label="E-mail" value={session?.user.email ?? ''} editable={false} />
        <SectionLabel>Sécurité</SectionLabel>
        <Field
          label="Nouveau mot de passe (laisser vide pour ne pas changer)"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
        />
        <Button title="Enregistrer" onPress={save} loading={saving} disabled={!fullName.trim()} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
