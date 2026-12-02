import { useRef, useState } from 'react';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useSQLiteContext } from 'expo-sqlite';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { saveScannedEquipmentTag } from '../../apps/mobile/src/features/jobs/repository';
import { useAuth } from '../../apps/mobile/src/features/auth/AuthContext';
import { useToast } from '../../apps/mobile/src/components/ToastProvider';

export default function EquipmentQrScannerScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const database = useSQLiteContext();
  const { isLoading: authLoading, isSignedIn } = useAuth();
  const { workOrderId } = useLocalSearchParams<{ workOrderId: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanning, setIsScanning] = useState(false);
  const [message, setMessage] = useState<string>();
  const scannedRef = useRef(false);

  if (authLoading) return null;
  if (!isSignedIn) return <Redirect href="/(auth)/login" />;

  const handleScan = async ({ data }: BarcodeScanningResult) => {
    if (scannedRef.current) return;
    const code = data.trim();
    if (!code || code.length > 256) {
      setMessage('This QR code is empty or too long. Scan an equipment label with a short ID.');
      return;
    }
    scannedRef.current = true;
    setIsScanning(true);
    setMessage(undefined);
    try {
      if (!workOrderId) throw new Error('The work order could not be identified.');
      await saveScannedEquipmentTag(database, {
        workOrderId,
        code,
        scannedAt: new Date().toISOString(),
        source: 'camera',
      });
      showToast('QR code linked to this job');
      router.back();
    } catch {
      scannedRef.current = false;
      setMessage('Could not save this equipment code. Please scan it again.');
      setIsScanning(false);
    }
  };

  const handlePermission = async () => {
    setMessage(undefined);
    if (permission?.canAskAgain === false) {
      setMessage('Camera access is disabled. Enable it in device settings to scan a QR code.');
      return;
    }
    await requestPermission();
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.closeButton}><Text style={styles.closeText}>‹  Back to job</Text></Pressable>
        <Text style={styles.title}>Scan equipment</Text>
        <Text style={styles.subtitle}>Point the camera at the QR label attached to the equipment.</Text>
      </View>

      {permission?.granted ? (
        <View style={styles.cameraFrame}>
          <CameraView
            active={!isScanning}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={isScanning ? undefined : handleScan}
            onMountError={({ message: errorMessage }) => setMessage(`Camera could not start: ${errorMessage}`)}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.scanGuide}>
            <View style={styles.cornerTopLeft} /><View style={styles.cornerTopRight} />
            <View style={styles.cornerBottomLeft} /><View style={styles.cornerBottomRight} />
          </View>
          {isScanning ? <View style={styles.scanningOverlay}><Text style={styles.scanningText}>Saving equipment ID…</Text></View> : null}
        </View>
      ) : (
        <View style={styles.permissionCard}>
          <Ionicons name="qr-code-outline" size={44} color="#60833E" />
          <Text style={styles.permissionTitle}>Camera access required</Text>
          <Text style={styles.permissionBody}>FieldOps uses the camera only while this scanner is open.</Text>
          <Pressable accessibilityRole="button" onPress={permission?.canAskAgain === false ? () => Linking.openSettings() : handlePermission} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{permission?.canAskAgain === false ? 'Open settings' : 'Allow camera'}</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.footer}>
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        <Text style={styles.localNotice}>The scanned ID will be saved on this device and linked to this job. It will not be sent to a server.</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F4F6F2', paddingHorizontal: 22 },
  header: { paddingTop: 12, paddingBottom: 18 },
  closeButton: { alignSelf: 'flex-start', paddingVertical: 8, paddingRight: 14 },
  closeText: { color: '#617262', fontSize: 12, fontWeight: '700' },
  title: { marginTop: 14, color: '#21342A', fontSize: 26, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { marginTop: 7, color: '#7B887F', fontSize: 12, lineHeight: 18 },
  cameraFrame: { flex: 1, minHeight: 300, overflow: 'hidden', borderRadius: 24, backgroundColor: '#17221A' },
  scanGuide: { position: 'absolute', width: 228, height: 228, top: '50%', left: '50%', marginLeft: -114, marginTop: -114 },
  cornerTopLeft: { position: 'absolute', top: 0, left: 0, width: 38, height: 38, borderTopWidth: 4, borderLeftWidth: 4, borderColor: '#CBEA8C', borderTopLeftRadius: 15 },
  cornerTopRight: { position: 'absolute', top: 0, right: 0, width: 38, height: 38, borderTopWidth: 4, borderRightWidth: 4, borderColor: '#CBEA8C', borderTopRightRadius: 15 },
  cornerBottomLeft: { position: 'absolute', bottom: 0, left: 0, width: 38, height: 38, borderBottomWidth: 4, borderLeftWidth: 4, borderColor: '#CBEA8C', borderBottomLeftRadius: 15 },
  cornerBottomRight: { position: 'absolute', bottom: 0, right: 0, width: 38, height: 38, borderBottomWidth: 4, borderRightWidth: 4, borderColor: '#CBEA8C', borderBottomRightRadius: 15 },
  scanningOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: '#17221ACC' },
  scanningText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  permissionCard: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center', padding: 26, borderRadius: 24, backgroundColor: '#FFFFFF' },
  permissionTitle: { marginTop: 10, color: '#293A2F', fontSize: 16, fontWeight: '800' },
  permissionBody: { marginTop: 7, color: '#7B887F', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  primaryButton: { marginTop: 19, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 14, backgroundColor: '#CBEA8C' },
  primaryButtonText: { color: '#263B2D', fontSize: 12, fontWeight: '800' },
  footer: { minHeight: 86, justifyContent: 'center', paddingVertical: 12 },
  message: { color: '#9A3F31', fontSize: 11, lineHeight: 16, textAlign: 'center' },
  localNotice: { color: '#8A958D', fontSize: 10, lineHeight: 15, textAlign: 'center' },
});
