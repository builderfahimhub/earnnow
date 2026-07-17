import React, { useState, useEffect } from "react";
import { Sparkles, Coins, LogOut, ShieldCheck, CheckCircle2, RefreshCw, Smartphone, Landmark, Calendar, Trophy, BadgeInfo, ShieldAlert, XCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import LoginSignup from "./components/LoginSignup";
import AdWatcher from "./components/AdWatcher";
import WithdrawalForm from "./components/WithdrawalForm";
import AdminConsole from "./components/AdminConsole";
import { UserProfile, WithdrawalRequest } from "./types";

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [isBanned, setIsBanned] = useState(false);
  const [recheckMessage, setRecheckMessage] = useState<string | null>(null);
  const [recheckLoading, setRecheckLoading] = useState(false);
  const [currentPath, setCurrentPath] = useState<string>(window.location.pathname);
  const [refreshing, setRefreshing] = useState(false);

  // System Settings State (Dynamic)
  const [whatsappNumber, setWhatsappNumber] = useState("01765777465");
  const [adsterraDirectLink, setAdsterraDirectLink] = useState("");
  const [adsterraBannerCode, setAdsterraBannerCode] = useState("");
  const [adPaymentAmount, setAdPaymentAmount] = useState(2.00);
  const [startTriggerCount, setStartTriggerCount] = useState(0);

  const fetchSettings = async () => {
    try {
      const response = await fetch("/api/settings");
      if (response.ok) {
        const data = await response.json();
        setWhatsappNumber(data.whatsappNumber || "01765777465");
        setAdsterraDirectLink(data.adsterraDirectLink || "");
        setAdsterraBannerCode(data.adsterraBannerCode || "");
        setAdPaymentAmount(data.adPaymentAmount || 2.00);
      }
    } catch (err) {
      console.error("Failed to load global system settings", err);
    }
  };

  // Initialize and load user profile with local storage session check
  useEffect(() => {
    fetchSettings();
    
    const savedToken = localStorage.getItem("earnnow_user_token");
    if (savedToken) {
      setToken(savedToken);
      fetchProfile(savedToken);
    } else {
      setToken(null);
      setUser(null);
      setWithdrawals([]);
      setLoading(false);
    }
  }, []);

  // Listen for back/forward navigation in browser history
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateTo = (path: string) => {
    window.history.pushState({}, "", path);
    setCurrentPath(path);
  };

  const fetchProfile = async (sessionToken: string) => {
    setRefreshing(true);
    try {
      // Get Profile
      const response = await fetch("/api/user/profile", {
        headers: { Authorization: `Bearer ${sessionToken}` }
      });
      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403 && (data.banned || (data.error && data.error.includes("banned")))) {
          setIsBanned(true);
          setUser(null);
          setLoading(false);
          setRefreshing(false);
          return;
        }
        throw new Error(data.error || "Session expired");
      }

      setUser(data);

      // Get Withdrawals
      const withResponse = await fetch("/api/user/withdrawals", {
        headers: { Authorization: `Bearer ${sessionToken}` }
      });
      const withData = await withResponse.json();
      if (withResponse.ok) {
        setWithdrawals(withData);
      }
    } catch (err) {
      console.error("Auth initialization failed", err);
      handleSignOut();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleAuthSuccess = (newToken: string, newUser: UserProfile) => {
    localStorage.setItem("earnnow_user_token", newToken);
    setToken(newToken);
    setUser(newUser);
    fetchProfile(newToken);
  };

  const handleSignOut = () => {
    localStorage.removeItem("earnnow_user_token");
    setToken(null);
    setUser(null);
    setWithdrawals([]);
    navigateTo("/");
  };

  const handleRewardClaimed = (claimData: { balance: number; dailyCount: number; totalAdsWatched: number }) => {
    if (user) {
      setUser({
        ...user,
        balance: claimData.balance,
        dailyCount: claimData.dailyCount,
        totalAdsWatched: claimData.totalAdsWatched,
        lastAdTimestamp: new Date().toISOString()
      });
    }
  };

  const handleWithdrawalSubmitted = (newBalance: number, newWithdrawal: WithdrawalRequest) => {
    if (user) {
      setUser({ ...user, balance: newBalance });
      setWithdrawals((prev) => [...prev, newWithdrawal]);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-paper text-note">
        <div className="text-center space-y-4">
          <RefreshCw className="w-10 h-10 animate-spin mx-auto text-coin" />
          <h3 className="text-lg font-bold font-display uppercase tracking-widest text-ink">
            Loading EarnNow Wallet...
          </h3>
        </div>
      </div>
    );
  }

  if (isBanned) {
    const handleRecheckStatus = async () => {
      if (!token) {
        // If somehow token is missing, just sign out
        setIsBanned(false);
        handleSignOut();
        return;
      }
      setRecheckLoading(true);
      setRecheckMessage(null);
      try {
        const response = await fetch("/api/user/profile", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await response.json();
        if (response.ok) {
          setIsBanned(false);
          setUser(data);
          // Reload withdrawals too
          const withResponse = await fetch("/api/user/withdrawals", {
            headers: { Authorization: `Bearer ${token}` }
          });
          const withData = await withResponse.json();
          if (withResponse.ok) {
            setWithdrawals(withData);
          }
          setRecheckMessage("Reactivation confirmed! Welcome back.");
        } else {
          setRecheckMessage("Your account remains locked. If this is a mistake, contact support.");
        }
      } catch (err) {
        setRecheckMessage("Failed to connect to verification server. Please try again.");
      } finally {
        setRecheckLoading(false);
      }
    };

    return (
      <div className="flex items-center justify-center min-h-screen bg-rose-50/20 px-4">
        <div className="w-full max-w-md bg-white border border-red-200 rounded-2xl p-8 shadow-md text-center space-y-6">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-red-100 text-red-600 rounded-full border border-red-200">
            <XCircle className="w-8 h-8 text-red-600" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold font-display text-red-700">Account Terminated</h2>
            <p className="text-sm font-semibold text-note-light/80">
              Your account has been banned for violating our Anti-Cheat policies or terms of service.
            </p>
          </div>
          <div className="p-4 bg-red-50/50 rounded-xl text-left border border-red-100 text-xs text-red-800 space-y-2">
            <p className="font-bold">Violations Detected:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Visual/API timing synchronization mismatch</li>
              <li>Multiple browser instances or script execution attempts</li>
            </ul>
          </div>

          {recheckMessage && (
            <div className={`p-3 rounded-xl text-xs font-bold ${recheckMessage.includes("confirmed") ? "bg-emerald-50 text-emerald-800 border border-emerald-100" : "bg-red-50 text-red-800 border border-red-100"}`}>
              {recheckMessage}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={handleRecheckStatus}
              disabled={recheckLoading}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3 px-4 rounded-xl transition-all shadow-md text-xs uppercase tracking-wide flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${recheckLoading ? "animate-spin" : ""}`} />
              {recheckLoading ? "Re-checking..." : "Check Active Status"}
            </button>
            <button
              onClick={() => {
                setIsBanned(false);
                handleSignOut();
              }}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-xl transition-all shadow-md text-xs uppercase tracking-wide cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Admin Route Handler
  if (currentPath === "/admin") {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <AdminConsole onBackToDashboard={() => navigateTo("/")} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper font-sans">
      {/* Dynamic Header */}
      <header className="border-b border-line bg-white sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-note/10 p-2 rounded-xl text-note">
              <Coins className="w-5 h-5 text-coin" />
            </div>
            <span className="text-xl font-black font-display text-ink tracking-tight">
              EarnNow
            </span>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <>
                <div className="hidden md:flex flex-col text-right pr-2 border-r border-line">
                  <span className="text-xs font-bold text-ink">{user.name}</span>
                  <span className="text-[10px] text-note-light/60 font-medium">{user.email}</span>
                </div>
                <button
                  onClick={() => fetchProfile(token!)}
                  disabled={refreshing}
                  className="p-2 border border-line rounded-lg hover:bg-paper text-note-light transition-all cursor-pointer"
                  title="Sync profile"
                >
                  <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
                </button>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold border border-line rounded-lg text-danger hover:bg-rose-50 hover:border-danger/20 transition-all cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        {!token || !user ? (
          <LoginSignup onAuthSuccess={handleAuthSuccess} />
        ) : (
          <div className="space-y-8 animate-fadeIn">
            
            {/* Top Dashboard Banner */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-white border border-line p-6 rounded-2xl shadow-sm">
              <div className="space-y-1">
                <h2 className="text-2xl font-bold font-display text-ink flex items-center gap-2">
                  Welcome back, {user.name.split(" ")[0]}!
                </h2>
                <p className="text-xs font-medium text-note-light/60 flex items-center gap-1">
                  <BadgeInfo className="w-3.5 h-3.5" />
                  Your wallet balances and activities are verified securely server-side.
                </p>
              </div>

              {/* Quick Info badging */}
              <div className="flex items-center gap-3">
                <div className="bg-paper border border-line px-4 py-2.5 rounded-xl flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-coin" />
                  <div>
                    <div className="text-[10px] font-bold text-note-light/50 uppercase">Total Watched</div>
                    <div className="text-sm font-extrabold text-ink font-mono">{user.totalAdsWatched} Ads</div>
                  </div>
                </div>

                <div className="bg-paper border border-line px-4 py-2.5 rounded-xl flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-note" />
                  <div>
                    <div className="text-[10px] font-bold text-note-light/50 uppercase">Joined</div>
                    <div className="text-sm font-extrabold text-ink">
                      {new Date(user.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Middle Section: Balance + Progress & Ad slots */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
              {/* Wallet Card */}
              <div className="md:col-span-5 bg-white border border-line rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-note-light/60">
                    Your Wallet Balance
                  </span>
                  <div className="text-5xl font-black font-display text-note mt-2 flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-note-light">৳</span>
                    <span>{user.balance.toFixed(2)}</span>
                  </div>

                  {/* Cashout progress bar */}
                  <div className="mt-8 space-y-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-note-light/60">Cashout Threshold Progress</span>
                      <span className={user.balance >= 100 ? "text-emerald-600 font-extrabold" : "text-note"}>
                        {user.balance >= 100 ? "৳100 Goal Reached!" : `${Math.min(100, Math.floor((user.balance / 100) * 100))}%`}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-paper rounded-full border border-line overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          user.balance >= 100 ? "bg-emerald-500 animate-pulse" : "bg-note"
                        }`}
                        style={{ width: `${Math.min(100, (user.balance / 100) * 100)}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-note-light/50 font-semibold">
                      <span>৳0.00</span>
                      <span>Target: ৳100.00</span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-line text-xs font-semibold text-note-light/60 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-coin" />
                  <span>Cashout instantly to bKash/Nagad once you cross ৳100</span>
                </div>
              </div>

              {/* PTC Ad slots panel */}
              <div className="md:col-span-7 bg-white border border-line rounded-2xl p-6 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold font-display text-ink">
                      Daily Ad Slots
                    </h3>
                    <span className="text-xs font-extrabold font-mono text-note bg-note/5 px-2.5 py-1 rounded-full border border-note/15">
                      {user.dailyCount} of 5 watched
                    </span>
                  </div>

                  <p className="text-xs font-medium text-note-light/70 mb-6 leading-relaxed">
                    Watch short sponsored advertisements to earn. You can watch up to 5 ads per day, each paying ৳{adPaymentAmount.toFixed(2)} directly to your balance. Count resets automatically at midnight UTC daily. Tap any of the slots below to watch instantly.
                  </p>

                  {/* 5 Tickboxes to visualize Daily count (Clickable trigger!) */}
                  <div className="grid grid-cols-5 gap-3 mb-6">
                    {Array.from({ length: 5 }).map((_, index) => {
                      const isWatched = index < user.dailyCount;
                      const isCurrentNext = index === user.dailyCount;
                      return (
                        <div
                          key={index}
                          onClick={() => {
                            if (!isWatched && user.dailyCount < 5) {
                              setStartTriggerCount(prev => prev + 1);
                            }
                          }}
                          className={`aspect-square rounded-xl border flex flex-col justify-center items-center font-bold text-sm relative transition-all duration-200 ${
                            isWatched
                              ? "bg-note/5 border-note text-note cursor-default"
                              : isCurrentNext
                              ? "bg-paper border-note/40 hover:border-note/80 text-ink cursor-pointer hover:bg-note/5 shadow-sm scale-102 hover:scale-105"
                              : "bg-paper border-line text-note-light/30 cursor-pointer hover:border-note/40 hover:bg-note/5"
                          }`}
                          title={isWatched ? "Already watched" : `Click to watch Ad ${index + 1}`}
                        >
                          {isWatched ? (
                            <CheckCircle2 className="w-5 h-5 text-coin stroke-[2.5px]" />
                          ) : (
                            <span className="font-mono text-xs">{index + 1}</span>
                          )}
                          <span className="text-[8px] uppercase tracking-wider font-extrabold mt-1 text-center">
                            ৳{adPaymentAmount.toFixed(2)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Ad Watch Countdown Trigger Component */}
                <AdWatcher
                  token={token}
                  dailyCount={user.dailyCount}
                  onRewardClaimed={handleRewardClaimed}
                  startTriggerCount={startTriggerCount}
                  adsterraBannerCode={adsterraBannerCode}
                  adPaymentAmount={adPaymentAmount}
                />
              </div>
            </div>

            {/* Bottom Section: Cashout Form */}
            <WithdrawalForm
              token={token}
              balance={user.balance}
              withdrawals={withdrawals}
              onWithdrawalSubmitted={handleWithdrawalSubmitted}
            />

            {/* Elegant footer with dynamic WhatsApp Support */}
            <footer className="pt-8 border-t border-line text-center space-y-3">
              <div className="flex flex-wrap justify-center items-center gap-4 text-xs font-semibold text-note-light/80">
                <span>© {new Date().getFullYear()} EarnNow. All rights reserved.</span>
                <span className="text-line">|</span>
                <a
                  href={`https://wa.me/${whatsappNumber.replace(/[^0-9]/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 transition-colors"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  WhatsApp Support: {whatsappNumber}
                </a>
              </div>
              <p className="text-[10px] text-note-light/40 font-medium">
                Payments processed daily. Anti-Cheat verification enforces transparent and fair distribution.
              </p>
            </footer>
          </div>
        )}
      </main>
    </div>
  );
}
