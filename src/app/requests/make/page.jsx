"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MakeRequestPage() {
    const router = useRouter();
    const [action, setAction] = useState("buy_new"); // buy_new, buy_existing, sell
    const [asset, setAsset] = useState("");
    const [amount, setAmount] = useState("");

    const handleSubmitRequest = async (e) => {
        e.preventDefault();
        // Here you would POST to your Flask backend: /api/requests/create
        console.log("Submitting Simulation Request:", { action, asset, amount });
        alert("Simulation submitted as a request to the community!");
        router.push("/requests");
    };

    return (
        <div className="p-8 max-w-4xl animate-in slide-in-from-right duration-500">
            <header className="mb-10">
                <h1 className="text-3xl font-extrabold mb-2">Simulate & Propose</h1>
                <p className="text-gray-400">Model a transaction to show the community your strategy.</p>
            </header>

            <form onSubmit={handleSubmitRequest} className="bg-black/40 border border-white/10 rounded-3xl p-8 space-y-8 backdrop-blur-xl">

                {/* --- SELECT ACTION --- */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                        { id: "buy_new", label: "Buy New Asset", icon: "✨" },
                        { id: "buy_existing", label: "Increase Position", icon: "📈" },
                        { id: "sell", label: "Sell Asset", icon: "📉" },
                    ].map((type) => (
                        <button
                            key={type.id}
                            type="button"
                            onClick={() => setAction(type.id)}
                            className={`p-4 rounded-2xl border transition-all flex flex-col items-center gap-2 ${action === type.id
                                ? "bg-cyan-500/10 border-cyan-500 text-cyan-400"
                                : "bg-white/5 border-white/10 text-gray-500 hover:border-white/20"
                                }`}
                        >
                            <span className="text-2xl">{type.icon}</span>
                            <span className="text-sm font-bold">{type.label}</span>
                        </button>
                    ))}
                </div>

                {/* --- TRANSACTION DETAILS --- */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Asset Name (e.g. XRP, BTC)</label>
                        <input
                            type="text"
                            placeholder="Enter Symbol"
                            value={asset}
                            onChange={(e) => setAsset(e.target.value.toUpperCase())}
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 transition-all"
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-widest">Amount</label>
                        <input
                            type="number"
                            placeholder="0.00"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/50 transition-all"
                        />
                    </div>
                </div>

                {/* --- SIMULATED IMPACT PREVIEW --- */}
                <div className="p-6 bg-cyan-500/5 border border-cyan-500/20 rounded-2xl">
                    <h4 className="text-sm font-bold text-cyan-400 mb-2 flex items-center gap-2">
                        <span>🛡️</span> Simulation Impact
                    </h4>
                    <p className="text-xs text-gray-400 leading-relaxed">
                        By {action.replace('_', ' ')}ing <span className="text-white font-bold">{amount || "0"} {asset || "ASSET"}</span>,
                        the community portfolio risk profile will shift. This request will be sent to the "View Requests" queue for peer review.
                    </p>
                </div>

                <button
                    type="submit"
                    className="w-full bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold py-4 rounded-xl hover:opacity-90 transition-all shadow-lg shadow-cyan-500/20"
                >
                    Submit Proposal to Community
                </button>
            </form>
        </div>
    );
}