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
  StyleSheet,
} from 'react-native';

interface WebAlertModalProps {
  alertState: AlertState;
  onButtonPress: (button: AlertButton) => void;
  onHide: () => void;
}

function WebAlertModal({ alertState, onButtonPress, onHide }: WebAlertModalProps) {
  if (!alertState.visible) {
    return null;
  }

  // Determine button style
  const getButtonStyle = (button: AlertButton, index: number) => {
    const isLast = index === alertState.buttons.length - 1;
    const baseStyle = [styles.button];
    
    if (alertState.buttons.length > 1 && !isLast) {
      baseStyle.push(styles.buttonWithBorder);
    }
    
    return baseStyle;
  };

  // Determine button text style
  const getButtonTextStyle = (button: AlertButton) => {
    switch (button.style) {
      case 'cancel':
        return styles.cancelButtonText;
      case 'destructive':
        return styles.destructiveButtonText;
      default:
        return styles.defaultButtonText;
    }
  };

  return (
    <Modal visible={alertState.visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.content}>
            <Text style={styles.title}>{alertState.title}</Text>
            {alertState.message ? (
              <Text style={styles.message}>{alertState.message}</Text>
            ) : null}
          </View>
          
          <View style={styles.buttonContainer}>
            {alertState.buttons.length === 1 ? (
              // Single button layout
              <TouchableOpacity 
                style={[styles.button, styles.singleButton]}
                onPress={() => onButtonPress(alertState.buttons[0])}
                activeOpacity={0.8}
              >
                <Text style={getButtonTextStyle(alertState.buttons[0])}>
                  {alertState.buttons[0].text}
                </Text>
              </TouchableOpacity>
            ) : (
              // Multiple button layout (horizontal)
              <View style={styles.multiButtonContainer}>
                {alertState.buttons.map((button, index) => (
                  <TouchableOpacity
                    key={index}
                    style={getButtonStyle(button, index)}
                    onPress={() => onButtonPress(button)}
                    activeOpacity={0.8}
                  >
                    <Text style={getButtonTextStyle(button)}>
                      {button.text}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 4, 24, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  container: {
    backgroundColor: '#251243',
    borderWidth: 1,
    borderColor: 'rgba(239,228,242,0.12)',
    borderRadius: 22,
    minWidth: 280,
    maxWidth: 420,
    // iOS style shadow
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
      },
      android: {
        elevation: 12,
      },
    }),
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
  },
  title: {
    fontSize: 23,
    fontFamily: 'CormorantGaramond_500Medium',
    color: '#F7EEF9',
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: Platform.OS === 'ios' ? -0.24 : 0,
  },
  message: {
    fontSize: 17,
    fontFamily: 'CormorantGaramond_500Medium_Italic',
    color: '#D6CAE3',
    textAlign: 'center',
    lineHeight: 23,
    letterSpacing: Platform.OS === 'ios' ? -0.24 : 0,
  },
  buttonContainer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(239,228,242,0.12)',
  },
  multiButtonContainer: {
    flexDirection: 'row',
  },
  button: {
    paddingVertical: 17,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    flex: 1,
    backgroundColor: 'transparent',
  },
  singleButton: {
    flex: 0,
    width: '100%',
  },
  buttonWithBorder: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: 'rgba(239,228,242,0.12)',
  },
  defaultButtonText: {
    color: '#D9C2E8',
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: Platform.OS === 'ios' ? -0.24 : 0,
  },
  cancelButtonText: {
    color: '#D9C2E8',
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    letterSpacing: Platform.OS === 'ios' ? -0.24 : 0,
  },
  destructiveButtonText: {
    color: '#E8A0AC',
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: Platform.OS === 'ios' ? -0.24 : 0,
  },
});