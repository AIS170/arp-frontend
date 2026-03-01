"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { auth } from "@/lib/firebase";
import { signOut, onAuthStateChanged } from "firebase/auth";
import Link from "next/link";

export default function DashboardLayout({ children }) {
    const router = useRouter();
    const pathname = usePathname();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
            if (!currentUser) router.push("/");
            else {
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
        } catch (error) { console.error("Logout error:", error); }
    };

    if (loading) return (
        <div className="min-h-screen bg-[#050505] flex items-center justify-center text-white font-sans">
            <div className="animate-pulse text-cyan-400 font-bold tracking-widest text-sm uppercase">Verifying Access...</div>
        </div>
    );

    return (
        <main className="flex min-h-screen bg-[#050505] text-white font-sans">
            {/* --- PERSISTENT SIDEBAR --- */}
            <aside className="w-64 border-r border-white/10 bg-black/40 backdrop-blur-md hidden lg:flex flex-col p-6">
                <div className="mb-10 px-2">
                    <span className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent">
                        AAL Wallet
                    </span>
                </div>
                <nav className="flex-1 space-y-2">
                    {[
                        { name: "Community Dashboard", href: "/dashboard" },
                        { name: "Requests", href: "/requests" },
                        { name: "Contributors", href: "#" },
                        { name: "Coins", href: "#" },
                        { name: "Pools", href: "#" },
                        { name: "Settings", href: "#" }
                    ].map((item) => (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={`w-full block text-left px-4 py-3 rounded-xl text-sm font-medium transition-all ${pathname === item.href ? "bg-white/10 text-white" : "text-gray-500 hover:bg-white/5 hover:text-gray-300"
                                }`}
                        >
                            {item.name}
                        </Link>
                    ))}
                </nav>
                <button onClick={handleLogout} className="mt-auto px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-500/10 rounded-xl transition-all">
                    Log Out
                </button>
            </aside>

            {/* --- PAGE CONTENT (This is where sub-pages load) --- */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className="px-8 py-6 border-b border-white/10 flex justify-between items-center bg-black/20">
                    <h2 className="text-xl font-bold">
                        {pathname.includes('requests') ? 'Community Requests' : 'Portfolio Overview'}
                    </h2>
                    <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-gray-500 bg-white/5 px-3 py-1 rounded-full border border-white/10">
                            {user.email}
                        </span>
                        <div className="h-8 w-8 rounded-full bg-gradient-to-br from-cyan-500 to-purple-600"></div>
                    </div>
                </header>
                <div className="flex-1 overflow-y-auto relative">
                    {children}
                </div>
            </div>
        </main>
    );
}