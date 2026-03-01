"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function ViewRequestsPage() {
    const router = useRouter();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Build a query to get requests ordered by newest first
        const q = query(
            collection(db, "requests"),
            orderBy("timestamp", "desc")
        );

        // Listen for real-time updates
        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const fetchedRequests = [];
            querySnapshot.forEach((doc) => {
                fetchedRequests.push({ id: doc.id, ...doc.data() });
            });
            setRequests(fetchedRequests);
            setLoading(false);
        }, (error) => {
            console.error("Error fetching requests:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    // Helper function to format Firebase Timestamps
    const formatDate = (timestamp) => {
        if (!timestamp) return "Just now";
        return timestamp.toDate().toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div className="p-8 max-w-7xl mx-auto animate-in fade-in duration-500 relative z-10 w-full mt-4">

            <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <button
                        onClick={() => router.push('/requests')}
                        className="text-gray-400 hover:text-white flex items-center gap-2 text-sm font-bold mb-6 transition-colors bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl w-fit"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                        </svg>
                        Back to Requests
                    </button>
                    <h1 className="text-4xl font-extrabold tracking-tight">Community Proposals</h1>
                    <p className="text-gray-400 mt-2 max-w-2xl">
                        Monitor active transaction requests simulated by the community. Proposals need review before execution on the XRP ledger.
                    </p>
                </div>

                <div className="flex gap-4">
                    <span className="bg-black/40 border border-white/10 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse"></span>
                        Live Feed
                    </span>
                </div>
            </header>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="w-8 h-8 rounded-full border-t-2 border-r-2 border-cyan-500 animate-spin"></div>
                </div>
            ) : requests.length === 0 ? (
                <div className="w-full bg-black/40 border border-white/5 rounded-3xl p-16 text-center">
                    <div className="text-5xl mb-4 opacity-50">📂</div>
                    <h3 className="text-xl font-bold mb-2">No Requests Found</h3>
                    <p className="text-gray-500 mb-8 max-w-md mx-auto">
                        The test environment is currently clean. There are no active community transaction proposals pending review.
                    </p>
                    <button
                        onClick={() => router.push('/requests/make')}
                        className="bg-white/10 hover:bg-white/20 text-white font-bold py-3 px-6 rounded-xl transition-all"
                    >
                        Simulate a Request
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {requests.map((req) => {
                        let netImpact = 0;
                        if (req.transactions) {
                            req.transactions.forEach(t => {
                                if (t.type === 'BUY') netImpact -= (t.impactAud || 0);
                                else if (t.type === 'SELL') netImpact += (t.impactAud || 0);
                            });
                        }
                        const isPositive = netImpact >= 0;

                        return (
                            <div key={req.id} className="bg-[#0a0a0a] border border-white/5 rounded-3xl p-6 hover:bg-[#0d0d0d] transition-all hover:border-white/10 relative overflow-hidden group">

                                {/* Subtle background glow based on Action type */}
                                <div className={`absolute top-0 right-0 w-32 h-32 blur-3xl rounded-full opacity-10 pointer-events-none transition-opacity group-hover:opacity-20 ${isPositive ? 'bg-green-500' : 'bg-red-500'}`}></div>

                                <div className="flex justify-between items-start mb-6">
                                    <div>
                                        <h4 className="font-bold text-gray-200">{req.author}</h4>
                                        <span className="text-xs text-gray-500">{formatDate(req.timestamp)}</span>
                                    </div>
                                    <span className="bg-white/5 px-3 py-1 rounded-full text-xs font-bold text-gray-400 border border-white/5">
                                        {req.status || "Pending"}
                                    </span>
                                </div>

                                <div className="mb-6 space-y-3">
                                    <h5 className="text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-white/5 pb-2">Proposed Transactions</h5>
                                    {req.transactions && req.transactions.map((t, idx) => (
                                        <div key={idx} className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${t.type === 'BUY' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                                    {t.type}
                                                </span>
                                                <span className="text-sm font-bold text-gray-300">{t.amount} {t.asset}</span>
                                            </div>
                                            <span className={`text-xs font-mono ${t.type === 'BUY' ? 'text-red-400/80' : 'text-green-400/80'}`}>
                                                {t.type === 'BUY' ? '-' : '+'}A${t.impactAud?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div className="flex items-center justify-between pt-4 border-t border-white/5 mb-6">
                                    <span className="text-sm text-gray-400">Net Impact:</span>
                                    <span className={`font-mono font-bold ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
                                        {isPositive ? '+' : '-'}A${Math.abs(netImpact).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>

                                <div className="flex items-center gap-3">
                                    <Link
                                        href={`/requests/view/${req.id}`}
                                        className="flex-1 bg-white/5 hover:bg-white/10 py-2 text-center rounded-lg text-sm font-bold transition-colors block"
                                    >
                                        Review
                                    </Link>
                                    <button className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-gray-400 hover:text-white">
                                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* SUBTLE BACKGROUND GLOWS */}
            <div className="fixed top-[20%] right-[10%] w-[300px] h-[300px] bg-cyan-600/5 rounded-full blur-[100px] pointer-events-none"></div>
        </div>
    );
}
