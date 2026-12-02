export type JobStatus = 'scheduled' | 'in_progress' | 'blocked' | 'completed';

export type SyncState = 'preview' | 'pending' | 'synced' | 'failed' | 'conflict';

export type WorkOrder = {
  id: string;
  title: string;
  customer: string;
  address: string;
  scheduledAt: string;
  durationMinutes: number;
  status: JobStatus;
  syncState: SyncState;
  localVersion: number;
  priority: 'normal' | 'high';
  instructions: string;
  assetLabel: string;
};

export const DEMO_WORK_ORDERS: WorkOrder[] = [
  {
    id: 'WO-2048',
    title: 'Air conditioning inspection',
    customer: 'Orbi Residence · Apt 1207',
    address: 'Sherif Khimshiashvili St 7b, Batumi',
    scheduledAt: '09:30',
    durationMinutes: 45,
    status: 'in_progress',
    syncState: 'preview',
    localVersion: 1,
    priority: 'high',
    instructions: 'Check the indoor unit filter, condensate drain, and outdoor bracket. Add a photo if a repair is needed.',
    assetLabel: 'AC · ORB-12-07',
  },
  {
    id: 'WO-2049',
    title: 'Water leak assessment',
    customer: 'Nino Beridze · Apt 8',
    address: 'Ninoshvili St 19, Batumi',
    scheduledAt: '11:00',
    durationMinutes: 30,
    status: 'scheduled',
    syncState: 'preview',
    localVersion: 1,
    priority: 'normal',
    instructions: 'Inspect the kitchen sink cabinet and document the source of the leak before replacing any parts.',
    assetLabel: 'Plumbing · NIN-08',
  },
  {
    id: 'WO-2050',
    title: 'Boiler annual service',
    customer: 'White Sails · Block C',
    address: 'Lech and Maria Kaczynski St 5, Batumi',
    scheduledAt: '13:30',
    durationMinutes: 60,
    status: 'scheduled',
    syncState: 'preview',
    localVersion: 1,
    priority: 'normal',
    instructions: 'Complete the maintenance checklist and record the meter reading. Contact the dispatcher if a part is required.',
    assetLabel: 'Boiler · WSC-031',
  },
  {
    id: 'WO-2051',
    title: 'Door lock replacement',
    customer: 'Green Cape · Tower 2',
    address: 'Angisa St 15, Batumi',
    scheduledAt: '15:30',
    durationMinutes: 40,
    status: 'scheduled',
    syncState: 'preview',
    localVersion: 1,
    priority: 'normal',
    instructions: 'Confirm the lock model with the customer and record the new key count before closing the work order.',
    assetLabel: 'Access · GC-T2-041',
  },
];
