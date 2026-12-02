import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { WorkOrder } from '../features/jobs/types';

type WorkOrderCardProps = {
  workOrder: WorkOrder;
  compact?: boolean;
};

const statusLabels = {
  scheduled: 'UP NEXT',
  in_progress: 'IN PROGRESS',
  blocked: 'BLOCKED',
  completed: 'COMPLETED',
} as const;

export function WorkOrderCard({ workOrder, compact = false }: WorkOrderCardProps) {
  return (
    <Link href={{ pathname: '/jobs/[id]', params: { id: workOrder.id } }} asChild>
      <Pressable accessibilityRole="button" accessibilityLabel={`${workOrder.title}, ${statusLabels[workOrder.status]}`} style={({ pressed }) => [styles.card, compact && styles.compactCard, pressed && styles.pressed]}>
        <View style={styles.timeColumn}>
          <Text style={styles.time}>{workOrder.scheduledAt}</Text>
          <Text style={styles.duration}>{workOrder.durationMinutes} min</Text>
          <View style={[styles.timeline, workOrder.status === 'in_progress' && styles.activeTimeline]} />
        </View>
        <View style={styles.details}>
          <View style={styles.topRow}>
            <Text style={styles.asset}>{workOrder.assetLabel}</Text>
            <View style={[styles.statusPill, workOrder.status === 'in_progress' && styles.activeStatus]}>
              <View style={[styles.statusDot, workOrder.status === 'in_progress' && styles.activeDot]} />
              <Text style={[styles.statusText, workOrder.status === 'in_progress' && styles.activeStatusText]}>{statusLabels[workOrder.status]}</Text>
            </View>
          </View>
          <Text style={styles.title} numberOfLines={2}>{workOrder.title}</Text>
          <Text style={styles.customer} numberOfLines={1}>{workOrder.customer}</Text>
          {!compact && <Text style={styles.address} numberOfLines={1}>⌖  {workOrder.address}</Text>}
        </View>
        <Text style={styles.chevron} accessibilityElementsHidden importantForAccessibility="no">›</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 132,
    paddingVertical: 16,
    paddingHorizontal: 15,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6EAE3',
    gap: 13,
  },
  compactCard: { minHeight: 102 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  timeColumn: { width: 48, alignItems: 'flex-start' },
  time: { color: '#26362C', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  duration: { marginTop: 4, color: '#929C94', fontSize: 11, fontWeight: '500' },
  timeline: { flex: 1, width: 2, marginTop: 10, marginLeft: 5, borderRadius: 2, backgroundColor: '#E5EAE3' },
  activeTimeline: { backgroundColor: '#C5E77B' },
  details: { flex: 1, minWidth: 0 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  asset: { color: '#89948B', fontSize: 10, fontWeight: '700', letterSpacing: 0.7, flexShrink: 1 },
  statusPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 20, backgroundColor: '#F1F3F0', gap: 5 },
  activeStatus: { backgroundColor: '#EEF6DE' },
  statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#A1AAA2' },
  activeDot: { backgroundColor: '#6E9A30' },
  statusText: { color: '#707C72', fontSize: 8, fontWeight: '800', letterSpacing: 0.4 },
  activeStatusText: { color: '#557B25' },
  title: { marginTop: 12, color: '#25352B', fontSize: 15, fontWeight: '700', letterSpacing: -0.2 },
  customer: { marginTop: 5, color: '#6F7C72', fontSize: 12, fontWeight: '500' },
  address: { marginTop: 10, color: '#9AA39B', fontSize: 10, fontWeight: '500' },
  chevron: { alignSelf: 'center', color: '#A4ADA5', fontSize: 25, fontWeight: '300' },
});
