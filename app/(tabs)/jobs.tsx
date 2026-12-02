import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WorkOrderCard } from '../../apps/mobile/src/components/WorkOrderCard';
import { listWorkOrders } from '../../apps/mobile/src/features/jobs/repository';
import type { WorkOrder } from '../../apps/mobile/src/features/jobs/types';

export default function JobsScreen() {
  const database = useSQLiteContext();
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [loadError, setLoadError] = useState<string>();

  useFocusEffect(useCallback(() => {
    let isActive = true;
    listWorkOrders(database).then((jobs) => { if (isActive) { setWorkOrders(jobs); setLoadError(undefined); } })
      .catch(() => { if (isActive) setLoadError('Could not load the local job list.'); });
    return () => { isActive = false; };
  }, [database]));

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>TUESDAY · DEC 01</Text>
        <Text style={styles.title}>My jobs</Text>
        <Text style={styles.subtitle}>{workOrders.length} assignments · Sorted by visit time</Text>
        <View style={styles.summary}><Text style={styles.summaryText}>TODAY</Text><Text style={styles.summaryValue}>{workOrders.length} visits planned</Text></View>
        {loadError ? <Text accessibilityRole="alert" style={styles.loadError}>{loadError}</Text> : null}
        <View style={styles.list}>
          {workOrders.map((workOrder) => <WorkOrderCard key={workOrder.id} workOrder={workOrder} />)}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F2' },
  content: { paddingHorizontal: 22, paddingTop: 28, paddingBottom: 30 },
  eyebrow: { color: '#879289', fontSize: 10, fontWeight: '800', letterSpacing: 1.1 },
  title: { marginTop: 9, color: '#21342A', fontSize: 28, fontWeight: '800', letterSpacing: -0.8 },
  subtitle: { marginTop: 5, color: '#829087', fontSize: 13, fontWeight: '500' },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 12, padding: 14, borderRadius: 15, backgroundColor: '#EAF2E2' },
  summaryText: { color: '#75846F', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  summaryValue: { color: '#3D5934', fontSize: 12, fontWeight: '700' },
  list: { gap: 11 },
  loadError: { marginBottom: 12, color: '#9A3F31', fontSize: 12, fontWeight: '600' },
});
