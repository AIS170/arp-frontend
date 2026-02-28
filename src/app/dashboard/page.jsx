"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { signOut, onAuthStateChanged } from "firebase/auth";

export default function DashboardPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Route Guard
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (!currentUser) {
                router.push("/");
            } else {
                setUser(currentUser);
                setLoading(false);
            }
        });
        return () => unsubscribe();
    }, [router]);

    const handleLogout = async () => {
        try {
            await signOut(auth);
            router.push("/");
        } catch (error) {
            console.error("Logout error:", error);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white">
                <div className="animate-pulse text-cyan-400 font-bold tracking-widest uppercase text-sm">
                    Verifying Access...
                </div>
            </div>
        );
    }

    return (
        <main className="flex min-h-screen bg-[#050505] text-white font-sans">

            {/* --- SIDE NAVIGATION (Inspired by image_66b78c.jpg) --- */}
            <aside className="w-64 border-r border-white/10 bg-black/40 backdrop-blur-md hidden lg:flex flex-col p-6">
                <div className="mb-10 px-2">
                    <span className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                        AAL Wallet
                    </span>
                </div>
                <nav className="flex-1 space-y-2">
                    {["Community Dashboard", "Contributors", "Coins", "Requests", "Pools", "Settings"].map((item) => (
                        <button key={item} className={`w-full text-left px-4 py-3 rounded-xl text-sm font-medium transition-all ${item === "Dashboard" ? "bg-white/10 text-white" : "text-gray-500 hover:bg-white/5 hover:text-gray-300"}`}>
                            {item}
                        </button>
                    ))}
                </nav>
                <button onClick={handleLogout} className="mt-auto px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-500/10 rounded-xl transition-all">
                    Log Out
                </button>
            </aside>

            {/* --- MAIN CONTENT AREA --- */}
            <div className="flex-1 flex flex-col overflow-hidden">

                {/* TOP BAR */}
                <header className="px-8 py-6 border-b border-white/10 flex justify-between items-center bg-black/20">
                    <h2 className="text-xl font-bold">Community Portfolio Overview</h2>
                    <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-gray-500 bg-white/5 px-3 py-1.5 rounded-full border border-white/10">
                            {user.email}
                        </span>
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600"></div>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-8 space-y-8">

                    {/* --- PORTFOLIO SUMMARY (Inspired by image_66b770.png) --- */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                        {/* Net Worth Card */}
                        <div className="lg:col-span-2 p-8 bg-black/40 border border-white/10 rounded-3xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-8">
                                <span className="text-xs font-bold text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full uppercase tracking-tighter">Live</span>
                            </div>
                            <p className="text-gray-500 text-sm font-medium mb-1">Total Community Worth</p>
                            <h3 className="text-5xl font-black mb-4">$0.00</h3>

                            {/* Empty State Chart Area */}
                            <div className="h-32 w-full flex items-end gap-1 opacity-20 mt-6">
                                {[...Array(20)].map((_, i) => (
                                    <div key={i} className="flex-1 bg-gray-700 rounded-t-sm" style={{ height: '10%' }}></div>
                                ))}
                            </div>
                            <p className="text-xs text-gray-600 mt-4 text-center italic">Waiting for initial pool contributions...</p>
                        </div>

                        {/* Protocol Allocation */}
                        <div className="p-8 bg-black/40 border border-white/10 rounded-3xl flex flex-col items-center justify-center text-center">
                            <div className="w-32 h-32 rounded-full border-8 border-white/5 flex items-center justify-center mb-6">
                                <span className="text-gray-700 text-xs">No Data</span>
                            </div>
                            <h4 className="font-bold mb-2">Protocol Allocation</h4>
                            <p className="text-gray-500 text-xs px-4">Join a pool to see the community distribution</p>
                        </div>
                    </div>

                    {/* --- ASSETS BREAKDOWN TABLE --- */}
                    <section className="bg-black/40 border border-white/10 rounded-3xl overflow-hidden">
                        <div className="p-6 border-b border-white/10">
                            <h3 className="font-bold">Protocol Breakdown</h3>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="text-gray-500 text-xs uppercase tracking-widest bg-white/[0.02]">
                                    <tr>
                                        <th className="px-6 py-4 font-semibold">Name</th>
                                        <th className="px-6 py-4 font-semibold text-right">Share</th>
                                        <th className="px-6 py-4 font-semibold text-right">Value</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm">
                                    <tr className="border-t border-white/5">
                                        <td colSpan="3" className="px-6 py-20 text-center text-gray-600 italic font-medium">
                                            The shared portfolio is currently empty. Be the first to join!
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>

            {/* BACKGROUND GLOWS */}
            <div className="fixed top-[-10%] left-[-10%] w-[500px] h-[500px] bg-cyan-600/5 rounded-full blur-[120px] pointer-events-none"></div>
            <div className="fixed bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-[120px] pointer-events-none"></div>
        </main>
    );
}