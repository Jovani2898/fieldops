import { useCallback, useState } from 'react';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { findWorkOrder, getScannedEquipmentTag, getWorkOrderNote, listWorkOrderPhotos, replayDemoOutbox, resolveConflictKeepLocal, resolveConflictUseServer, saveScannedEquipmentTag, saveWorkOrderNote, saveWorkOrderPhoto, transitionWorkOrder } from '../../apps/mobile/src/features/jobs/repository';
import type { ScannedEquipmentTag, WorkOrderPhoto } from '../../apps/mobile/src/features/jobs/repository';
import type { JobStatus, WorkOrder } from '../../apps/mobile/src/features/jobs/types';
import { useAuth } from '../../apps/mobile/src/features/auth/AuthContext';
import { useToast } from '../../apps/mobile/src/components/ToastProvider';

const statusLabel: Record<JobStatus, string> = {
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  blocked: 'Blocked',
  completed: 'Completed',
};

const syncLabel: Record<WorkOrder['syncState'], string> = {
  preview: 'Preview only',
  pending: 'Queued locally',
  synced: 'Demo server acknowledged',
  failed: 'Retry needed',
  conflict: 'Version conflict',
};

export default function WorkOrderDetailsScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const { isLoading: authLoading, isSignedIn } = useAuth();
  const database = useSQLiteContext();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [workOrder, setWorkOrder] = useState<WorkOrder>();
  const [loadError, setLoadError] = useState<string>();
  const [actionError, setActionError] = useState<string>();
  const [isUpdating, setIsUpdating] = useState(false);
  const [resolutionMessage, setResolutionMessage] = useState<string>();
  const [technicianNote, setTechnicianNote] = useState('');
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [photos, setPhotos] = useState<WorkOrderPhoto[]>([]);
  const [isAddingPhoto, setIsAddingPhoto] = useState(false);
  const [equipmentTag, setEquipmentTag] = useState<ScannedEquipmentTag>();

  if (authLoading) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/login" />;

  useFocusEffect(useCallback(() => {
    let isActive = true;
    if (!id) return () => { isActive = false; };
    Promise.all([findWorkOrder(database, id), getWorkOrderNote(database, id), listWorkOrderPhotos(database, id), getScannedEquipmentTag(database, id)]).then(([result, note, savedPhotos, tag]) => {
      if (isActive) {
        setWorkOrder(result);
        setTechnicianNote(note);
        setPhotos(savedPhotos);
        setEquipmentTag(tag);
        setLoadError(result ? undefined : 'Job not found in this demo workspace.');
      }
    }).catch(() => { if (isActive) setLoadError('Could not load this job from local storage.'); });
    return () => { isActive = false; };
  }, [database, id]));

  if (!workOrder) {
    return (
      <View style={styles.notFound}>
        <Text style={styles.notFoundTitle}>{loadError ?? 'Loading job…'}</Text>
        {loadError ? <Pressable onPress={() => router.back()}><Text style={styles.backLink}>Go back</Text></Pressable> : null}
      </View>
    );
  }

  const nextAction = workOrder.status === 'scheduled' ? 'Start job' : workOrder.status === 'in_progress' ? 'Mark complete' : null;
  const nextStatus = workOrder.status === 'scheduled' ? 'in_progress' : 'completed';

  const handleStatusChange = async () => {
    setIsUpdating(true);
    setActionError(undefined);
    try {
      setWorkOrder(await transitionWorkOrder(database, workOrder.id, nextStatus));
      showToast(nextAction === 'Start job' ? 'Job started' : 'Job marked complete');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not update this job.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSaveNote = async () => {
    if (!id) return;
    setIsSavingNote(true);
    try {
      await saveWorkOrderNote(database, id, technicianNote);
      showToast('Technician note saved on this device');
    } catch {
      showToast('Could not save the note', 'error');
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleManualEquipmentTag = async () => {
    if (!id) return;
    const tag: ScannedEquipmentTag = { workOrderId: id, code: workOrder.assetLabel, scannedAt: new Date().toISOString(), source: 'demo' };
    await saveScannedEquipmentTag(database, tag);
    setEquipmentTag(tag);
    showToast('Demo equipment ID linked to this job');
  };

  const addEvidencePhoto = async (source: 'camera' | 'library') => {
    if (!id) return;
    setIsAddingPhoto(true);
    let destination: File | undefined;
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          showToast(permission.canAskAgain ? 'Camera access is needed to take a photo' : 'Enable camera access in device settings', 'error');
          return;
        }
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.75, allowsEditing: false })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.75, allowsEditing: false });
      const asset = result.canceled ? undefined : result.assets?.[0];
      if (!asset) return;

      const extension = (asset.fileName?.split('.').pop() ?? asset.uri.split('.').pop()?.split('?')[0] ?? 'jpg').toLowerCase();
      const safeExtension = ['jpg', 'jpeg', 'png', 'heic', 'webp'].includes(extension) ? extension : 'jpg';
      const fileName = `work-evidence-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExtension}`;
      destination = new File(Paths.document, fileName);
      await new File(asset.uri).copy(destination);

      const photo: WorkOrderPhoto = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        workOrderId: id,
        uri: destination.uri,
        createdAt: new Date().toISOString(),
      };
      await saveWorkOrderPhoto(database, photo);
      setPhotos((current) => [photo, ...current]);
      showToast('Photo saved on this device · not uploaded');
    } catch {
      try { destination?.delete(); } catch { /* Keep the original error message useful if cleanup is unavailable. */ }
      showToast('Could not save the photo', 'error');
    } finally {
      setIsAddingPhoto(false);
    }
  };

  const handleKeepLocal = async () => {
    if (!id) return;
    setIsUpdating(true);
    setResolutionMessage(undefined);
    try {
      await resolveConflictKeepLocal(database, id);
      const replay = await replayDemoOutbox(database);
      const updated = await findWorkOrder(database, id);
      setWorkOrder(updated);
      setResolutionMessage(`Local update rebased. Demo replay acknowledged ${replay.acknowledged} operation(s).`);
      showToast('Your local update was kept');
    } catch (error) {
      setResolutionMessage(error instanceof Error ? error.message : 'Could not rebase the local update.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUseServer = async () => {
    if (!id) return;
    setIsUpdating(true);
    setResolutionMessage(undefined);
    try {
      setWorkOrder(await resolveConflictUseServer(database, id));
      setResolutionMessage('The demo server version replaced the local queued updates.');
      showToast('Server version applied to this demo job');
    } catch (error) {
      setResolutionMessage(error instanceof Error ? error.message : 'Could not load the demo server version.');
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={styles.backButton}><Text style={styles.backText}>‹  Back to jobs</Text></Pressable>
        <Text style={styles.eyebrow}>{workOrder.id}  ·  {workOrder.assetLabel}</Text>
        <Text style={styles.title}>{workOrder.title}</Text>
        <View style={styles.statusRow}><View style={[styles.statusDot, workOrder.status === 'in_progress' && styles.activeDot, workOrder.syncState === 'conflict' && styles.conflictDot]} /><Text style={styles.statusLabel}>{statusLabel[workOrder.status]}</Text><Text style={styles.syncLabel}>·  {syncLabel[workOrder.syncState]}</Text></View>

        {workOrder.syncState === 'conflict' ? (
          <View style={styles.conflictCard}>
            <Text style={styles.conflictTitle}>This update needs a decision</Text>
            <Text style={styles.conflictBody}>The demo server version changed before this queued update arrived. Choose which version to keep.</Text>
            <View style={styles.conflictActions}>
              <Pressable accessibilityRole="button" disabled={isUpdating} onPress={handleKeepLocal} style={styles.keepLocalButton}>
                <Text style={styles.keepLocalText}>{isUpdating ? 'Resolving…' : 'Keep my update'}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" disabled={isUpdating} onPress={handleUseServer} style={styles.useServerButton}>
                <Text style={styles.useServerText}>Use server version</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
        {resolutionMessage ? <Text accessibilityRole="status" style={styles.resolutionMessage}>{resolutionMessage}</Text> : null}

        <View style={styles.highlightCard}>
          <Text style={styles.highlightLabel}>VISIT WINDOW</Text>
          <Text style={styles.highlightTime}>{workOrder.scheduledAt}</Text>
          <Text style={styles.highlightDuration}>{workOrder.durationMinutes} minutes planned</Text>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Equipment</Text><Text style={styles.optional}>{equipmentTag ? 'LINKED TO JOB' : 'NOT SCANNED'}</Text></View>
          <View style={styles.equipmentCard}>
            <View style={styles.equipmentCodeBox}><Ionicons name="qr-code-outline" size={23} color="#55753C" /></View>
            <View style={styles.equipmentDetails}>
              <Text numberOfLines={1} style={styles.equipmentCode}>{equipmentTag?.code ?? workOrder.assetLabel}</Text>
              <Text style={styles.equipmentHint}>{equipmentTag ? equipmentTag.source === 'camera' ? `QR scanned ${new Date(equipmentTag.scannedAt).toLocaleDateString()}` : 'Demo asset ID linked locally' : 'Scan the equipment label to link its ID'}</Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Scan equipment QR code" onPress={() => router.push({ pathname: '/jobs/scan', params: { workOrderId: workOrder.id } })} style={styles.scanQrButton}>
            <Ionicons name="qr-code-outline" size={18} color="#263B2D" />
            <Text style={styles.scanQrButtonText}>{equipmentTag ? 'Scan another equipment QR' : 'Scan equipment QR code'}</Text>
          </Pressable>
          {!equipmentTag ? <Pressable accessibilityRole="button" onPress={handleManualEquipmentTag} style={styles.demoScanButton}><Text style={styles.demoScanText}>Use the demo asset ID</Text></Pressable> : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer</Text>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>{workOrder.customer}</Text>
            <Text style={styles.infoBody}>{workOrder.address}</Text>
            <Text style={styles.mapHint}>SITE LOCATION  ·  Batumi, Georgia</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Work instructions</Text>
          <View style={styles.infoCard}><Text style={styles.infoBody}>{workOrder.instructions}</Text></View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Technician notes</Text><Text style={styles.optional}>SAVED ON DEVICE</Text></View>
          <View style={styles.noteCard}>
            <TextInput accessibilityLabel="Technician notes" multiline maxLength={1000} onChangeText={setTechnicianNote} placeholder="Add observations or work completed…" placeholderTextColor="#9AA49B" style={styles.noteInput} textAlignVertical="top" value={technicianNote} />
            <View style={styles.noteFooter}>
              <Text style={styles.noteHint}>{technicianNote.length}/1000</Text>
              <Pressable accessibilityRole="button" disabled={isSavingNote} onPress={handleSaveNote} style={[styles.noteSaveButton, isSavingNote && styles.disabledAction]}><Text style={styles.noteSaveText}>{isSavingNote ? 'Saving…' : 'Save note'}</Text></Pressable>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionRow}><Text style={styles.sectionTitle}>Work evidence</Text><Text style={styles.optional}>OPTIONAL</Text></View>
          <View style={styles.photoActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Take work evidence photo" disabled={isAddingPhoto} onPress={() => addEvidencePhoto('camera')} style={[styles.photoAction, isAddingPhoto && styles.disabledAction]}>
              <Text style={styles.photoActionGlyph}>◎</Text><Text style={styles.photoActionText}>{isAddingPhoto ? 'Opening…' : 'Take photo'}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Choose work evidence photo from library" disabled={isAddingPhoto} onPress={() => addEvidencePhoto('library')} style={[styles.photoAction, isAddingPhoto && styles.disabledAction]}>
              <Text style={styles.photoActionGlyph}>▧</Text><Text style={styles.photoActionText}>Choose photo</Text>
            </Pressable>
          </View>
          {photos.length ? (
            <View style={styles.photoGrid}>
              {photos.map((photo) => (
                <View key={photo.id} style={styles.photoTile}>
                  <Image accessibilityLabel="Saved work evidence" source={{ uri: photo.uri }} style={styles.evidenceImage} />
                  <Text style={styles.photoDate}>{new Date(photo.createdAt).toLocaleDateString()}</Text>
                </View>
              ))}
            </View>
          ) : <Text style={styles.emptyPhotos}>No photos attached to this job yet.</Text>}
          <Text style={styles.photoStorageHint}>SAVED ON DEVICE  ·  NOT UPLOADED</Text>
        </View>
        {actionError ? <Text accessibilityRole="alert" style={styles.actionError}>{actionError}</Text> : null}

        <View style={styles.demoNote}><Text style={styles.demoNoteText}>DEMO WORKSPACE  ·  Status changes persist locally; server sync is not connected</Text></View>
      </ScrollView>
      {nextAction ? <View style={styles.actionDock}><Pressable accessibilityRole="button" disabled={isUpdating} onPress={handleStatusChange} style={[styles.primaryAction, isUpdating && styles.disabledAction]}><Text style={styles.primaryActionText}>{isUpdating ? 'Saving locally…' : nextAction}</Text><Text style={styles.actionArrow}>→</Text></Pressable></View> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F2' },
  content: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 120 },
  backButton: { alignSelf: 'flex-start', paddingVertical: 8, paddingRight: 12 },
  backText: { color: '#617262', fontSize: 12, fontWeight: '700' },
  eyebrow: { marginTop: 24, color: '#879289', fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  title: { marginTop: 9, color: '#21342A', fontSize: 27, lineHeight: 32, fontWeight: '800', letterSpacing: -0.8 },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginTop: 11, gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#A2ACA3' },
  activeDot: { backgroundColor: '#80AF49' },
  conflictDot: { backgroundColor: '#D08A34' },
  statusLabel: { color: '#5F7854', fontSize: 11, fontWeight: '700' },
  syncLabel: { color: '#929C94', fontSize: 11, fontWeight: '500' },
  highlightCard: { marginTop: 24, padding: 18, borderRadius: 20, backgroundColor: '#253A2D' },
  highlightLabel: { color: '#B8C7B8', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  highlightTime: { marginTop: 8, color: '#F3F8EF', fontSize: 30, fontWeight: '800', letterSpacing: -0.8 },
  highlightDuration: { marginTop: 3, color: '#BAC8B8', fontSize: 11, fontWeight: '500' },
  section: { marginTop: 24 },
  sectionTitle: { color: '#293A2F', fontSize: 15, fontWeight: '800', letterSpacing: -0.2 },
  infoCard: { marginTop: 10, padding: 15, borderRadius: 17, borderWidth: 1, borderColor: '#E6EAE3', backgroundColor: '#FFFFFF' },
  infoTitle: { color: '#2B3C31', fontSize: 13, fontWeight: '700' },
  infoBody: { marginTop: 6, color: '#7B887F', fontSize: 11, lineHeight: 17, fontWeight: '500' },
  noteCard: { marginTop: 10, padding: 14, borderRadius: 17, borderWidth: 1, borderColor: '#E6EAE3', backgroundColor: '#FFFFFF' },
  noteInput: { minHeight: 105, color: '#293A2F', fontSize: 13, lineHeight: 19 },
  noteFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, paddingTop: 11, borderTopWidth: 1, borderTopColor: '#EDF0EA' },
  noteHint: { color: '#98A198', fontSize: 10 }, noteSaveButton: { paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, backgroundColor: '#E8F1DE' }, noteSaveText: { color: '#405D3B', fontSize: 11, fontWeight: '800' },
  mapHint: { marginTop: 13, color: '#6E8E4B', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optional: { color: '#9AA39B', fontSize: 8, fontWeight: '800', letterSpacing: 0.7 },
  photoActions: { flexDirection: 'row', gap: 9, marginTop: 10 },
  photoAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 46, paddingHorizontal: 8, borderRadius: 13, backgroundColor: '#E8F1DE' },
  photoActionGlyph: { color: '#55753C', fontSize: 17, fontWeight: '700' },
  photoActionText: { color: '#405D3B', fontSize: 11, fontWeight: '800' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 13 },
  photoTile: { width: '31%', minWidth: 88, padding: 4, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E7DF' },
  evidenceImage: { width: '100%', height: 86, borderRadius: 8, backgroundColor: '#EDF0EB' },
  photoDate: { marginTop: 4, marginBottom: 1, color: '#7B887F', fontSize: 9, textAlign: 'center' },
  emptyPhotos: { marginTop: 12, color: '#8A958D', fontSize: 11, textAlign: 'center' },
  photoStorageHint: { marginTop: 11, color: '#A2AAA3', fontSize: 8, fontWeight: '700', letterSpacing: 0.5, textAlign: 'center' },
  equipmentCard: { flexDirection: 'row', alignItems: 'center', marginTop: 10, padding: 13, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8DF', backgroundColor: '#FFFFFF', gap: 10 },
  equipmentCodeBox: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#E9F0E1' },
  equipmentDetails: { flex: 1 },
  equipmentCode: { color: '#2D4033', fontSize: 12, fontWeight: '800' },
  equipmentHint: { marginTop: 4, color: '#849087', fontSize: 9, lineHeight: 13 },
  scanQrButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 9, borderRadius: 13, backgroundColor: '#CBEA8C' },
  scanQrButtonText: { color: '#263B2D', fontSize: 12, fontWeight: '800' },
  demoScanButton: { alignSelf: 'flex-start', paddingVertical: 9, paddingRight: 12 },
  demoScanText: { color: '#72816F', fontSize: 10, fontWeight: '700', textDecorationLine: 'underline' },
  chevron: { color: '#A4ADA5', fontSize: 23, fontWeight: '300' },
  demoNote: { alignItems: 'center', marginTop: 22 },
  demoNoteText: { color: '#A2AAA3', fontSize: 8, fontWeight: '700', letterSpacing: 0.5 },
  actionDock: { position: 'absolute', right: 0, bottom: 0, left: 0, paddingHorizontal: 22, paddingTop: 13, paddingBottom: 28, borderTopWidth: 1, borderTopColor: '#E7EBE4', backgroundColor: '#FFFFFF' },
  primaryAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, height: 54, borderRadius: 17, backgroundColor: '#CBEA8C' },
  primaryActionText: { color: '#263B2D', fontSize: 14, fontWeight: '800' },
  actionArrow: { color: '#49663C', fontSize: 20, fontWeight: '600' },
  disabledAction: { opacity: 0.7 },
  actionError: { marginTop: 14, color: '#9A3F31', fontSize: 12, fontWeight: '600' },
  conflictCard: { marginTop: 18, padding: 15, borderRadius: 16, backgroundColor: '#FFF5E3', borderWidth: 1, borderColor: '#F1E2C2' },
  conflictTitle: { color: '#765722', fontSize: 13, fontWeight: '800' },
  conflictBody: { marginTop: 6, color: '#89744C', fontSize: 11, lineHeight: 16 },
  conflictActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  keepLocalButton: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: '#D8E9C7' },
  keepLocalText: { color: '#3E5935', fontSize: 10, fontWeight: '800' },
  useServerButton: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, backgroundColor: '#FFFFFF' },
  useServerText: { color: '#765722', fontSize: 10, fontWeight: '800' },
  resolutionMessage: { marginTop: 10, color: '#6E8065', fontSize: 10, lineHeight: 15, fontWeight: '600' },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F6F2', gap: 12 },
  notFoundTitle: { color: '#293A2F', fontSize: 18, fontWeight: '700' },
  backLink: { color: '#547A3D', fontSize: 13, fontWeight: '700' },
});
