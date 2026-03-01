"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Chart.js components
import { Pie } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

export default function ReviewRequestPage() {
    const router = useRouter();
    const params = useParams();
    const requestId = params.id;

    // State
    const [request, setRequest] = useState(null);
    const [currentBalances, setCurrentBalances] = useState({});
    const [simulatedBalances, setSimulatedBalances] = useState({});
    const [prices, setPrices] = useState({ BTC: 135400.50, XRP: 3.85, AUD: 1 });
    const [loading, setLoading] = useState(true);
    const [isExecuting, setIsExecuting] = useState(false);

    useEffect(() => {
        const fetchReviewData = async () => {
            if (!requestId) return;

            try {
                // 1. Fetch Request from Firebase
                const reqDoc = await getDoc(doc(db, "requests", requestId));
                if (!reqDoc.exists()) {
                    console.error("Request not found!");
                    setLoading(false);
                    return;
                }
                const reqData = reqDoc.data();
                setRequest(reqData);

                // 2. Fetch Current Balances from Flask
                const balRes = await fetch("http://localhost:5002/api/portfolio/community");
                const balData = await balRes.json();

                let baseBalances = {};
                if (balData.status === "success") {
                    baseBalances = balData.balances;
                    setCurrentBalances(baseBalances);
                }

                // 3. Fetch Live Prices (with fallback)
                let currentPrices = { BTC: 135400.50, XRP: 3.85, AUD: 1 };
                try {
                    const priceRes = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ripple&vs_currencies=aud");
                    if (priceRes.ok) {
                        const pData = await priceRes.json();
                        currentPrices = {
                            BTC: pData.bitcoin?.aud || 135400.50,
                            XRP: pData.ripple?.aud || 3.85,
                            AUD: 1
                        };
                        setPrices(currentPrices);
                    }
                } catch (e) {
                    console.warn("Using fallback prices for simulation.");
                }

                // 4. Calculate Simulated Balances
                // Clone the base balances
                let simBals = { ...baseBalances };

                if (reqData.transactions) {
                    reqData.transactions.forEach(t => {
                        const amount = parseFloat(t.amount) || 0;
                        const impact = parseFloat(t.impactAud) || 0;

                        if (t.type === 'BUY') {
                            simBals['AUD'] = Math.max(0, (simBals['AUD'] || 0) - impact);
                            simBals[t.asset] = (simBals[t.asset] || 0) + amount;
                        } else if (t.type === 'SELL') {
                            simBals[t.asset] = Math.max(0, (simBals[t.asset] || 0) - amount);
                            simBals['AUD'] = (simBals['AUD'] || 0) + impact;
                        }
                    });
                }

                setSimulatedBalances(simBals);
                setLoading(false);

            } catch (error) {
                console.error("Error loading simulation environment:", error);
                setLoading(false);
            }
        };

        fetchReviewData();
    }, [requestId]);

    // CHART JS CONFIGURATION
    const colorMap = {
        'BTC': { bg: 'rgba(234, 179, 8, 0.8)', border: '#eab308' }, // Yellow
        'XRP': { bg: 'rgba(239, 68, 68, 0.8)', border: '#ef4444' }, // Red
        'AUD': { bg: 'rgba(37, 99, 235, 0.8)', border: '#2563eb' }, // Blue
        'DEFAULT': { bg: 'rgba(139, 92, 246, 0.8)', border: '#8b5cf6' } // Purple
    };

    const createChartData = (bals) => {
        // Enforce a minimum visual slice so tiny fractions are still visible
        const total = Object.values(bals).reduce((a, b) => a + b, 0);
        const minVisual = total * 0.02;
        const visualData = Object.values(bals).map(v => Math.max(v, minVisual));

        return {
            labels: Object.keys(bals),
            datasets: [{
                data: visualData,
                backgroundColor: Object.keys(bals).map(k => (colorMap[k] || colorMap['DEFAULT']).bg),
                borderColor: Object.keys(bals).map(k => (colorMap[k] || colorMap['DEFAULT']).border),
                borderWidth: 1,
                hoverOffset: 4
            }]
        };
    };

    const pieOptions = {
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: 'rgba(5, 5, 5, 0.9)',
                titleColor: '#fff',
                bodyColor: '#e5e7eb',
                borderColor: 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                callbacks: {
                    label: function (context) {
                        const label = context.label || '';
                        // This tooltip just shows raw token balance for simplicity
                        const realValue = context.dataset.data[context.dataIndex]; // Approximate
                        return ` ${label}: ${realValue.toLocaleString(undefined, { maximumFractionDigits: 4 })}`;
                    }
                }
            }
        },
        maintainAspectRatio: false,
    };

    const handleApprove = async () => {
        if (!request || !request.transactions) return;
        setIsExecuting(true);
        try {
            const res = await fetch("http://localhost:5002/api/portfolio/execute", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ transactions: request.transactions })
            });

            if (!res.ok) {
                const errorData = await res.json().catch(() => ({}));
                throw new Error(errorData.message || "Execution failed");
            }

            // Successfully executed on XRPL -> Delete from Firebase
            const { deleteDoc, doc } = await import("firebase/firestore");
            await deleteDoc(doc(db, "requests", requestId));

            // Redirect to Dashboard to see updated balances
            router.push('/dashboard');

        } catch (error) {
            console.error("Execution error:", error);
            alert(`Failed to execute proposal on XRPL: ${error.message}`);
        } finally {
            setIsExecuting(false);
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto animate-in fade-in duration-500 relative z-10 w-full mt-4">

            <header className="mb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <button
                        onClick={() => router.push('/requests/view')}
                        className="text-gray-400 hover:text-white flex items-center gap-2 text-sm font-bold mb-6 transition-colors bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl w-fit"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                        </svg>
                        Back to Live Feed
                    </button>
                    <h1 className="text-4xl font-extrabold tracking-tight">Reviewing Proposal</h1>
                    <p className="text-gray-400 mt-2 max-w-2xl">
                        Simulating the exact impact of this requested portfolio allocation.
                    </p>
                </div>

                {request && (
                    <div className="bg-white/5 border border-white/10 px-6 py-4 rounded-2xl flex flex-col items-end">
                        <span className="text-sm text-gray-400 font-bold mb-1">Author</span>
                        <span className="font-bold text-white">{request.author}</span>
                    </div>
                )}
            </header>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <div className="w-8 h-8 rounded-full border-t-2 border-r-2 border-cyan-500 animate-spin"></div>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 text-white">

                    {/* CURRENT STATE */}
                    <div className="bg-[#0a0a0a] border border-white/5 rounded-3xl p-8 relative overflow-hidden">
                        <h3 className="text-xl font-bold mb-8 flex items-center gap-3">
                            Current Allocation
                            <span className="text-xs bg-white/10 text-gray-400 px-3 py-1 rounded-full font-bold">Live</span>
                        </h3>
                        <div className="h-64 mb-8">
                            <Pie data={createChartData(currentBalances)} options={pieOptions} />
                        </div>

                        <div className="space-y-3 border-t border-white/5 pt-6">
                            {Object.entries(currentBalances).map(([asset, amount]) => (
                                <div key={asset} className="flex justify-between items-center text-sm">
                                    <span className="font-bold text-gray-400">{asset}</span>
                                    <span className="font-mono">{amount.toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* SIMULATED STATE */}
                    <div className="bg-[#0a0a0a] border border-cyan-500/20 rounded-3xl p-8 relative overflow-hidden shadow-[0_0_40px_-10px_rgba(6,182,212,0.15)] group">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-cyan-500/10 blur-[100px] rounded-full pointer-events-none transition-all group-hover:bg-cyan-500/20"></div>

                        <h3 className="text-xl font-bold mb-8 flex items-center gap-3 text-cyan-400">
                            Simulated Allocation
                            <span className="text-xs bg-cyan-500/20 text-cyan-400 px-3 py-1 rounded-full font-bold">Projected</span>
                        </h3>

                        <div className="h-64 mb-8 relative z-10">
                            <Pie data={createChartData(simulatedBalances)} options={pieOptions} />
                        </div>

                        <div className="space-y-3 border-t border-white/5 pt-6 relative z-10">
                            {Object.entries(simulatedBalances).map(([asset, amount]) => {
                                const diff = amount - (currentBalances[asset] || 0);
                                const isPos = diff > 0;

                                return (
                                    <div key={asset} className="flex justify-between items-center text-sm">
                                        <span className="font-bold text-gray-400">{asset}</span>
                                        <div className="flex items-center gap-3">
                                            {diff !== 0 && (
                                                <span className={`font-mono text-[10px] sm:text-xs bg-white/5 px-2 py-0.5 rounded ${isPos ? 'text-green-400' : 'text-red-400'}`}>
                                                    {isPos ? '+' : ''}{diff.toLocaleString(undefined, { maximumFractionDigits: 6 })}
                                                </span>
                                            )}
                                            <span className="font-mono font-bold text-white">{amount.toLocaleString(undefined, { maximumFractionDigits: 6 })}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* ACTION BUTTONS */}
                    <div className="lg:col-span-2 flex flex-col sm:flex-row gap-4 mt-4">
                        <button
                            onClick={handleApprove}
                            disabled={isExecuting}
                            className={`flex flex-1 items-center justify-center gap-3 bg-green-500 hover:bg-green-600 text-black py-4 rounded-2xl font-black text-lg transition-all shadow-[0_0_20px_-5px_rgba(34,197,94,0.4)] ${isExecuting ? 'opacity-70 cursor-not-allowed scale-[0.98]' : 'hover:scale-[1.02]'}`}
                        >
                            {isExecuting ? (
                                <>
                                    <div className="w-5 h-5 rounded-full border-t-2 border-r-2 border-black animate-spin"></div>
                                    Executing on XRPL...
                                </>
                            ) : (
                                "Approve & Execute via XRPL"
                            )}
                        </button>
                        <button
                            onClick={async () => {
                                try {
                                    await import("firebase/firestore").then(m => m.deleteDoc(m.doc(db, "requests", requestId)));
                                    router.push('/requests/view');
                                } catch (e) {
                                    console.error("Error rejecting proposal", e);
                                    alert("Failed to reject proposal.");
                                }
                            }}
                            className="px-8 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 py-4 rounded-2xl font-bold transition-all hover:border-red-500/50"
                        >
                            Reject Proposal
                        </button>
                    </div>

                </div>
            )}

            {/* SUBTLE BACKGROUND GLOWS */}
            <div className="fixed top-[20%] right-[10%] w-[300px] h-[300px] bg-cyan-600/5 rounded-full blur-[100px] pointer-events-none -z-10"></div>
        </div>
    );
}
