"use client";

import Link from "next/link";

export default function RequestsLandingPage() {
    return (
        <div className="p-8 h-full flex flex-col items-center pt-20 animate-in fade-in duration-500 relative z-10 w-full">
            {/* --- HEADER SECTION --- */}
            <div className="text-center max-w-2xl mb-12">
                <h1 className="text-4xl font-extrabold tracking-tight mb-4">Test Environment</h1>
                <p className="text-gray-400">
                    Welcome to the AAL Test Environment. Voice your ideas or simulate transactions to propose changes to the community portfolio.
                </p>
            </div>

            {/* --- ACTION CARDS --- */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl mb-12">

                {/* View Requests - Links to the Live Feed */}
                <Link
                    href="/requests/view"
                    className="group relative p-[1px] rounded-3xl bg-white/10 hover:bg-gradient-to-b hover:from-cyan-500/50 hover:to-transparent transition-all text-left block"
                >
                    <div className="bg-[#0a0a0a] rounded-[23px] p-10 h-full flex flex-col items-center text-center group-hover:bg-[#0d0d0d] transition-all border border-white/5">
                        <div className="text-5xl mb-6">📂</div>
                        <h2 className="text-2xl font-bold mb-3">View Requests</h2>
                        <p className="text-gray-500 text-sm leading-relaxed">
                            Browse existing proposals, monitor community feedback, and view active votes on portfolio changes.
                        </p>
                    </div>
                </Link>

                {/* Make a Request - Links to the Simulation/Make page */}
                <Link
                    href="/requests/make"
                    className="group relative p-[1px] rounded-3xl bg-white/10 hover:bg-gradient-to-b hover:from-purple-500/50 hover:to-transparent transition-all text-left block"
                >
                    <div className="bg-[#0a0a0a] rounded-[23px] p-10 h-full flex flex-col items-center text-center group-hover:bg-[#0d0d0d] transition-all border border-white/5">
                        <div className="text-5xl mb-6">✍️</div>
                        <h2 className="text-2xl font-bold mb-3">Make a Request</h2>
                        <p className="text-gray-500 text-sm leading-relaxed">
                            Enter the sandbox to simulate buying or selling assets and submit your strategy for community review.
                        </p>
                    </div>
                </Link>

            </div>

            {/* --- CONTEXT NOTE --- */}
            <div className="max-w-4xl w-full p-6 bg-white/[0.02] border border-white/5 rounded-2xl mx-auto">
                <h4 className="text-sm font-bold text-gray-400 mb-2 flex items-center justify-center gap-2">
                    <span>💡</span> Branching Strategy
                </h4>
                <p className="text-xs text-gray-500 leading-relaxed text-center">
                    All requests submitted here are part of a development branch. Transactions are simulated to calculate impact before any real XRP ledger integration is proposed.
                </p>
            </div>

            {/* SUBTLE BACKGROUND GLOWS */}
            <div className="fixed top-[20%] right-[-10%] w-[400px] h-[400px] bg-cyan-600/5 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="fixed bottom-[10%] left-[30%] w-[400px] h-[400px] bg-purple-600/5 rounded-full blur-[100px] pointer-events-none"></div>
        </div>
    );
}