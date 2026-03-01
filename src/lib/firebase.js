// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyB9Pnq6bDT_9AqDDL8DvYltXvRUkxEYdeg",
  authDomain: "ala-banks.firebaseapp.com",
  projectId: "ala-banks",
  storageBucket: "ala-banks.firebasestorage.app",
  messagingSenderId: "900233087723",
  appId: "1:900233087723:web:78be497ff5ce964c720cae",
  measurementId: "G-X8TSXVLLW6"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Auth and Firestore
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);

// Safely initialize Analytics ONLY in the browser
let analytics;
if (typeof window !== "undefined") {
  analytics = getAnalytics(app);
}