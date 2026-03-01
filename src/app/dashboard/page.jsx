"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { signOut, onAuthStateChanged } from "firebase/auth";
import Link from "next/link";

// NEW: Import necessary Chart.js and react-chartjs-2 components
import { Pie, Line } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement } from 'chart.js';

// NEW: Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement);

export default function DashboardPage() {
    const router = useRouter();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // NEW: State to store portfolio data
    const [balances, setBalances] = useState({});
    const [fetchingBalances, setFetchingBalances] = useState(true);

    const chartRef = useRef(null);

    // NEW: Animate the Historical Line Graph gradient left to right
    useEffect(() => {
        let animationFrameId;
        const animateGradient = () => {
            if (chartRef.current) {
                // Adjust this speed to make it flow nicely.
                chartRef.current.gradientOffset = (chartRef.current.gradientOffset || 0) + 0.003;
                chartRef.current.update('none'); // Update without full chart animation
            }
            animationFrameId = requestAnimationFrame(animateGradient);
        };
        animationFrameId = requestAnimationFrame(animateGradient);
        return () => cancelAnimationFrame(animationFrameId);
    }, []);

    // NEW: State to store live price data
    const [prices, setPrices] = useState({
        BTC: 135400.50, // Realistic fallback if rate-limited
        XRP: 3.85,
        AUD: 1 // AUD to AUD is 1
    });
    const [fetchingPrices, setFetchingPrices] = useState(true);

    // NEW: State to toggle pie chart view ('tokens' or 'value')
    const [chartView, setChartView] = useState('tokens');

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

    // NEW: Fetch balances from Flask backend
    useEffect(() => {
        if (!user) return; // Only fetch if authenticated

        const fetchBalances = async () => {
            try {
                const response = await fetch("http://localhost:5002/api/portfolio/community");
                const data = await response.json();

                if (data.status === "success") {
                    setBalances(data.balances);
                } else {
                    console.error("Error from API:", data.message);
                }
            } catch (error) {
                console.error("Failed to fetch balances:", error);
            } finally {
                setFetchingBalances(false);
            }
        };

        fetchBalances();
    }, [user]);

    // NEW: Fetch live prices from CoinGecko
    useEffect(() => {
        const fetchPrices = async () => {
            try {
                // Fetch bitcoin and ripple (XRP) prices in AUD
                const response = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ripple&vs_currencies=aud");
                if (response.ok) {
                    const data = await response.json();
                    setPrices({
                        BTC: data.bitcoin?.aud || 0,
                        XRP: data.ripple?.aud || 0,
                        AUD: 1 // Base currency
                    });
                } else {
                    console.warn("Failed to fetch live prices with status:", response.status);
                }
            } catch (error) {
                console.warn("Error fetching live prices (likely network or rate limit):", error.message);
            } finally {
                setFetchingPrices(false);
            }
        };

        fetchPrices();

        // Optional: refresh prices every 60 seconds
        const intervalId = setInterval(fetchPrices, 60000);
        return () => clearInterval(intervalId);
    }, []);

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

    // HELPER: Calculate total tokens dynamically (ignores fiat conversion for the primary total)
    const totalTokens = Object.values(balances).reduce((acc, val) => acc + val, 0);

    // HELPER: Calculate total fiat worth in AUD based on live prices
    const totalFiatWorth = Object.entries(balances).reduce((acc, [currency, amount]) => {
        const price = prices[currency] || 0;
        return acc + (amount * price);
    }, 0);

    // GENERATE MOCK HISTORICAL DATA (from 'inception' simulated as ~72 hours ago)
    const generateHistoricalData = (currentValue, hours = 72) => {
        if (currentValue === 0) return { labels: [], data: [] };

        const labels = [];
        const data = [];
        const now = new Date();
        now.setMinutes(0, 0, 0); // Start at top of the hour

        // Go back 'hours' and make smooth-ish jumps towards the current value
        for (let i = hours; i >= 0; i--) {
            const timePoint = new Date(now.getTime() - i * 60 * 60 * 1000);

            // Format label depending on how far back we go. If > 24 hours, might be nice to show Day as well
            const options = hours > 24 && i % 24 === 0
                ? { weekday: 'short', hour: '2-digit', minute: '2-digit' }
                : { hour: '2-digit', minute: '2-digit' };
            const timeLabel = timePoint.toLocaleTimeString([], options);

            labels.push(timeLabel);

            if (i === 0) {
                data.push(currentValue); // Ensure last point is exactly the live value
            } else {
                // Simulate an upward trend from "inception" (maybe starting at 30% of current value)
                const progress = 1 - (i / hours); // 0 to 1
                const baseValue = currentValue * (0.3 + progress * 0.7);
                // Add noise
                const seed = timePoint.getHours() + timePoint.getDate();
                const noise = (Math.sin(seed * 1234.5) * 0.05);
                data.push(Math.max(0, baseValue * (1 + noise)));
            }
        }
        return { labels, data };
    };

    // Reactively regenerate if total fiat worth changes
    const historyData = generateHistoricalData(totalFiatWorth);

    // HISTORICAL LINE CHART CONFIG
    const lineChartData = {
        labels: historyData.labels,
        datasets: [
            {
                data: historyData.data,
                borderColor: function (context) {
                    const chart = context.chart;
                    const { ctx, chartArea } = chart;

                    if (!chartArea) {
                        return null;
                    }
                    const width = chartArea.right - chartArea.left;
                    // We offset the gradient to the right to make it look like it's flowing left to right
                    const rawOffset = chart.gradientOffset || 0;
                    const shift = (Math.abs(rawOffset) % 1) * width;

                    // Create a 3x wide gradient spanning from left - width to left + 2*width
                    const gradient = ctx.createLinearGradient(
                        chartArea.left - width + shift, 0,
                        chartArea.left + width * 2 + shift, 0
                    );

                    const cStops = ['#00e5ff', '#ffea00', '#ff1744']; // Blue, Yellow, Red
                    for (let i = 0; i <= 9; i++) {
                        gradient.addColorStop(i / 9, cStops[i % 3]);
                    }
                    return gradient;
                },
                backgroundColor: function (context) {
                    const chart = context.chart;
                    const { ctx, chartArea } = chart;

                    if (!chartArea) {
                        return null;
                    }
                    const width = chartArea.right - chartArea.left;
                    const rawOffset = chart.gradientOffset || 0;
                    const shift = (Math.abs(rawOffset) % 1) * width;

                    const bgGradient = ctx.createLinearGradient(
                        chartArea.left - width + shift, 0,
                        chartArea.left + width * 2 + shift, 0
                    );

                    const cStops = ['rgba(0, 229, 255, 0.25)', 'rgba(255, 234, 0, 0.25)', 'rgba(255, 23, 68, 0.25)'];
                    for (let i = 0; i <= 9; i++) {
                        bgGradient.addColorStop(i / 9, cStops[i % 3]);
                    }
                    return bgGradient;
                },
                borderWidth: 2,
                pointRadius: 0, // Hide points unless hovering
                pointHoverRadius: 5,
                pointBackgroundColor: '#fff',
                fill: true,
                tension: 0.4, // Smooth curve
            }
        ]
    };

    const lineChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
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
                        return `A$${context.parsed.y.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                    }
                }
            }
        },
        scales: {
            x: {
                display: false, // Hide x-axis
            },
            y: {
                display: false, // Hide y-axis
                min: historyData.data.length ? Math.min(...historyData.data) * 0.95 : 0, // Set minimum slightly below lowest point
            }
        },
        interaction: {
            mode: 'index',
            intersect: false,
        },
    };

    // NEW: Determine which data to show based on chartView state
    const isValueView = chartView === 'value';
    const activeTotal = isValueView ? totalFiatWorth : totalTokens;

    // Transform balances based on current view mode
    const chartRawData = isValueView
        ? Object.fromEntries(Object.entries(balances).map(([k, v]) => [k, v * (prices[k] || 0)]))
        : balances;

    // Enforce a minimum visual representation (e.g., 2% of total) so tiny fractions like 0.1% are visible
    const minVisualValue = activeTotal * 0.02;
    const visualData = Object.values(chartRawData).map(val => Math.max(val, minVisualValue));

    // NEW: Define color map mapping currency symbols to specific colors
    const colorMap = {
        'BTC': { bg: 'rgba(234, 179, 8, 0.8)', border: '#eab308' }, // Yellow
        'XRP': { bg: 'rgba(239, 68, 68, 0.8)', border: '#ef4444' }, // Red
        'AUD': { bg: 'rgba(37, 99, 235, 0.8)', border: '#2563eb' }, // Darker Blue (Blue-600)
        'DEFAULT': { bg: 'rgba(139, 92, 246, 0.8)', border: '#8b5cf6' } // Default Purple
    };

    const backgroundColors = Object.keys(balances).map(key =>
        (colorMap[key] || colorMap['DEFAULT']).bg
    );
    const borderColors = Object.keys(balances).map(key =>
        (colorMap[key] || colorMap['DEFAULT']).border
    );

    // NEW: Prepare data for the Pie Chart based on dynamic balances
    const pieChartData = {
        labels: Object.keys(balances),
        datasets: [
            {
                data: visualData,
                backgroundColor: backgroundColors,
                borderColor: borderColors,
                borderWidth: 1,
                hoverOffset: 4, // Adds a nice pop out effect on hover
            },
        ],
    };

    // NEW: Define Pie Chart options (hiding legend but enabling custom tooltips)
    const pieChartOptions = {
        plugins: {
            legend: {
                display: false, // Hide the default legend to match design
            },
            tooltip: {
                enabled: true, // Enable tooltips to show the true data
                backgroundColor: 'rgba(5, 5, 5, 0.9)',
                titleColor: '#fff',
                bodyColor: '#e5e7eb',
                borderColor: 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                padding: 10,
                callbacks: {
                    label: function (context) {
                        const label = context.label || '';
                        const realValue = chartRawData[label];
                        if (realValue === undefined) return label;
                        const percentage = activeTotal > 0 ? ((realValue / activeTotal) * 100).toFixed(2) : 0;

                        if (isValueView) {
                            return ` ${label}: ${percentage}% (A$${realValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;
                        } else {
                            return ` ${label}: ${percentage}% (${realValue.toLocaleString(undefined, { maximumFractionDigits: 4 })} Tokens)`;
                        }
                    }
                }
            }
        },
        maintainAspectRatio: true, // Allow chart to fit container
    };

    return (
        <main className="flex min-h-screen bg-[#050505] text-white font-sans">

            {/* --- SIDE NAVIGATION --- */}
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
                            className={`w-full block text-left px-4 py-3 rounded-xl text-sm font-medium transition-all ${item.name === "Community Dashboard" ? "bg-white/10 text-white" : "text-gray-500 hover:bg-white/5 hover:text-gray-300"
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

                    {/* --- PORTFOLIO SUMMARY --- */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                        {/* Net Worth Card */}
                        <div className="lg:col-span-2 p-8 bg-black/40 border border-white/10 rounded-3xl relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-8">
                                <span className="text-xs font-bold text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full uppercase tracking-tighter">Live</span>
                            </div>
                            <p className="text-gray-500 text-sm font-medium mb-1">Total Community Tokens</p>

                            {/* UPDATED: Dynamic Total */}
                            <h3 className="text-5xl font-black mb-1">
                                {fetchingBalances ? "Loading..." : totalTokens.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            </h3>
                            <p className="text-gray-400 font-mono text-sm mb-4">
                                Portfolio Gross Worth ≈ A${totalFiatWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>

                            {/* Blank line for visual spacing if loading */}
                            <div className="h-32 w-full mt-6 flex items-end opacity-20 relative">
                                {fetchingBalances || totalFiatWorth === 0 ? (
                                    <div className="w-full flex items-end gap-1 opacity-20">
                                        {[...Array(20)].map((_, i) => (
                                            <div key={i} className="flex-1 bg-gray-700 rounded-t-sm" style={{ height: '10%' }}></div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="absolute inset-0 w-full h-full opacity-100 brightness-150 filter drop-shadow-[0_0_15px_rgba(0,229,255,0.4)]">
                                        <Line ref={chartRef} data={lineChartData} options={lineChartOptions} />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* NEW: Updated Protocol Allocation section with Pie Chart and Toggle */}
                        <div className="p-8 bg-black/40 border border-white/10 rounded-3xl flex flex-col items-center justify-center text-center relative group">

                            {/* Toggle Arrows */}
                            <div className="absolute w-full px-6 flex justify-between top-1/2 -translate-y-1/2 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                    onClick={() => setChartView(prev => prev === 'tokens' ? 'value' : 'tokens')}
                                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center backdrop-blur-md transition-colors"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                                    </svg>
                                </button>
                                <button
                                    onClick={() => setChartView(prev => prev === 'tokens' ? 'value' : 'tokens')}
                                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center backdrop-blur-md transition-colors"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                    </svg>
                                </button>
                            </div>

                            {/* Pie Chart Container */}
                            <div className="w-40 h-40 rounded-full border-8 border-white/5 flex items-center justify-center mb-6 overflow-visible transition-transform hover:scale-105 duration-300">
                                {fetchingBalances ? (
                                    <span className="text-gray-700 text-xs animate-pulse">Loading...</span>
                                ) : Object.keys(balances).length === 0 ? (
                                    <span className="text-gray-700 text-xs">No Data</span>
                                ) : (
                                    <div className="w-36 h-36 relative">
                                        <Pie data={pieChartData} options={pieChartOptions} />
                                    </div>
                                )}
                            </div>

                            <h4 className="font-bold mb-1">Protocol Allocation</h4>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-medium bg-white/10 px-2 py-0.5 rounded text-cyan-400">
                                    {chartView === 'tokens' ? 'Token Volume' : 'Fiat Value (AUD)'}
                                </span>
                            </div>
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
                                        <th className="px-6 py-4 font-semibold">Asset Name</th>
                                        <th className="px-6 py-4 font-semibold text-right">Portfolio Share</th>
                                        <th className="px-6 py-4 font-semibold text-right">Amount</th>
                                        <th className="px-6 py-4 font-semibold text-right">Value (AUD)</th>
                                    </tr>
                                </thead>
                                <tbody className="text-sm">
                                    {/* UPDATED: Dynamic Rows */}
                                    {fetchingBalances || fetchingPrices ? (
                                        <tr className="border-t border-white/5">
                                            <td colSpan="4" className="px-6 py-20 text-center text-gray-400 animate-pulse">
                                                Fetching ledger and market data...
                                            </td>
                                        </tr>
                                    ) : Object.keys(balances).length === 0 ? (
                                        <tr className="border-t border-white/5">
                                            <td colSpan="4" className="px-6 py-20 text-center text-gray-600 italic font-medium">
                                                The shared portfolio is currently empty.
                                            </td>
                                        </tr>
                                    ) : (
                                        Object.entries(balances).map(([currency, amount]) => {
                                            const share = totalTokens > 0 ? ((amount / totalTokens) * 100).toFixed(1) : 0;
                                            const price = prices[currency] || 0;
                                            const audValue = amount * price;

                                            return (
                                                <tr key={currency} className="border-t border-white/5 hover:bg-white/[0.02] transition-colors">
                                                    <td className="px-6 py-4 font-medium flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold">
                                                            {currency.substring(0, 1)}
                                                        </div>
                                                        <div>
                                                            <div>{currency}</div>
                                                            <div className="text-xs text-gray-500 font-normal">
                                                                {currency !== 'AUD' && price > 0 ? `1 ${currency} = A$${price.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : 'Fiat'}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-right text-gray-400">
                                                        {share}%
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-mono text-cyan-400">
                                                        {amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                                                    </td>
                                                    <td className="px-6 py-4 text-right font-mono text-white">
                                                        A${audValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </div>

            {/* BACKGROUND GLOWS */}
            <div className="fixed top-[-10%] left-[-10%] w-[500px] h-[500px] bg-cyan-600/5 rounded-full blur-[120px] pointer-events-none"></div>
            <div className="fixed bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-purple-600/5 rounded-full blur-[120px] pointer-events-none"></div>
        </main >
    );
}