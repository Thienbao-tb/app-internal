/**
 * @format
 */

import { AppRegistry, LogBox } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// ============================================
// SUPPRESS WARNINGS (optional, nếu cần)
// ============================================
LogBox.ignoreLogs([
  'Non-serializable values were found in the navigation state'
]);

// ============================================
// REGISTER APP COMPONENT
// ============================================
AppRegistry.registerComponent(appName, () => App);