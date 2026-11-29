import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDFLIHlzTDEg48BMGfP_tQXHwGB5j--1_g",
  authDomain: "civicconnect-32087.firebaseapp.com",
  projectId: "civicconnect-32087",
  storageBucket: "civicconnect-32087.firebasestorage.app",
  messagingSenderId: "244308434692",
  appId: "1:244308434692:web:1dc0321bcb66830cd47a51",
  measurementId: "G-4Z649FG3PW"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();

export const githubProvider = new GithubAuthProvider();