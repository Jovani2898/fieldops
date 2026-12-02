import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../../apps/mobile/src/features/auth/AuthContext';
import { useToast } from '../../apps/mobile/src/components/ToastProvider';

export default function ProfileScreen() {
  const router = useRouter();
  const { displayName, email, isDemo, signOut, avatarUri, updateAvatarUri } = useAuth();
  const { showToast } = useToast();
  const [isSavingPhoto, setIsSavingPhoto] = useState(false);
  const initials = displayName.split(/[ ._-]/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

  const changePhoto = async () => {
    setIsSavingPhoto(true);
    let destination: File | undefined;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85, allowsEditing: true, aspect: [1, 1] });
      const asset = result.canceled ? undefined : result.assets?.[0];
      if (!asset) return;
      const ext = (asset.fileName?.split('.').pop() ?? asset.uri.split('.').pop()?.split('?')[0] ?? 'jpg').toLowerCase();
      const safeExt = ['jpg', 'jpeg', 'png', 'heic', 'webp'].includes(ext) ? ext : 'jpg';
      destination = new File(Paths.document, `fieldops-profile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`);
      await new File(asset.uri).copy(destination);
      updateAvatarUri(destination.uri);
      showToast('Profile photo saved on this device');
    } catch {
      try { destination?.delete(); } catch { /* Preserve the useful picker or file error. */ }
      showToast('Could not save the profile photo', 'error');
    } finally {
      setIsSavingPhoto(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>ACCOUNT</Text>
        <Text style={styles.title}>Your profile</Text>

        <View style={styles.profileCard}>
          <View style={styles.avatarColumn}>
            <Pressable accessibilityRole="button" accessibilityLabel="Change profile photo" disabled={isSavingPhoto} onPress={changePhoto} style={styles.avatarButton}>
              {avatarUri ? <Image accessibilityLabel="Profile photo" source={{ uri: avatarUri }} style={styles.avatarImage} /> : <View style={styles.avatar}><Text style={styles.avatarText}>{initials || 'FO'}</Text></View>}
              <View style={styles.cameraBadge}><Ionicons name="camera" size={12} color="#FFFFFF" /></View>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={isSavingPhoto} onPress={changePhoto}>
              <Text style={styles.changePhotoText}>{isSavingPhoto ? 'Saving…' : 'Change photo'}</Text>
            </Pressable>
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.role}>{isDemo ? 'Field technician · Batumi team' : 'Field team member'}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit profile" onPress={() => router.push('/profile/edit')} hitSlop={8} style={styles.editIcon}>
            <Ionicons name="create-outline" size={20} color="#49633F" />
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.sectionHeading}><Text style={styles.cardLabel}>PERSONAL INFORMATION</Text><Pressable accessibilityRole="button" onPress={() => router.push('/profile/edit')}><Text style={styles.editText}>Edit</Text></Pressable></View>
          <View style={styles.infoRow}><View style={styles.infoIcon}><Ionicons name="person-outline" size={17} color="#70816E" /></View><View><Text style={styles.fieldLabel}>Full name</Text><Text style={styles.fieldValue}>{displayName}</Text></View></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}><View style={styles.infoIcon}><Ionicons name="mail-outline" size={17} color="#70816E" /></View><View><Text style={styles.fieldLabel}>Email address</Text><Text style={styles.fieldValue}>{email ?? 'Not available in demo'}</Text></View></View>
          <View style={styles.divider} />
          <View style={styles.infoRow}><View style={styles.infoIcon}><Ionicons name="briefcase-outline" size={17} color="#70816E" /></View><View><Text style={styles.fieldLabel}>Role</Text><Text style={styles.fieldValue}>{isDemo ? 'Field technician' : 'Team member'}</Text></View></View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>WORKSPACE</Text>
          <View style={styles.workspaceRow}><View style={styles.workspaceIcon}><Ionicons name="business-outline" size={18} color="#52694A" /></View><View style={styles.workspaceCopy}><Text style={styles.workspace}>Northline Service Co.</Text><Text style={styles.muted}>Demo workspace · fictional work orders only</Text></View><Ionicons name="chevron-forward" size={17} color="#A0AAA0" /></View>
        </View>

        <View style={styles.statusCard}>
          <View style={styles.statusDot} />
          <View style={styles.statusCopy}><Text style={styles.statusTitle}>{isDemo ? 'Demo preview' : 'Signed in'}</Text><Text style={styles.statusDescription}>{isDemo ? 'Local sample data · no server connection' : 'Account connected · work orders remain sample data'}</Text></View>
        </View>

        <Pressable accessibilityRole="button" onPress={async () => { await signOut(); router.replace('/(auth)/login'); }} style={styles.signOut}>
          <Ionicons name="log-out-outline" size={18} color="#8A5148" /><Text style={styles.signOutText}>{isDemo ? 'Exit demo' : 'Sign out'}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F2' },
  content: { padding: 22, paddingTop: 28, paddingBottom: 30, gap: 14 },
  eyebrow: { color: '#879289', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  title: { color: '#21342A', fontSize: 28, fontWeight: '800', letterSpacing: -0.8, marginBottom: 5 },
  profileCard: { flexDirection: 'row', alignItems: 'center', padding: 17, borderRadius: 18, borderWidth: 1, borderColor: '#E6EAE3', backgroundColor: '#FFFFFF', gap: 13 },
  avatarColumn: { alignItems: 'center', gap: 6 }, avatarButton: { position: 'relative' }, avatarImage: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#DDE9CF' }, cameraBadge: { position: 'absolute', right: -3, bottom: -3, width: 21, height: 21, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#526F43' }, changePhotoText: { color: '#49633F', fontSize: 9, fontWeight: '800' },
  avatar: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#DDE9CF' },
  avatarText: { color: '#385137', fontSize: 14, fontWeight: '800' }, profileCopy: { flex: 1 },
  name: { color: '#293A2F', fontSize: 15, fontWeight: '800' }, role: { marginTop: 4, color: '#829087', fontSize: 11, fontWeight: '500' },
  editIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#EFF4EA' },
  card: { padding: 17, borderRadius: 18, borderWidth: 1, borderColor: '#E6EAE3', backgroundColor: '#FFFFFF' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 7 },
  cardLabel: { color: '#89948B', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }, editText: { color: '#49633F', fontSize: 12, fontWeight: '800' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }, infoIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#F1F4EE' },
  fieldLabel: { color: '#89948B', fontSize: 10, fontWeight: '600' }, fieldValue: { marginTop: 3, color: '#293A2F', fontSize: 12, fontWeight: '700' }, divider: { height: 1, marginLeft: 46, backgroundColor: '#EDF0EA' },
  workspaceRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 11 }, workspaceIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#EAF1E4' }, workspaceCopy: { flex: 1 },
  workspace: { color: '#293A2F', fontSize: 13, fontWeight: '700' }, muted: { marginTop: 4, color: '#8B968D', fontSize: 10, fontWeight: '500' },
  statusCard: { flexDirection: 'row', alignItems: 'flex-start', padding: 15, borderRadius: 16, backgroundColor: '#EAF1E4', gap: 10 }, statusDot: { width: 8, height: 8, marginTop: 4, borderRadius: 4, backgroundColor: '#7D9A68' }, statusCopy: { flex: 1 }, statusTitle: { color: '#3D5934', fontSize: 12, fontWeight: '800' }, statusDescription: { marginTop: 4, color: '#6E7F68', fontSize: 10, lineHeight: 15 },
  signOut: { flexDirection: 'row', height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#E7DCD8', backgroundColor: '#FBF8F6', gap: 8 }, signOutText: { color: '#8A5148', fontSize: 13, fontWeight: '800' },
});
