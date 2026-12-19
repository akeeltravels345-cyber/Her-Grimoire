// @ts-nocheck
import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Platform, Alert } from 'react-native';
import { AlertButton, AlertState } from './types';

// Context type definition
interface AlertContextType {
  showAlert: (title: string, message?: string, buttons?: AlertButton[]) => void;
}

// Create Context
const AlertContext = createContext<AlertContextType | undefined>(undefined);

// AlertProvider - unified platform handling
interface AlertProviderProps {
  children: ReactNode;
}

export function AlertProvider({ children }: AlertProviderProps) {
  const [alertState, setAlertState] = useState<AlertState>({
    visible: false,
    title: '',
    message: '',
    buttons: []
  });

  const showAlert = (
    title: string,
    message?: string,
    buttons?: AlertButton[]
  ) => {
    // Parameter normalization
    const normalizedMessage = message || '';
    const normalizedButtons = buttons?.length ? buttons : [{ 
      text: 'OK',
      onPress: () => {}
    }];

    if (Platform.OS === 'web') {
      // Web: Use internal modal
      setAlertState({
        visible: true,
        title,
        message: normalizedMessage,
        buttons: normalizedButtons
      });
    } else {
      // Mobile: Use native Alert.alert
      const alertButtons = normalizedButtons.map(button => ({
        text: button.text,
        onPress: button.onPress,
        style: button.style
      }));
      
      Alert.alert(title, normalizedMessage, alertButtons);
    }
  };

  const hideAlert = () => {
    setAlertState(prev => ({ ...prev, visible: false }));
  };

  const handleButtonPress = (button: AlertButton) => {
    // Hide FIRST, then run the handler on the next tick. The old order ran
    // onPress and then hid — so any handler that opened a follow-up alert
    // (delete confirmations, chained choices) had it instantly wiped out.
    hideAlert();
    if (typeof button.onPress === 'function') {
      setTimeout(() => {
        try {
          button.onPress();
        } catch (error) {
          console.warn('[Template:AlertProvider] Button press error:', error);
        }
      }, 30);
    }
  };

  const contextValue: AlertContextType = {
    showAlert
  };

  return (
    <AlertContext.Provider value={contextValue}>
      {children}
      {Platform.OS === 'web' && (
        <WebAlertModal
          alertState={alertState}
          onButtonPress={handleButtonPress}
          onHide={hideAlert}
        />
      )}
    </AlertContext.Provider>
  );
}

// useAlertContext Hook - internal use
export function useAlertContext(): AlertContextType {
  const context = useContext(AlertContext);
  
  if (context === undefined) {
    throw new Error('useAlertContext must be used within an AlertProvider');
  }
  
  return context;
}

// Internal Web Alert Modal Component
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
} from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';

interface WebAlertModalProps {
  alertState: AlertState;
  onButtonPress: (button: AlertButton) => void;
  onHide: () => void;
}

function WebAlertModal({ alertState, onButtonPress, onHide }: WebAlertModalProps) {
  if (!alertState.visible) return null;

  // One button per row: actions first (the first plain one is the main
  // action), then destructive ones in rose, then Cancel last.
  const btns = alertState.buttons.map((b, i) => ({ b, i }));
  const actions = btns.filter(x => x.b.style !== 'cancel' && x.b.style !== 'destructive');
  const danger = btns.filter(x => x.b.style === 'destructive');
  const cancel = btns.filter(x => x.b.style === 'cancel');
  const ordered = [...actions, ...danger, ...cancel];
  const primaryIndex = actions.length ? actions[0].i : -1;
  const hasDanger = danger.length > 0;
  const cancelBtn = cancel[0]?.b;

  return (
    <Modal visible={alertState.visible} transparent animationType="fade" onRequestClose={() => (cancelBtn ? onButtonPress(cancelBtn) : onHide())}>
      <Pressable style={styles.overlay} onPress={() => { if (cancelBtn) onButtonPress(cancelBtn); }}>
        <Pressable style={styles.container} onPress={() => {}}>
          <View style={styles.glyph}>
            {hasDanger ? (
              <Svg width={32} height={32} viewBox="0 0 54 54">
                <Circle cx={27} cy={27} r={26} fill="#241347" stroke="rgba(244,228,190,0.3)" />
                <Path d="M27 1 A26 26 0 0 0 27 53 A16 26 0 0 1 27 1Z" fill="#E9E0F0" opacity={0.9} />
              </Svg>
            ) : (
              <Svg width={22} height={22} viewBox="-5 -5 10 10">
                <Path d="M0 -5C0 -1 1 0 5 0C1 0 0 1 0 5C0 1 -1 0 -5 0C-1 0 0 -1 0 -5z" fill="#E3C98A" />
              </Svg>
            )}
          </View>
          <Text style={styles.title}>{alertState.title}</Text>
          {alertState.message ? <Text style={styles.message}>{alertState.message}</Text> : null}
          <View style={{ marginTop: 14, gap: 8 }}>
            {ordered.map(({ b, i }) => {
              const kind = b.style === 'destructive' ? 'danger' : i === primaryIndex ? 'primary' : 'ghost';
              return (
                <TouchableOpacity key={i} activeOpacity={0.8} onPress={() => onButtonPress(b)}
                  style={[styles.btn, kind === 'primary' ? styles.btnPrimary : kind === 'danger' ? styles.btnDanger : styles.btnGhost]}>
                  <Text style={[styles.btnText, kind === 'primary' ? { color: '#1A0D33', fontFamily: 'Inter_500Medium' } : kind === 'danger' ? { color: '#E8A0AC' } : { color: '#D6CAE3' }]}>{b.text}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(12,5,28,0.62)', alignItems: 'center', justifyContent: 'center', padding: 30 },
  container: { width: '100%', maxWidth: 340, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 16, borderRadius: 26, borderWidth: 1, borderColor: 'rgba(239,228,242,0.16)', backgroundColor: '#2A1650', shadowColor: '#0A0419', shadowOpacity: 0.7, shadowRadius: 30, shadowOffset: { width: 0, height: 24 } },
  glyph: { alignItems: 'center' },
  title: { fontFamily: 'CormorantGaramond_500Medium', fontSize: 26, lineHeight: 30, color: '#F7EEF9', textAlign: 'center', marginTop: 10 },
  message: { fontFamily: 'CormorantGaramond_500Medium_Italic', fontSize: 16.5, lineHeight: 22, color: '#D6CAE3', textAlign: 'center', marginTop: 8 },
  btn: { minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  btnPrimary: { backgroundColor: '#D9C2E8' },
  btnDanger: { backgroundColor: 'rgba(232,160,172,0.10)', borderWidth: 1, borderColor: 'rgba(232,160,172,0.35)' },
  btnGhost: { borderWidth: 1, borderColor: 'rgba(239,228,242,0.16)' },
  btnText: { fontFamily: 'Inter_400Regular', fontSize: 14, textAlign: 'center' },
});
