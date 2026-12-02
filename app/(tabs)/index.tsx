import { useCallback, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WorkOrderCard } from '../../apps/mobile/src/components/WorkOrderCard';
import { countConflictedWorkOrders, countPendingOperations, listWorkOrders, replayDemoOutbox, simulateDemoServerEdit } from '../../apps/mobile/src/features/jobs/repository';
import type { WorkOrder } from '../../apps/mobile/src/features/jobs/types';
import { useAuth } from '../../apps/mobile/src/features/auth/AuthContext';
import { useToast } from '../../apps/mobile/src/components/ToastProvider';

export default function TodayScreen() {
  const router = useRouter();
  const { displayName } = useAuth();
  const { showToast } = useToast();
  const firstName = displayName.trim().split(/\s+/)[0] || 'there';
  const initials = displayName.split(/[ ._-]/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
  const database = useSQLiteContext();
  const [offlineDemo, setOfflineDemo] = useState(false);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [pendingOperations, setPendingOperations] = useState(0);
  const [conflictedWorkOrders, setConflictedWorkOrders] = useState(0);
  const [syncMessage, setSyncMessage] = useState<string>();
  const [syncing, setSyncing] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  useFocusEffect(useCallback(() => {
    let isActive = true;
    Promise.all([listWorkOrders(database), countPendingOperations(database), countConflictedWorkOrders(database)]).then(([jobs, pending, conflicts]) => {
      if (isActive) {
        setWorkOrders(jobs);
        setPendingOperations(pending);
        setConflictedWorkOrders(conflicts);
        setLoadError(undefined);
      }
    }).catch(() => { if (isActive) setLoadError('Could not load the local job list.'); });
    return () => { isActive = false; };
  }, [database]));

  const refreshAfterSync = async () => {
    const [jobs, pending, conflicts] = await Promise.all([
      listWorkOrders(database), countPendingOperations(database), countConflictedWorkOrders(database),
    ]);
    setWorkOrders(jobs);
    setPendingOperations(pending);
    setConflictedWorkOrders(conflicts);
  };

  const handleDemoSync = async () => {
    setSyncing(true);
    try {
      const summary = await replayDemoOutbox(database);
      setSyncMessage(`Demo replay: ${summary.acknowledged} acknowledged · ${summary.conflicts} conflicts · ${summary.retried} retries`);
      await refreshAfterSync();
      showToast(`Demo queue replayed · ${summary.acknowledged} acknowledged`, summary.conflicts ? 'error' : 'success');
    } catch {
      setSyncMessage('Demo replay could not finish. Your queued updates remain on this device.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSimulateConflict = async () => {
    const firstPending = workOrders.find((workOrder) => workOrder.syncState === 'pending');
    if (!firstPending) return;
    try {
      await simulateDemoServerEdit(database, firstPending.id);
      setSyncMessage(`A concurrent demo edit was added to ${firstPending.id}. Replay to see conflict handling.`);
      showToast('Demo server edit added');
    } catch {
      setSyncMessage('Could not create the demo conflict.');
    }
  };

  const activeJob = workOrders.find((workOrder) => workOrder.status === 'in_progress');
  const upcomingJobs = workOrders.filter((workOrder) => workOrder.status === 'scheduled');
  const completedCount = workOrders.filter((workOrder) => workOrder.status === 'completed').length;
  const toggleOfflinePreview = () => {
    const next = !offlineDemo;
    setOfflineDemo(next);
    showToast(next ? 'Offline preview enabled' : 'Offline preview disabled');
  };

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>TUESDAY · DEC 01</Text>
            <Text style={styles.greeting}>Good morning, {firstName}</Text>
            <Text style={styles.subheading}>Here’s your route for today.</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Open profile" onPress={() => router.push('/(tabs)/profile')} style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'FO'}</Text>
            <View style={styles.avatarOnline} />
          </Pressable>
        </View>

        <Pressable accessibilityRole="switch" accessibilityState={{ checked: offlineDemo }} onPress={toggleOfflinePreview} style={[styles.syncBanner, offlineDemo && styles.offlineBanner]}>
          <View style={[styles.syncIcon, offlineDemo && styles.offlineIcon]}>
            <Text style={styles.syncGlyph}>{offlineDemo ? '↻' : 'i'}</Text>
          </View>
          <View style={styles.syncCopy}>
            <Text style={styles.syncTitle}>{offlineDemo ? 'Offline preview enabled' : pendingOperations ? `${pendingOperations} updates queued on device` : 'Demo workspace ready'}</Text>
            <Text style={styles.syncDescription}>{offlineDemo ? 'Connectivity state is simulated' : pendingOperations ? 'No server is connected to receive them' : 'Sample work orders · no live sync'}</Text>
          </View>
          <Text style={styles.syncAction}>{offlineDemo ? 'DEMO' : '⋯'}</Text>
        </Pressable>
        {loadError ? <Text accessibilityRole="alert" style={styles.loadError}>{loadError}</Text> : null}

        {pendingOperations > 0 || conflictedWorkOrders > 0 ? (
          <View style={styles.syncPanel}>
            <View style={styles.syncPanelHeading}>
              <Text style={styles.syncPanelTitle}>Offline queue</Text>
              <Text style={styles.syncPanelCount}>{pendingOperations} pending · {conflictedWorkOrders} conflicts</Text>
            </View>
            <Text style={styles.syncPanelBody}>Replay runs against a local mock server to demonstrate acknowledgements, retries, and version conflicts.</Text>
            <View style={styles.syncButtons}>
              <Pressable accessibilityRole="button" disabled={syncing} onPress={handleDemoSync} style={[styles.syncButton, syncing && styles.syncButtonDisabled]}>
                <Text style={styles.syncButtonText}>{syncing ? 'Replaying…' : 'Replay demo queue'}</Text>
              </Pressable>
              {pendingOperations > 0 && conflictedWorkOrders === 0 ? (
                <Pressable accessibilityRole="button" onPress={handleSimulateConflict} style={styles.conflictButton}>
                  <Text style={styles.conflictButtonText}>Simulate server edit</Text>
                </Pressable>
              ) : null}
            </View>
            {syncMessage ? <Text accessibilityRole="status" style={styles.syncResult}>{syncMessage}</Text> : null}
          </View>
        ) : null}

        <View style={styles.metricRow}>
          <View style={styles.metricCard}>
            <Text style={styles.metricLabel}>TODAY’S VISITS</Text>
            <View style={styles.metricValueRow}><Text style={styles.metricValue}>{workOrders.length}</Text><Text style={styles.metricUnit}>jobs</Text></View>
            <Text style={styles.metricFootnote}>Across {new Set(workOrders.map((workOrder) => workOrder.address)).size} locations</Text>
          </View>
          <View style={[styles.metricCard, styles.metricCardAccent]}>
            <Text style={styles.metricLabel}>COMPLETED</Text>
            <View style={styles.metricValueRow}><Text style={styles.metricValue}>{completedCount}</Text><Text style={styles.metricUnit}>of {workOrders.length}</Text></View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${workOrders.length ? (completedCount / workOrders.length) * 100 : 0}%` }]} /></View>
          </View>
        </View>

        {activeJob ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>In progress</Text>
              <View style={styles.liveLabel}><View style={styles.liveDot} /><Text style={styles.liveText}>  ACTIVE</Text></View>
            </View>
            <WorkOrderCard workOrder={activeJob} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scan QR for active job"
              onPress={() => router.push({ pathname: '/jobs/scan', params: { workOrderId: activeJob.id } })}
              style={styles.scanQrQuickAction}
            >
              <Ionicons name="qr-code-outline" size={18} color="#263B2D" />
              <Text style={styles.scanQrQuickActionText}>Scan QR for this job</Text>
              <Ionicons name="arrow-forward" size={16} color="#526F43" />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Coming up</Text>
              <Text style={styles.viewAll}>{upcomingJobs.length} REMAINING</Text>
          </View>
          <View style={styles.jobList}>
            {upcomingJobs.map((workOrder) => <WorkOrderCard key={workOrder.id} workOrder={workOrder} compact />)}
          </View>
        </View>

        <View style={styles.demoNote}>
          <Text style={styles.demoNoteText}>DEMO WORKSPACE  ·  Work orders and connectivity are simulated</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F2' },
  content: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  eyebrow: { color: '#879289', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  greeting: { marginTop: 8, color: '#21342A', fontSize: 26, fontWeight: '800', letterSpacing: -0.8 },
  subheading: { marginTop: 5, color: '#829087', fontSize: 13, fontWeight: '500' },
  avatar: { position: 'relative', width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#DDE9CF' },
  avatarText: { color: '#385137', fontSize: 13, fontWeight: '800' },
  avatarOnline: { position: 'absolute', right: -2, bottom: -2, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#F4F6F2', backgroundColor: '#82B84B' },
  syncBanner: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, borderRadius: 17, backgroundColor: '#EAF2E2', borderWidth: 1, borderColor: '#DFEAD5' },
  offlineBanner: { backgroundColor: '#FFF4DE', borderColor: '#F1E2C2' },
  syncIcon: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#D8E9C7' },
  offlineIcon: { backgroundColor: '#F5E2B8' },
  syncGlyph: { color: '#5E853A', fontSize: 15, fontWeight: '800' },
  syncCopy: { flex: 1, marginLeft: 10 },
  syncTitle: { color: '#3E5935', fontSize: 12, fontWeight: '700' },
  syncDescription: { marginTop: 2, color: '#74866C', fontSize: 10, fontWeight: '500' },
  syncAction: { color: '#6E8065', fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  metricRow: { flexDirection: 'row', gap: 12, marginTop: 16 },
  metricCard: { flex: 1, minHeight: 112, padding: 15, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EAE3' },
  metricCardAccent: { backgroundColor: '#F1F6E9', borderColor: '#E6EDDA' },
  metricLabel: { color: '#849087', fontSize: 9, fontWeight: '800', letterSpacing: 0.75 },
  metricValueRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 9, gap: 5 },
  metricValue: { color: '#26372C', fontSize: 27, fontWeight: '800', letterSpacing: -0.8 },
  metricUnit: { color: '#829087', fontSize: 11, fontWeight: '600' },
  metricFootnote: { marginTop: 4, color: '#95A097', fontSize: 10, fontWeight: '500' },
  progressTrack: { height: 5, marginTop: 9, overflow: 'hidden', borderRadius: 4, backgroundColor: '#DDE6D3' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: '#88B44C' },
  section: { marginTop: 27 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { color: '#26372C', fontSize: 17, fontWeight: '800', letterSpacing: -0.35 },
  liveLabel: { flexDirection: 'row', alignItems: 'center' },
  liveText: { color: '#6A963F', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#81B74C' },
  scanQrQuickAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 9, paddingVertical: 13, borderRadius: 14, backgroundColor: '#D8E9C7' },
  scanQrQuickActionText: { color: '#263B2D', fontSize: 12, fontWeight: '800' },
  viewAll: { color: '#71816F', fontSize: 9, fontWeight: '800', letterSpacing: 0.65 },
  jobList: { gap: 10 },
  demoNote: { alignItems: 'center', marginTop: 24 },
  demoNoteText: { color: '#A2AAA3', fontSize: 9, fontWeight: '700', letterSpacing: 0.65 },
  loadError: { marginTop: 12, color: '#9A3F31', fontSize: 12, fontWeight: '600' },
  syncPanel: { marginTop: 14, padding: 15, borderRadius: 17, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E4E9E0' },
  syncPanelHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  syncPanelTitle: { color: '#2D3E31', fontSize: 13, fontWeight: '800' },
  syncPanelCount: { color: '#738071', fontSize: 10, fontWeight: '700' },
  syncPanelBody: { marginTop: 7, color: '#849087', fontSize: 10, lineHeight: 15 },
  syncButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  syncButton: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 11, backgroundColor: '#D8E9C7' },
  syncButtonDisabled: { opacity: 0.6 },
  syncButtonText: { color: '#3E5935', fontSize: 10, fontWeight: '800' },
  conflictButton: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 11, backgroundColor: '#FFF1D9' },
  conflictButtonText: { color: '#8B6425', fontSize: 10, fontWeight: '800' },
  syncResult: { marginTop: 9, color: '#647563', fontSize: 10, lineHeight: 15, fontWeight: '600' },
});
