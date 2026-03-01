"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Import necessary Chart.js and react-chartjs-2 components
import { Pie, Line } from "react-chartjs-2";
import { Chart as ChartJS, ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement } from 'chart.js';

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, PointElement, LineElement);

export default function MakeRequestPage() {
    const router = useRouter();

    // ----------------------------------------------------
    // MODAL STATE
    // ----------------------------------------------------
    const [isBuyModalOpen, setIsBuyModalOpen] = useState(false);
    const [isSellModalOpen, setIsSellModalOpen] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [buyAmount, setBuyAmount] = useState("");
    const [sellAmount, setSellAmount] = useState("");
    const [queuedTransactions, setQueuedTransactions] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleOpenBuyModal = (asset) => {
        setSelectedAsset(asset);
        setBuyAmount("");
        setIsBuyModalOpen(true);
    };

    const handleCloseBuyModal = () => {
        setIsBuyModalOpen(false);
        setSelectedAsset(null);
        setBuyAmount("");
    };

    const handleOpenSellModal = (asset) => {
        setSelectedAsset(asset);
        setSellAmount("");
        setIsSellModalOpen(true);
    };

    const handleCloseSellModal = () => {
        setIsSellModalOpen(false);
        setSelectedAsset(null);
        setSellAmount("");
    };

    const handleSubmitBuy = (e) => {
        e.preventDefault();
        const bAmount = parseFloat(buyAmount) || 0;
        const requiredAud = bAmount * (prices[selectedAsset] || 0);

        // Locally mutate to preview impact
        setBalances(prev => ({
            ...prev,
            'AUD': Math.max(0, (prev['AUD'] || 0) - requiredAud),
            [selectedAsset]: (prev[selectedAsset] || 0) + bAmount
        }));

        setQueuedTransactions(prev => [...prev, {
            type: "BUY",
            asset: selectedAsset,
            amount: bAmount,
            impactAud: requiredAud,
            author: "Community Member" // Hardcoded for this demo
        }]);

        handleCloseBuyModal();
    };

    const handleSubmitSell = (e) => {
        e.preventDefault();
        const sAmount = parseFloat(sellAmount) || 0;
        const yieldAud = sAmount * (prices[selectedAsset] || 0);

        // Locally mutate to preview impact
        setBalances(prev => ({
            ...prev,
            [selectedAsset]: Math.max(0, (prev[selectedAsset] || 0) - sAmount),
            'AUD': (prev['AUD'] || 0) + yieldAud
        }));

        setQueuedTransactions(prev => [...prev, {
            type: "SELL",
            asset: selectedAsset,
            amount: sAmount,
            impactAud: yieldAud,
            author: "Community Member" // Hardcoded for this demo
        }]);

        handleCloseSellModal();
    };

    const handleOpenRequest = async () => {
        if (queuedTransactions.length === 0) return;
        setIsSubmitting(true);

        try {
            await addDoc(collection(db, "requests"), {
                author: "Community Member",
                timestamp: serverTimestamp(),
                status: "Pending Review",
                transactions: queuedTransactions
            });

            router.push('/requests/view');
        } catch (error) {
            console.error("Error adding community request to Firestore:", error);
            alert("Failed to submit request to network. Please try again.");
            setIsSubmitting(false);
        }
    };

    // ----------------------------------------------------
    // DASHBOARD PORTFOLIO STATE & LOGIC
    // ----------------------------------------------------
    const [balances, setBalances] = useState({});
    const [fetchingBalances, setFetchingBalances] = useState(true);
    const chartRef = useRef(null);

    const [prices, setPrices] = useState({
        BTC: 135400.50, // Realistic fallback if CoinGecko rate limits
        XRP: 3.85,
        AUD: 1 // AUD to AUD is 1
    });
    const [fetchingPrices, setFetchingPrices] = useState(true);

    const [chartView, setChartView] = useState('tokens');

    // Animate the Historical Line Graph gradient left to right
    useEffect(() => {
        let animationFrameId;
        const animateGradient = () => {
            if (chartRef.current) {
                chartRef.current.gradientOffset = (chartRef.current.gradientOffset || 0) + 0.003;
                chartRef.current.update('none');
            }
            animationFrameId = requestAnimationFrame(animateGradient);
        };
        animationFrameId = requestAnimationFrame(animateGradient);
        return () => cancelAnimationFrame(animationFrameId);
    }, []);

    // Fetch balances
    useEffect(() => {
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
    }, []);

    // Fetch live prices
    useEffect(() => {
        const fetchPrices = async () => {
            try {
                const response = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ripple&vs_currencies=aud");
                if (response.ok) {
                    const data = await response.json();
                    setPrices({
                        BTC: data.bitcoin?.aud || 0,
                        XRP: data.ripple?.aud || 0,
                        AUD: 1
                    });
                } else {
                    console.warn("Failed to fetch prices:", response.status);
                    // Use fallback 0 values if API is unavailable
                }
            } catch (error) {
                console.warn("Error fetching live prices (likely network or rate limit):", error.message);
                // Keep default state 0 values to prevent UI crashes
            } finally {
                setFetchingPrices(false);
            }
        };

        fetchPrices();
        const intervalId = setInterval(fetchPrices, 60000);
        return () => clearInterval(intervalId);
    }, []);

    // ----------------------------------------------------
    // CHARTS COMPUTATIONS
    // ----------------------------------------------------
    const totalTokens = Object.values(balances).reduce((acc, val) => acc + val, 0);
    const totalFiatWorth = Object.entries(balances).reduce((acc, [currency, amount]) => {
        const price = prices[currency] || 0;
        return acc + (amount * price);
    }, 0);

    const generateHistoricalData = (currentValue, hours = 72) => {
        if (currentValue === 0) return { labels: [], data: [] };

        const labels = [];
        const data = [];
        const now = new Date();
        now.setMinutes(0, 0, 0);

        for (let i = hours; i >= 0; i--) {
            const timePoint = new Date(now.getTime() - i * 60 * 60 * 1000);
            const options = hours > 24 && i % 24 === 0
                ? { weekday: 'short', hour: '2-digit', minute: '2-digit' }
                : { hour: '2-digit', minute: '2-digit' };
            const timeLabel = timePoint.toLocaleTimeString([], options);

            labels.push(timeLabel);

            if (i === 0) {
                data.push(currentValue);
            } else {
                const progress = 1 - (i / hours);
                const baseValue = currentValue * (0.3 + progress * 0.7);
                const seed = timePoint.getHours() + timePoint.getDate();
                const noise = (Math.sin(seed * 1234.5) * 0.05);
                data.push(Math.max(0, baseValue * (1 + noise)));
            }
        }
        return { labels, data };
    };

    const historyData = generateHistoricalData(totalFiatWorth);

    const lineChartData = {
        labels: historyData.labels,
        datasets: [
            {
                data: historyData.data,
                borderColor: function (context) {
                    const chart = context.chart;
                    const { ctx, chartArea } = chart;
                    if (!chartArea) return null;
                    const width = chartArea.right - chartArea.left;
                    const rawOffset = chart.gradientOffset || 0;
                    const shift = (Math.abs(rawOffset) % 1) * width;

                    const gradient = ctx.createLinearGradient(
                        chartArea.left - width + shift, 0,
                        chartArea.left + width * 2 + shift, 0
                    );

                    const cStops = ['#00e5ff', '#ffea00', '#ff1744'];
                    for (let i = 0; i <= 9; i++) {
                        gradient.addColorStop(i / 9, cStops[i % 3]);
                    }
                    return gradient;
                },
                backgroundColor: function (context) {
                    const chart = context.chart;
                    const { ctx, chartArea } = chart;
                    if (!chartArea) return null;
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
                pointRadius: 0,
                pointHoverRadius: 5,
                pointBackgroundColor: '#fff',
                fill: true,
                tension: 0.4,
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
            x: { display: false },
            y: {
                display: false,
                min: historyData.data.length ? Math.min(...historyData.data) * 0.95 : 0,
            }
        },
        interaction: { mode: 'index', intersect: false },
    };

    const isValueView = chartView === 'value';
    const activeTotal = isValueView ? totalFiatWorth : totalTokens;

    const chartRawData = isValueView
        ? Object.fromEntries(Object.entries(balances).map(([k, v]) => [k, v * (prices[k] || 0)]))
        : balances;

    const minVisualValue = activeTotal * 0.02;
    const visualData = Object.values(chartRawData).map(val => Math.max(val, minVisualValue));

    const colorMap = {
        'BTC': { bg: 'rgba(234, 179, 8, 0.8)', border: '#eab308' },
        'XRP': { bg: 'rgba(239, 68, 68, 0.8)', border: '#ef4444' },
        'AUD': { bg: 'rgba(37, 99, 235, 0.8)', border: '#2563eb' },
        'DEFAULT': { bg: 'rgba(139, 92, 246, 0.8)', border: '#8b5cf6' }
    };

    const backgroundColors = Object.keys(balances).map(key =>
        (colorMap[key] || colorMap['DEFAULT']).bg
    );
    const borderColors = Object.keys(balances).map(key =>
        (colorMap[key] || colorMap['DEFAULT']).border
    );

    const pieChartData = {
        labels: Object.keys(balances),
        datasets: [
            {
                data: visualData,
                backgroundColor: backgroundColors,
                borderColor: borderColors,
                borderWidth: 1,
                hoverOffset: 4,
            },
        ],
    };

    const pieChartOptions = {
        plugins: {
            legend: { display: false },
            tooltip: {
                enabled: true,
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
        maintainAspectRatio: true,
    };

    // ----------------------------------------------------
    // RENDER
    // ----------------------------------------------------
    return (
        <div className="p-8 max-w-7xl mx-auto animate-in slide-in-from-right duration-500 relative z-10 w-full mt-8 space-y-12">

            <header className="mb-6 flex items-center justify-between">
                <button
                    onClick={() => router.push('/requests')}
                    className="text-gray-400 hover:text-white flex items-center gap-2 text-sm font-bold transition-colors bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                    </svg>
                    Back to Requests
                </button>

                {queuedTransactions.length > 0 && (
                    <button
                        onClick={handleOpenRequest}
                        disabled={isSubmitting}
                        className={`bg-cyan-500 hover:bg-cyan-600 text-white flex items-center gap-2 text-sm font-bold transition-all px-4 py-2 rounded-xl shadow-lg shadow-cyan-500/20 animate-in fade-in zoom-in-95 duration-300 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        {isSubmitting ? "Submitting..." : `Open Request (${queuedTransactions.length})`}
                        {!isSubmitting && (
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
                            </svg>
                        )}
                    </button>
                )}
            </header>


            {/* --- DASHBOARD PORTFOLIO METRICS INJECTION --- */}
            <div className="space-y-8 animate-in fade-in duration-700 delay-200">
                <div className="flex items-center gap-3">
                    <div className="h-px bg-white/10 flex-1"></div>
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-widest">Test Portfolio State</span>
                    <div className="h-px bg-white/10 flex-1"></div>
                </div>

                {/* Dashboard: Net Worth Card & Pie Chart */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Net Worth Card */}
                    <div className="lg:col-span-2 p-8 bg-black/40 border border-white/10 rounded-3xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-8">
                            <span className="text-xs font-bold text-cyan-400 bg-cyan-400/10 px-3 py-1 rounded-full uppercase tracking-tighter">Live</span>
                        </div>
                        <p className="text-gray-500 text-sm font-medium mb-1">Total Community Tokens</p>

                        <h3 className="text-5xl font-black mb-1">
                            {fetchingBalances ? "Loading..." : totalTokens.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                        </h3>
                        <p className="text-gray-400 font-mono text-sm mb-4">
                            Portfolio Gross Worth ≈ A${totalFiatWorth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>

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

                    {/* Protocol Allocation Pie Chart */}
                    <div className="p-8 bg-black/40 border border-white/10 rounded-3xl flex flex-col items-center justify-center text-center relative group">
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

                {/* Dashboard: Breakdown Table */}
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
                                    <th className="px-6 py-4 font-semibold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="text-sm">
                                {fetchingBalances || fetchingPrices ? (
                                    <tr className="border-t border-white/5">
                                        <td colSpan="5" className="px-6 py-20 text-center text-gray-400 animate-pulse">
                                            Fetching ledger and market data...
                                        </td>
                                    </tr>
                                ) : Object.keys(balances).length === 0 ? (
                                    <tr className="border-t border-white/5">
                                        <td colSpan="5" className="px-6 py-20 text-center text-gray-600 italic font-medium">
                                            The shared portfolio is currently empty.
                                        </td>
                                    </tr>
                                ) : (
                                    Object.entries(balances).map(([currency, amount]) => {
                                        const share = totalTokens > 0 ? ((amount / totalTokens) * 100).toFixed(1) : 0;
                                        const price = prices[currency] || 0;
                                        const audValue = amount * price;

                                        return (
                                            <tr key={currency} className="border-t border-white/5 hover:bg-white/[0.02] transition-colors group">
                                                <td className="px-6 py-4 font-medium flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-white">
                                                        {currency.substring(0, 1)}
                                                    </div>
                                                    <div>
                                                        <div className="text-white">{currency}</div>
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
                                                <td className="px-6 py-4 text-right">
                                                    {currency !== 'AUD' && (
                                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <button
                                                                onClick={() => handleOpenBuyModal(currency)}
                                                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-green-500/10 text-green-400 hover:bg-green-500/20 border border-green-500/20 transition-colors"
                                                            >
                                                                Buy
                                                            </button>
                                                            <button
                                                                onClick={() => handleOpenSellModal(currency)}
                                                                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/10 text-red-400 hover:bg-red-500/20 border border-red-500/20 transition-colors"
                                                            >
                                                                Sell
                                                            </button>
                                                        </div>
                                                    )}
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

            {/* --- BUY MODAL --- */}
            {isBuyModalOpen && selectedAsset && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                        onClick={handleCloseBuyModal}
                    ></div>

                    {/* Modal Content */}
                    <div className="relative bg-[#0a0a0a] border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl shadow-cyan-500/10 animate-in zoom-in-95 duration-200">
                        <button
                            onClick={handleCloseBuyModal}
                            className="absolute top-6 right-6 text-gray-500 hover:text-white transition-colors"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-400">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white">Buy {selectedAsset}</h3>
                                <p className="text-xs text-gray-400">Propose a new acquisition to the community</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmitBuy} className="space-y-6">

                            {/* Live Balances Summary */}
                            <div className="bg-white/5 rounded-xl p-4 border border-white/5 grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-gray-500 font-medium mb-1">Available Reserve</p>
                                    <p className="font-mono text-white text-sm">
                                        A${(balances['AUD'] || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs text-gray-500 font-medium mb-1">Current Price</p>
                                    <p className="font-mono text-cyan-400 text-sm">
                                        A${(prices[selectedAsset] || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>

                            {/* Amount Input */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Amount to Purchase</label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        step="any"
                                        required
                                        min="0"
                                        placeholder="0.00"
                                        value={buyAmount}
                                        onChange={(e) => setBuyAmount(e.target.value)}
                                        className="w-full bg-black border border-white/10 rounded-xl p-4 pl-4 pr-16 text-white font-mono focus:outline-none focus:ring-2 focus:ring-green-500/50 transition-all"
                                    />
                                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500">
                                        {selectedAsset}
                                    </span>
                                </div>
                            </div>

                            {/* Real-time Calculation */}
                            {(() => {
                                const requiredAud = (parseFloat(buyAmount) || 0) * (prices[selectedAsset] || 0);
                                const availableAud = balances['AUD'] || 0;
                                const isExceeding = requiredAud > availableAud;

                                return (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center px-1">
                                            <span className="text-sm text-gray-400">Required AUD</span>
                                            <span className={`font-mono font-bold ${isExceeding ? 'text-red-400' : 'text-white'}`}>
                                                A${requiredAud.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        </div>

                                        {isExceeding && (
                                            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-start gap-2">
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 shrink-0 mt-0.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                </svg>
                                                <span>Insufficient AUD reserve logic. The community portfolio only has A${availableAud.toLocaleString(undefined, { minimumFractionDigits: 2 })} available.</span>
                                            </div>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={isExceeding || requiredAud <= 0}
                                            className="w-full bg-green-500 text-white font-bold py-4 rounded-xl hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                        >
                                            Queue Buy Request
                                        </button>
                                    </div>
                                );
                            })()}

                        </form>
                    </div>
                </div>
            )}

            {/* --- SELL MODAL --- */}
            {isSellModalOpen && selectedAsset && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
                        onClick={handleCloseSellModal}
                    ></div>

                    {/* Modal Content */}
                    <div className="relative bg-[#0a0a0a] border border-white/10 rounded-3xl p-8 w-full max-w-md shadow-2xl shadow-purple-500/10 animate-in zoom-in-95 duration-200">
                        <button
                            onClick={handleCloseSellModal}
                            className="absolute top-6 right-6 text-gray-500 hover:text-white transition-colors"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>

                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center text-red-400">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-5 h-5">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white">Sell {selectedAsset}</h3>
                                <p className="text-xs text-gray-400">Propose token liquidation to the community</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmitSell} className="space-y-6">

                            {/* Live Balances Summary */}
                            <div className="bg-white/5 rounded-xl p-4 border border-white/5 grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-gray-500 font-medium mb-1">Tokens Available</p>
                                    <p className="font-mono text-white text-sm">
                                        {(balances[selectedAsset] || 0).toLocaleString(undefined, { maximumFractionDigits: 4 })} {selectedAsset}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs text-gray-500 font-medium mb-1">Current Price</p>
                                    <p className="font-mono text-cyan-400 text-sm">
                                        A${(prices[selectedAsset] || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </div>

                            {/* Amount Input */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">Amount to Sell</label>
                                <div className="relative">
                                    <input
                                        type="number"
                                        step="any"
                                        required
                                        min="0"
                                        placeholder="0.00"
                                        value={sellAmount}
                                        onChange={(e) => setSellAmount(e.target.value)}
                                        className="w-full bg-black border border-white/10 rounded-xl p-4 pl-4 pr-16 text-white font-mono focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
                                    />
                                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-gray-500">
                                        {selectedAsset}
                                    </span>
                                </div>
                                <div className="flex justify-end pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setSellAmount(balances[selectedAsset] || 0)}
                                        className="text-xs font-bold text-red-400 hover:text-red-300 transition-colors"
                                    >
                                        Sell Max ({balances[selectedAsset] || 0})
                                    </button>
                                </div>
                            </div>

                            {/* Real-time Calculation */}
                            {(() => {
                                const saleAmount = parseFloat(sellAmount) || 0;
                                const yieldAud = saleAmount * (prices[selectedAsset] || 0);
                                const availableTokens = balances[selectedAsset] || 0;
                                const isExceeding = saleAmount > availableTokens;

                                return (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center px-1">
                                            <span className="text-sm text-gray-400">Projected Yield</span>
                                            <span className={`font-mono font-bold text-white`}>
                                                + A${yieldAud.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        </div>

                                        {isExceeding && (
                                            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-lg flex items-start gap-2">
                                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 shrink-0 mt-0.5">
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                </svg>
                                                <span>Insufficient {selectedAsset} balance. The portfolio only holds {availableTokens.toLocaleString(undefined, { maximumFractionDigits: 4 })}.</span>
                                            </div>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={isExceeding || saleAmount <= 0}
                                            className="w-full bg-red-500 text-white font-bold py-4 rounded-xl hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                        >
                                            Queue Sell Request
                                        </button>
                                    </div>
                                );
                            })()}

                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}