// File: src/config/firebaseConfig.js
import { initializeApp } from '@react-native-firebase/app';
import { getMessaging } from '@react-native-firebase/messaging';

const firebaseConfig = {
  apiKey: "AIzaSyDZtV8_REeyFF9rYOobsGAraF19tz9sjnw",
  projectId: "kimdocustomerapp",
  storageBucket: "kimdocustomerapp.firebasestorage.app",
  messagingSenderId: "164782059770",
  appId: "1:164782059770:android:c5a27e0c36385169631943",
};

const app = initializeApp(firebaseConfig);
getMessaging(app);

export default app;