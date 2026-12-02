import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../apps/mobile/src/features/auth/AuthContext';
import { useToast } from '../../apps/mobile/src/components/ToastProvider';

export default function EditProfileScreen() {
  const router = useRouter();
  const { displayName, email, isDemo, updateDisplayName } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState(displayName);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const save = async () => {
    const normalizedName = name.trim().replace(/\s+/g, ' ');
    if (normalizedName.length < 2) { setError('Enter a name with at least 2 characters.'); return; }
    setError(''); setIsSaving(true);
    const result = await updateDisplayName(normalizedName);
    setIsSaving(false);
    if (result.error) { setError(result.error); return; }
    showToast('Profile changes saved');
    router.back();
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.backButton}><Ionicons name="arrow-back" size={21} color="#2F4434" /></Pressable>
          <Text style={styles.headerTitle}>Edit profile</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.avatar}><Ionicons name="person" size={29} color="#55714A" /></View>
          <Text style={styles.title}>Personal information</Text>
          <Text style={styles.subtitle}>Keep your account details up to date.</Text>

          <View style={styles.card}>
            <Text style={styles.label}>Full name</Text>
            <TextInput accessibilityLabel="Full name" autoCapitalize="words" autoComplete="name" maxLength={60} placeholder="Your full name" placeholderTextColor="#98A198" returnKeyType="done" value={name} onChangeText={setName} style={styles.input} onSubmitEditing={save} />
            <Text style={styles.helper}>This name appears on your profile and schedule.</Text>
            <View style={styles.separator} />
            <Text style={styles.label}>Email address</Text>
            <View style={styles.readOnlyInput}><Text style={styles.email}>{email ?? 'Not available in demo'}</Text><Ionicons name="lock-closed-outline" size={16} color="#95A095" /></View>
            <Text style={styles.helper}>Email changes are managed through account settings.</Text>
          </View>

          {isDemo ? <View style={styles.demoNotice}><Ionicons name="information-circle-outline" size={18} color="#667B5B" /><Text style={styles.demoNoticeText}>You are in preview mode. Your name is saved on this device only.</Text></View> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={isSaving} onPress={save} style={[styles.saveButton, isSaving && styles.disabled]}>
            {isSaving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>Save changes</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" disabled={isSaving} onPress={() => router.back()} style={styles.cancelButton}><Text style={styles.cancelText}>Cancel</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: '#F4F6F2' },
  header: { height: 52, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20 }, backButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#E9EEE5' }, headerTitle: { flex: 1, marginLeft: 13, color: '#283A2D', fontSize: 15, fontWeight: '800' }, headerSpacer: { width: 38 },
  content: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 25, paddingBottom: 30 }, avatar: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#DDE9CF' }, title: { marginTop: 20, color: '#24372A', fontSize: 25, fontWeight: '800', letterSpacing: -0.6 }, subtitle: { marginTop: 6, marginBottom: 21, color: '#7C897F', fontSize: 13 },
  card: { padding: 17, borderRadius: 18, borderWidth: 1, borderColor: '#E6EAE3', backgroundColor: '#FFFFFF' }, label: { marginBottom: 8, color: '#536157', fontSize: 11, fontWeight: '700' }, input: { height: 50, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: '#DDE4D9', backgroundColor: '#FCFDFB', color: '#293A2F', fontSize: 14 }, helper: { marginTop: 7, color: '#909A91', fontSize: 10, lineHeight: 15 },
  separator: { height: 1, marginVertical: 19, backgroundColor: '#EDF0EA' }, readOnlyInput: { height: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 13, borderRadius: 12, backgroundColor: '#F2F4F0' }, email: { color: '#728076', fontSize: 13 }, demoNotice: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginTop: 16, padding: 13, borderRadius: 13, backgroundColor: '#E8EFE2' }, demoNoticeText: { flex: 1, color: '#586650', fontSize: 11, lineHeight: 17 },
  error: { marginTop: 13, color: '#A63D34', fontSize: 12, lineHeight: 17 }, saveButton: { height: 52, alignItems: 'center', justifyContent: 'center', marginTop: 22, borderRadius: 14, backgroundColor: '#314A36' }, saveText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' }, disabled: { opacity: 0.6 }, cancelButton: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 7 }, cancelText: { color: '#647267', fontSize: 13, fontWeight: '700' },
});
