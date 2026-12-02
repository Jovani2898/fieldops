import { Ionicons } from '@expo/vector-icons';
import { Link, Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../apps/mobile/src/features/auth/AuthContext';
import { isSupabaseConfigured } from '../../apps/mobile/src/features/auth/supabase';

export default function RegisterScreen() {
  const router = useRouter();
  const { isLoading: authLoading, isSignedIn, signUp, continueAsDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  if (authLoading) return <View style={styles.loading}><ActivityIndicator color="#527240" /></View>;
  if (isSignedIn) return <Redirect href="/(tabs)" />;

  const submit = async () => {
    setError(''); setMessage('');
    if (!email.trim() || !password) { setError('Enter your email and choose a password.'); return; }
    if (password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    setBusy(true);
    const result = await signUp(email, password);
    setBusy(false);
    if (result.error) setError(result.error);
    else if (result.message === 'Your account is ready.') router.replace('/(tabs)');
    else setMessage(result.message ?? 'Check your email for the next step.');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brandMark}><Ionicons name="construct" size={24} color="#FFFFFF" /></View>
          <Text style={styles.brand}>FIELDOPS</Text>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Set up access for your field team.</Text>
          {!isSupabaseConfigured ? <View style={styles.info}><Ionicons name="information-circle-outline" size={19} color="#596D4C" /><Text style={styles.infoText}>Registration needs a Supabase project connection. The demo preview works without an account.</Text></View> : null}
          <View style={styles.form}>
            <Text style={styles.label}>Email</Text>
            <TextInput accessibilityLabel="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@example.com" placeholderTextColor="#98A198" value={email} onChangeText={setEmail} style={styles.input} returnKeyType="next" />
            <Text style={styles.label}>Password</Text>
            <TextInput accessibilityLabel="Password, at least 8 characters" autoCapitalize="none" autoComplete="new-password" placeholder="At least 8 characters" placeholderTextColor="#98A198" secureTextEntry value={password} onChangeText={setPassword} style={styles.input} returnKeyType="go" onSubmitEditing={submit} />
            {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
            {message ? <Text accessibilityRole="status" style={styles.success}>{message}</Text> : null}
            <Pressable accessibilityRole="button" disabled={busy || !isSupabaseConfigured} onPress={submit} style={[styles.primary, (!isSupabaseConfigured || busy) && styles.disabled]}>
              {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryText}>Create account</Text>}
            </Pressable>
            <View style={styles.separator}><View style={styles.rule} /><Text style={styles.separatorText}>OR</Text><View style={styles.rule} /></View>
            <Pressable accessibilityRole="button" onPress={() => { continueAsDemo(); router.replace('/(tabs)'); }} style={styles.secondary}><Text style={styles.secondaryText}>Continue with demo</Text></Pressable>
            <Text style={styles.demoCaption}>Preview access does not create an account.</Text>
          </View>
          <View style={styles.footer}><Text style={styles.footerText}>Already have an account? </Text><Link href="/(auth)/login" style={styles.link}>Sign in</Link></View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 }, screen: { flex: 1, backgroundColor: '#F4F6F2' }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 26, paddingVertical: 30 }, brandMark: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#314A36', marginBottom: 13 }, brand: { color: '#67815B', fontSize: 10, letterSpacing: 2, fontWeight: '900' },
  title: { marginTop: 35, color: '#24372A', fontSize: 30, fontWeight: '800', letterSpacing: -0.8 }, subtitle: { marginTop: 7, color: '#7C897F', fontSize: 14 },
  info: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginTop: 22, padding: 13, borderRadius: 13, backgroundColor: '#E8EFE2' }, infoText: { flex: 1, color: '#586650', fontSize: 12, lineHeight: 18 },
  form: { marginTop: 25 }, label: { marginBottom: 7, color: '#536157', fontSize: 12, fontWeight: '700' }, input: { height: 51, paddingHorizontal: 14, marginBottom: 17, borderRadius: 13, borderWidth: 1, borderColor: '#E0E6DC', backgroundColor: '#FFFFFF', color: '#24372A', fontSize: 14 },
  error: { marginBottom: 12, color: '#A63D34', fontSize: 12, lineHeight: 17 }, success: { marginBottom: 12, color: '#41653C', fontSize: 12, lineHeight: 17 }, primary: { height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#314A36' }, primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' }, disabled: { opacity: 0.5 },
  separator: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 19 }, rule: { flex: 1, height: 1, backgroundColor: '#E1E6DD' }, separatorText: { color: '#9AA39B', fontSize: 10, fontWeight: '700' }, secondary: { height: 51, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#CFD8CC', backgroundColor: '#F9FAF7' }, secondaryText: { color: '#314A36', fontSize: 14, fontWeight: '700' }, demoCaption: { marginTop: 9, textAlign: 'center', color: '#929C93', fontSize: 10 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 30 }, footerText: { color: '#78857B', fontSize: 12 }, link: { color: '#45633D', fontSize: 12, fontWeight: '800' },
});
