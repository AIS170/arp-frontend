"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { auth, googleProvider } from "@/lib/firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile
} from "firebase/auth";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState("login");
  const router = useRouter();

  // --- Form State ---
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  /**
   * Syncs the Firebase User with your Flask NoSQL Backend
   * @param {import("firebase/auth").User} user 
   */
  const syncWithBackend = async (user) => {
    try {
      // 1. Get the secure ID Token from the Firebase Client SDK
      const token = await user.getIdToken();

      // 2. POST the token to your Flask /api/login route
      const response = await fetch("http://127.0.0.1:5002/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();

      if (data.status === "success") {
        // 3. If the backend verifies the token and syncs the DB, proceed
        router.push("/dashboard");
      } else {
        setError("Backend verification failed: " + data.message);
      }
    } catch (err) {
      setError("Unable to connect to the AAL API. Ensure Flask is running.");
      console.error("Backend Sync Error:", err);
    }
  };

  // --- Firebase REGISTER Handler ---
  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);

      if (username) {
        await updateProfile(userCredential.user, { displayName: username });
      }

      await syncWithBackend(userCredential.user);
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Firebase LOGIN Handler ---
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await syncWithBackend(userCredential.user);
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Firebase GOOGLE Handler ---
  const handleGoogleSignIn = async () => {
    setError("");
    try {
      const userCredential = await signInWithPopup(auth, googleProvider);
      await syncWithBackend(userCredential.user);
    } catch (err) {
      setError(err.message);
    }
  };

  const switchTab = (tab) => {
    setActiveTab(tab);
    setError("");
    setEmail("");
    setPassword("");
    setUsername("");
  };

  return (
    <main className="relative min-h-screen bg-[#050505] flex flex-col items-center justify-center p-4 font-sans text-white overflow-hidden">

      {/* --- AMBIENT BACKGROUND GLOWS --- */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-cyan-600/10 rounded-full blur-[100px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-purple-600/10 rounded-full blur-[100px] pointer-events-none"></div>

      {/* --- BRAND HEADER --- */}
      <div className="z-10 mb-8 flex flex-col items-center">
        <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent drop-shadow-sm">
          AAL Crypto Wallet
        </h1>
        <p className="text-gray-400 text-sm mt-2 font-medium tracking-wide">Secure. Decentralized. Yours.</p>
      </div>

      {/* --- MAIN AUTHENTICATION WINDOW --- */}
      <div className="z-10 w-full max-w-md bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl shadow-[0_8px_40px_rgba(0,0,0,0.8)] overflow-hidden">

        {/* TABS NAVIGATION */}
        <div className="flex border-b border-white/10">
          <button
            type="button"
            className={`flex-1 py-4 text-center text-sm font-bold tracking-wide transition-all ${activeTab === "login"
              ? "text-white border-b-2 border-purple-500 bg-white/5"
              : "text-gray-500 hover:text-gray-300 hover:bg-white/[0.02]"
              }`}
            onClick={() => switchTab("login")}
          >
            LOG IN
          </button>
          <button
            type="button"
            className={`flex-1 py-4 text-center text-sm font-bold tracking-wide transition-all ${activeTab === "register"
              ? "text-white border-b-2 border-purple-500 bg-white/5"
              : "text-gray-500 hover:text-gray-300 hover:bg-white/[0.02]"
              }`}
            onClick={() => switchTab("register")}
          >
            REGISTER
          </button>
        </div>

        {/* TAB CONTENT */}
        <div className="p-8">

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-500 text-xs text-center animate-in fade-in duration-300">
              {error}
            </div>
          )}

          {activeTab === "login" ? (
            /* --- LOGIN FORM --- */
            <form onSubmit={handleLogin} className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-col gap-3">
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email || ""}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder:text-gray-500"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password || ""}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder:text-gray-500"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold rounded-xl p-3.5 mt-2 hover:opacity-90 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all active:scale-[0.98]"
              >
                Log In
              </button>

              <div className="flex items-center my-4 opacity-60">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="px-4 text-xs tracking-wider text-gray-400 uppercase">or</span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="flex items-center justify-center gap-3 w-full bg-white/5 border border-white/10 text-white font-semibold rounded-xl p-3.5 hover:bg-white/10 transition-all active:scale-[0.98]"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>
            </form>
          ) : (
            /* --- REGISTER FORM --- */
            <form onSubmit={handleRegister} className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-col gap-3">
                <input
                  type="text"
                  placeholder="Username"
                  value={username || ""}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder:text-gray-500"
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email || ""}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder:text-gray-500"
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={password || ""}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3.5 text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all placeholder:text-gray-500"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold rounded-xl p-3.5 mt-2 hover:opacity-90 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all active:scale-[0.98]"
              >
                Sign Up
              </button>

              <div className="flex items-center my-4 opacity-60">
                <div className="flex-grow border-t border-white/10"></div>
                <span className="px-4 text-xs tracking-wider text-gray-400 uppercase">or</span>
                <div className="flex-grow border-t border-white/10"></div>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="flex items-center justify-center gap-3 w-full bg-white/5 border border-white/10 text-white font-semibold rounded-xl p-3.5 hover:bg-white/10 transition-all active:scale-[0.98]"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}