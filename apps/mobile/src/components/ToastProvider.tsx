import { Ionicons } from '@expo/vector-icons';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type ToastVariant = 'success' | 'error';
type ToastValue = { message: string; variant: ToastVariant };
type ToastContextValue = { showToast: (message: string, variant?: ToastVariant) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastValue>();
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const dismiss = useCallback(() => {
    if (timeout.current) clearTimeout(timeout.current);
    timeout.current = undefined;
    setToast(undefined);
  }, []);

  const showToast = useCallback((message: string, variant: ToastVariant = 'success') => {
    if (timeout.current) clearTimeout(timeout.current);
    setToast({ message, variant });
    timeout.current = setTimeout(() => setToast(undefined), 2600);
  }, []);

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      <View style={styles.root}>
        {children}
        {toast ? (
          <View pointerEvents="box-none" style={styles.overlay}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={toast.message}
              accessibilityHint="Dismiss notification"
              onPress={dismiss}
              style={[styles.toast, toast.variant === 'error' && styles.errorToast]}
            >
              <Ionicons name={toast.variant === 'success' ? 'checkmark-circle' : 'alert-circle'} size={20} color="#FFFFFF" />
              <Text style={styles.message}>{toast.message}</Text>
              <Ionicons name="close" size={16} color="#FFFFFFCC" />
            </Pressable>
          </View>
        ) : null}
      </View>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  overlay: { position: 'absolute', top: 58, left: 0, right: 0, zIndex: 1000, alignItems: 'center', paddingHorizontal: 18 },
  toast: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 480, minHeight: 52, paddingHorizontal: 15, paddingVertical: 12, borderRadius: 16, backgroundColor: '#253A2D', gap: 10, shadowColor: '#142219', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 9 },
  errorToast: { backgroundColor: '#9A4036' },
  message: { flex: 1, color: '#FFFFFF', fontSize: 12, lineHeight: 17, fontWeight: '700' },
});
