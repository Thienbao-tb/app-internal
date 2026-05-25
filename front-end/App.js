import React, { useEffect } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './src/navigation/AppNavigator';
import Toast from 'react-native-toast-message';
import { toastConfig } from './src/config/toastConfig';
import { setupFCM } from './src/utils/fcmService'; // ✅ Không import setNotificationContext
import { NotificationProvider } from './src/components/NotificationContext';


function AppContent() {
  const isDarkMode = useColorScheme() === 'dark';

  useEffect(() => {
    setupFCM();
  }, []);

  return (
    <>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <AppNavigator />
      <Toast config={toastConfig} />
    </>
  );
}


export default function App() {
  return (
    <SafeAreaProvider>
      <NotificationProvider>
        <AppContent />
      </NotificationProvider>
    </SafeAreaProvider>
  );
}