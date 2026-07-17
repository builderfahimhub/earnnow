import React, { useState, useEffect } from "react";
import { 
  Shield, Key, Users, Layers, Landmark, CheckSquare, Search, RefreshCw, 
  LogOut, CheckCircle, Ban, Unlock, AlertTriangle, ChevronDown, ChevronUp, 
  AlertCircle, XCircle, Clock, Trash2, ShieldAlert, BadgeHelp, Mail, Send
} from "lucide-react";
import { UserProfile, WithdrawalRequest } from "../types";

interface AdminConsoleProps {
  onBackToDashboard: () => void;
}

export default function AdminConsole({ onBackToDashboard }: AdminConsoleProps) {
  const [password, setPassword] = useState("");
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Admin Data State
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [withdrawalFilter, setWithdrawalFilter] = useState<"all" | "pending" | "paid" | "rejected">("all");
  const [refreshing, setRefreshing] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  // Monetization and Support Settings State
  const [adsterraDirectLink, setAdsterraDirectLink] = useState("");
  const [adsterraBannerCode, setAdsterraBannerCode] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("01765777465");
  const [adPaymentAmount, setAdPaymentAmount] = useState(2.0);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [settingsLoading, setSettingsLoading] = useState(false);

  // SMTP Settings State
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpFrom, setSmtpFrom] = useState("");
  const [smtpFromName, setSmtpFromName] = useState("EARNNOW");

  const [testEmailAddress, setTestEmailAddress] = useState("");
  const [testEmailLoading, setTestEmailLoading] = useState(false);
  const [testEmailStatus, setTestEmailStatus] = useState<{ success: boolean; message: string } | null>(null);

  const handleSendTestEmail = async () => {
    setTestEmailStatus(null);
    if (!testEmailAddress) {
      setTestEmailStatus({ success: false, message: "Please specify a test recipient email address first." });
      return;
    }
    setTestEmailLoading(true);
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";

    try {
      const response = await fetch("/api/admin/test-smtp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPass,
          smtpSecure,
          smtpFromName,
          smtpFrom,
          testEmail: testEmailAddress.trim()
        })
      });

      const data = await response.json();
      if (response.ok) {
        setTestEmailStatus({ success: true, message: data.message });
      } else {
        setTestEmailStatus({ success: false, message: data.error || "Connection validation test failed." });
      }
    } catch (err: any) {
      setTestEmailStatus({ success: false, message: err.message || "Failed to contact SMTP verification service." });
    } finally {
      setTestEmailLoading(false);
    }
  };

  // Email Campaigns Portal State
  const [emailTarget, setEmailTarget] = useState<"all" | "specific">("all");
  const [emailCustomEmail, setEmailCustomEmail] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Invalid administrator credentials.");
      }

      // Secure session in localStorage
      localStorage.setItem("earnnow_admin_token", "admin_session_token_secure");
      setIsAuthorized(true);
      fetchAdminData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdminData = async () => {
    setRefreshing(true);
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";

    try {
      // Fetch users
      const usersRes = await fetch("/api/admin/users", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const usersData = await usersRes.json();

      // Fetch withdrawals
      const withRes = await fetch("/api/admin/withdrawals", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const withData = await withRes.json();

      // Fetch system settings
      const settingsRes = await fetch("/api/admin/settings", {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (usersRes.ok && withRes.ok) {
        setUsers(usersData);
        setWithdrawals(withData);
        
        if (settingsRes.ok) {
          const settingsData = await settingsRes.json();
          setAdsterraDirectLink(settingsData.adsterraDirectLink || "");
          setAdsterraBannerCode(settingsData.adsterraBannerCode || "");
          setWhatsappNumber(settingsData.whatsappNumber || "01765777465");
          setAdPaymentAmount(settingsData.adPaymentAmount || 2.0);
          setSmtpHost(settingsData.smtpHost || "");
          setSmtpPort(settingsData.smtpPort || "587");
          setSmtpUser(settingsData.smtpUser || "");
          setSmtpPass(settingsData.smtpPass || "");
          setSmtpSecure(settingsData.smtpSecure === true || settingsData.smtpSecure === "true");
          setSmtpFrom(settingsData.smtpFrom || "");
          setSmtpFromName(settingsData.smtpFromName || "EARNNOW");
        }
      } else {
        throw new Error("Failed to load administration data rosters.");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handlePayWithdrawal = async (id: string) => {
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";
    try {
      const response = await fetch(`/api/admin/withdrawals/${id}/pay`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to mark withdrawal as paid.");
      }

      // Update local state instantly!
      setWithdrawals((prev) =>
        prev.map((w) => (w.id === id ? { ...w, status: "paid", paidAt: new Date().toISOString() } : w))
      );
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleRejectWithdrawal = async (id: string) => {
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";
    if (!confirm("Are you sure you want to REJECT this payment request? This will instantly refund the money to the user's balance!")) {
      return;
    }
    
    try {
      const response = await fetch(`/api/admin/withdrawals/${id}/reject`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to reject withdrawal.");
      }

      // Update local state instantly!
      setWithdrawals((prev) =>
        prev.map((w) => (w.id === id ? { ...w, status: "rejected" } : w))
      );
      
      // Refresh user list as balances changed
      fetchAdminData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleBanUser = async (uid: string) => {
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";
    if (!confirm("BANNED users cannot log in, cannot start ads, and cannot withdraw money. Ban this user?")) {
      return;
    }

    try {
      const response = await fetch(`/api/admin/users/${uid}/ban`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to ban user.");
      }

      // Update local state instantly!
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, banned: true } : u))
      );
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleUnbanUser = async (uid: string) => {
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";
    try {
      const response = await fetch(`/api/admin/users/${uid}/unban`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to unban user.");
      }

      // Update local state instantly!
      setUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, banned: false, suspicious: false, cheatAttempts: 0, cheatLogs: [] } : u))
      );
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("earnnow_admin_token");
    setIsAuthorized(false);
    setPassword("");
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(false);
    setSettingsLoading(true);
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";

    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          adsterraDirectLink,
          adsterraBannerCode,
          whatsappNumber,
          adPaymentAmount: parseFloat(adPaymentAmount as any) || 2.0,
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPass,
          smtpSecure,
          smtpFrom,
          smtpFromName
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save system settings.");
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSettingsLoading(false);
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setEmailSuccess(null);
    setEmailLoading(true);
    const token = localStorage.getItem("earnnow_admin_token") || "admin_session_token_secure";

    try {
      const response = await fetch("/api/admin/send-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          target: emailTarget,
          subject: emailSubject,
          message: emailMessage,
          customEmail: emailCustomEmail
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to broadcast email.");
      }

      if (data.simulated) {
        setEmailSuccess(`Email campaign processed successfully! (SMTP Credentials not configured, emails saved to local DB outbox simulator.)`);
      } else {
        setEmailSuccess(`Branded email campaign dispatched successfully! Targeted ${data.successes} address(es).`);
      }

      setEmailSubject("");
      setEmailMessage("");
      setEmailCustomEmail("");
    } catch (err: any) {
      setEmailError(err.message);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleApplyPreset = (presetType: string) => {
    if (presetType === "update") {
      setEmailSubject("Important EarnNow Account Update!");
      setEmailMessage("We have updated our EarnNow servers to provide a faster, more reliable reward experience. Please make sure your payout details are correct under your account dashboard.");
    } else if (presetType === "payout") {
      setEmailSubject("Your EarnNow Cashout Request Status Update");
      setEmailMessage("We have verified your recent withdrawal request. If there was a payout issue, your balance has been fully refunded. Please submit a new request or check your mobile banking account details.");
    } else if (presetType === "cheat") {
      setEmailSubject("EarnNow Fair Play & Anti-Cheat Policy Reminder");
      setEmailMessage("We remind all workers that using automation tools, multiple browser instances, or rapid ad clickers violates our Anti-Cheat policies. Safe and honest workers earn daily rewards securely!");
    } else {
      setEmailSubject("");
      setEmailMessage("");
    }
  };

  // Check if session token exists on load
  useEffect(() => {
    const stored = localStorage.getItem("earnnow_admin_token");
    if (stored === "admin_session_token_secure") {
      setIsAuthorized(true);
      fetchAdminData();
    }
  }, []);

  // Filter and Search logic
  const filteredUsers = users.filter(
    (u) =>
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase())
  );

  const filteredWithdrawals = withdrawals.filter((w) => {
    if (withdrawalFilter === "all") return true;
    return w.status === withdrawalFilter;
  });

  // Calculate platform stats
  const totalBalances = users.reduce((sum, u) => sum + u.balance, 0);
  const pendingAmount = withdrawals
    .filter((w) => w.status === "pending")
    .reduce((sum, w) => sum + w.amount, 0);
  const paidAmount = withdrawals
    .filter((w) => w.status === "paid")
    .reduce((sum, w) => sum + w.amount, 0);
  const totalBannedCount = users.filter((u) => u.banned).length;
  const totalCheaterCount = users.filter((u) => u.suspicious && !u.banned).length;

  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] px-4" id="admin-login-screen">
        <div className="w-full max-w-md bg-white border border-line rounded-2xl p-8 shadow-sm">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-rose-50 text-rose-600 rounded-xl mb-3 border border-rose-100">
              <Shield className="w-6 h-6 text-rose-600" />
            </div>
            <h2 className="text-2xl font-bold font-display text-ink">
              Admin Command Center
            </h2>
            <p className="text-xs font-semibold text-note-light/60 mt-1">
              Verify platform administrator authority keys to continue
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border-l-4 border-red-500 text-red-700 text-xs font-semibold rounded">
              {error}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light mb-1.5">
                Administrator Password
              </label>
              <div className="relative">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
                <input
                  type="password"
                  required
                  placeholder=""
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={onBackToDashboard}
                className="flex-1 border border-line hover:bg-paper text-note-light text-xs font-bold py-3 px-4 rounded-xl transition-all cursor-pointer"
              >
                Back to Dashboard
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-note hover:bg-note-light text-white text-xs font-bold py-3 px-4 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Authenticating..." : "Unlock Dashboard"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn" id="admin-main-panel">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white border border-line p-6 rounded-2xl shadow-sm">
        <div>
          <span className="text-xs font-bold text-red-600 bg-red-50 border border-red-100 px-2.5 py-1 rounded-full uppercase tracking-wider">
            SYSTEM ADMINISTRATIVE PREROGATIVE ACTIVE
          </span>
          <h2 className="text-2xl font-bold font-display text-ink mt-2">
            EarnNow Command Center
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchAdminData}
            disabled={refreshing}
            className="p-2.5 border border-line hover:bg-paper text-note-light rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            title="Refresh database records"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            Sync DB
          </button>
          <button
            onClick={handleLogout}
            className="p-2.5 border border-line hover:bg-rose-50 text-danger hover:border-danger/30 rounded-xl transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          <button
            onClick={onBackToDashboard}
            className="p-2.5 bg-note hover:bg-note-light text-white rounded-xl transition-all text-xs font-bold shadow-sm cursor-pointer"
          >
            User Panel
          </button>
        </div>
      </div>

      {/* Key Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-line rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-note-light/60 uppercase">Total Workers</span>
            <Users className="w-5 h-5 text-note" />
          </div>
          <p className="text-2xl font-bold font-display text-ink">{users.length}</p>
        </div>

        <div className="bg-white border border-line rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-note-light/60 uppercase">Real Balances</span>
            <Layers className="w-5 h-5 text-note" />
          </div>
          <p className="text-2xl font-bold font-display text-note">৳{totalBalances.toFixed(2)}</p>
        </div>

        <div className="bg-white border border-line rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-note-light/60 uppercase">Pending Cashout</span>
            <Landmark className="w-5 h-5 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-display text-amber-600">৳{pendingAmount.toFixed(2)}</p>
        </div>

        <div className="bg-white border border-line rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-note-light/60 uppercase">Paid Out</span>
            <CheckSquare className="w-5 h-5 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold font-display text-emerald-600">৳{paidAmount.toFixed(2)}</p>
        </div>

        <div className="bg-white border border-red-200 bg-red-50/10 rounded-2xl p-4 shadow-sm col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-red-600 uppercase">Banned Users</span>
            <ShieldAlert className="w-5 h-5 text-red-600" />
          </div>
          <p className="text-2xl font-bold font-display text-red-600">
            {totalBannedCount} <span className="text-xs font-semibold text-note-light/40">({totalCheaterCount} flagged)</span>
          </p>
        </div>
      </div>

      {/* Master Data Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* User Accounts Management Roster */}
        <div className="lg:col-span-6 bg-white border border-line rounded-2xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h3 className="text-lg font-bold font-display text-ink">User ledger</h3>
              <p className="text-xs text-note-light/60">Click a row to audit anti-cheat logs & ban/unban</p>
            </div>
            <div className="relative w-full sm:w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/40" />
              <input
                type="text"
                placeholder="Search email or name..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-paper border border-line rounded-lg text-ink focus:outline-none focus:border-note text-xs font-medium"
              />
            </div>
          </div>

          <div className="overflow-y-auto max-h-[550px] space-y-3 pr-1">
            {filteredUsers.length === 0 ? (
              <div className="text-center py-12 text-note-light/40 text-sm font-semibold">
                No user accounts match search constraints.
              </div>
            ) : (
              filteredUsers.map((u) => {
                const isExpanded = expandedUserId === u.uid;
                const logs = u.cheatLogs || [];
                return (
                  <div 
                    key={u.uid} 
                    className={`border rounded-xl transition-all duration-200 overflow-hidden ${
                      u.banned 
                        ? "bg-red-50/20 border-red-200 hover:border-red-300" 
                        : u.suspicious 
                        ? "bg-amber-50/10 border-amber-200 hover:border-amber-300"
                        : "bg-white border-line/60 hover:border-note/30"
                    }`}
                  >
                    {/* Header Row */}
                    <div 
                      onClick={() => setExpandedUserId(isExpanded ? null : u.uid)}
                      className="p-4 flex items-center justify-between cursor-pointer select-none"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink truncate">{u.name}</span>
                          {u.banned ? (
                            <span className="bg-red-100 text-red-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                              <Ban className="w-2.5 h-2.5" />
                              Banned
                            </span>
                          ) : u.suspicious ? (
                            <span className="bg-amber-100 text-amber-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              Suspicious
                            </span>
                          ) : (
                            <span className="bg-emerald-100 text-emerald-800 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">
                              Safe
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-note-light/60 font-mono truncate select-all">{u.email}</div>
                      </div>

                      <div className="flex items-center gap-4 pl-3">
                        <div className="text-right">
                          <div className="font-bold text-note">৳{u.balance.toFixed(2)}</div>
                          <div className="text-[10px] text-note-light/50 font-mono font-medium">Ads: {u.totalAdsWatched}</div>
                        </div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-note-light" /> : <ChevronDown className="w-4 h-4 text-note-light" />}
                      </div>
                    </div>

                    {/* Detailed Dropdown Panel */}
                    {isExpanded && (
                      <div className="border-t border-line/60 bg-paper/30 p-4 space-y-4 animate-fadeIn">
                        {/* Summary / Metadata */}
                        <div className="grid grid-cols-2 gap-4 text-xs">
                          <div>
                            <span className="text-[10px] text-note-light/60 uppercase font-bold block">Registration Date</span>
                            <span className="font-semibold text-ink">
                              {new Date(u.createdAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit"
                              })}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-note-light/60 uppercase font-bold block">Last Ad Claim</span>
                            <span className="font-semibold text-ink">
                              {u.lastAdTimestamp 
                                ? new Date(u.lastAdTimestamp).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit"
                                  })
                                : "Never watched"
                              }
                            </span>
                          </div>
                        </div>

                        {/* Cheat Report Area */}
                        <div className="p-3.5 rounded-xl border bg-white space-y-3">
                          <div className="flex items-center justify-between border-b pb-2">
                            <span className="text-xs font-bold text-ink flex items-center gap-1.5">
                              <ShieldAlert className="w-4 h-4 text-rose-500" />
                              Anti-Cheat Verification Record
                            </span>
                            <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded border border-amber-200">
                              Violations: {u.cheatAttempts || 0}
                            </span>
                          </div>

                          {logs.length === 0 ? (
                            <p className="text-xs text-emerald-600 font-medium flex items-center gap-1 py-1">
                              ✓ No suspicious activity detected. User is completing countdowns safely.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-[160px] overflow-y-auto">
                              {logs.map((log, i) => (
                                <div key={i} className="text-xs border-l-2 border-amber-500 pl-2 py-1 bg-amber-50/10 text-amber-800 font-medium">
                                  {log}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Ban / Unban actions */}
                        <div className="flex justify-end gap-2 pt-1 border-t border-line/40">
                          {u.banned ? (
                            <button
                              onClick={() => handleUnbanUser(u.uid)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold px-3 py-2 rounded-xl transition-all text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                            >
                              <Unlock className="w-4 h-4" />
                              UNBAN USER ACCOUNT
                            </button>
                          ) : (
                            <button
                              onClick={() => handleBanUser(u.uid)}
                              className="bg-red-600 hover:bg-red-700 text-white font-extrabold px-3 py-2 rounded-xl transition-all text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                            >
                              <Ban className="w-4 h-4" />
                              BAN USER (FLAG CHEATER)
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Withdrawal Approvals / Processing panel */}
        <div className="lg:col-span-6 bg-white border border-line rounded-2xl p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
            <div>
              <h3 className="text-lg font-bold font-display text-ink">Cashout Requests</h3>
              <p className="text-xs text-note-light/60">Approve payments or Reject to auto-refund balance</p>
            </div>
            <div className="flex bg-paper p-1 rounded-lg border border-line">
              {(["all", "pending", "paid", "rejected"] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setWithdrawalFilter(filter)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md capitalize transition-all ${
                    withdrawalFilter === filter
                      ? "bg-note text-white shadow-sm"
                      : "text-note-light/70 hover:bg-note/5"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-y-auto max-h-[550px] space-y-4 pr-1">
            {filteredWithdrawals.length === 0 ? (
              <div className="text-center py-12 text-note-light/40 text-sm font-semibold">
                No withdrawal requests fit this scope.
              </div>
            ) : (
              filteredWithdrawals.slice().reverse().map((w) => (
                <div 
                  key={w.id} 
                  className={`border rounded-xl p-4 space-y-3 transition-all duration-200 ${
                    w.status === "paid" 
                      ? "border-emerald-100 bg-emerald-50/5" 
                      : w.status === "rejected"
                      ? "border-red-100 bg-red-50/5"
                      : "border-line bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="font-bold text-ink text-sm leading-tight">{w.name}</div>
                      <div className="text-xs text-note-light/60 font-mono select-all">{w.email}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-note text-sm">৳{w.amount.toFixed(2)}</div>
                      <span className="text-[9px] text-note-light/40 font-mono block">
                        {new Date(w.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-2.5 border-t border-line/40 text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                        w.method === "bKash" ? "bg-rose-100 text-rose-700 border border-rose-200" : "bg-orange-100 text-orange-700 border border-orange-200"
                      }`}>
                        {w.method}
                      </span>
                      <span className="font-mono text-sm font-bold text-ink select-all">{w.accountNumber}</span>
                    </div>

                    <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                      {w.status === "paid" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200 text-xs">
                          <CheckCircle className="w-3.5 h-3.5 stroke-[2.5px]" />
                          Paid
                        </span>
                      ) : w.status === "rejected" ? (
                        <span className="inline-flex items-center gap-1 text-red-600 font-bold bg-red-50 px-2.5 py-1 rounded-full border border-red-200 text-xs">
                          <XCircle className="w-3.5 h-3.5 stroke-[2.5px]" />
                          Rejected & Refunded
                        </span>
                      ) : (
                        <div className="flex gap-1.5 w-full sm:w-auto">
                          <button
                            onClick={() => handleRejectWithdrawal(w.id)}
                            className="flex-1 sm:flex-none border border-red-200 hover:bg-red-50 text-red-600 font-bold px-2.5 py-1.5 rounded-lg transition-all text-xs cursor-pointer"
                          >
                            Reject & Refund
                          </button>
                          <button
                            onClick={() => handlePayWithdrawal(w.id)}
                            className="flex-1 sm:flex-none bg-coin hover:bg-coin-dark text-ink font-bold px-3 py-1.5 rounded-lg transition-all text-xs uppercase shadow-sm cursor-pointer"
                          >
                            Approve Payment
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 📧 Communications & Email Campaigns Portal */}
      <div className="bg-white border border-line rounded-2xl p-6 shadow-sm mt-8">
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 bg-note/10 rounded-lg text-note">
            <Mail className="w-5 h-5 text-coin" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-ink">Communications & Email Campaign Portal</h3>
            <p className="text-xs text-note-light/60">Broadcast branded emails to all registered workers or notify a specific user instantly</p>
          </div>
        </div>

        {emailSuccess && (
          <div className="mb-6 p-4 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800 text-xs rounded-r-lg font-bold">
            {emailSuccess}
          </div>
        )}

        {emailError && (
          <div className="mb-6 p-4 bg-danger/10 border-l-4 border-danger text-danger text-xs rounded-r-lg font-bold">
            {emailError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Dispatch Form */}
          <form onSubmit={handleSendCampaign} className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                  Target Audience
                </label>
                <select
                  value={emailTarget}
                  onChange={(e: any) => setEmailTarget(e.target.value)}
                  className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-semibold"
                >
                  <option value="all">Broadcast to All Workers ({users.length})</option>
                  <option value="specific">Single Worker Address</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                  Quick Presets
                </label>
                <select
                  onChange={(e) => handleApplyPreset(e.target.value)}
                  className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-semibold text-note"
                >
                  <option value="">-- Apply Email Template --</option>
                  <option value="update">Server & Platform Update</option>
                  <option value="payout">Withdrawal / Payment Notice</option>
                  <option value="cheat">Fair Play / Anti-Cheat Warning</option>
                </select>
              </div>
            </div>

            {emailTarget === "specific" && (
              <div className="space-y-1.5 animate-fadeIn">
                <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                  User Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="worker@example.com"
                  value={emailCustomEmail}
                  onChange={(e) => setEmailCustomEmail(e.target.value)}
                  className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-semibold"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Email Subject
              </label>
              <input
                type="text"
                required
                placeholder="Important update from EARNNOW"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-semibold"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Message Body (Plain Text or HTML Support)
              </label>
              <textarea
                rows={5}
                required
                placeholder="Compose your update message here..."
                value={emailMessage}
                onChange={(e) => setEmailMessage(e.target.value)}
                className="w-full px-4 py-3 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-medium"
              />
            </div>

            <button
              type="submit"
              disabled={emailLoading}
              className="w-full bg-note hover:bg-note-light text-white font-extrabold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer text-xs uppercase tracking-wider"
            >
              {emailLoading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Dispatch Campaign
                </>
              )}
            </button>
          </form>

          {/* Visual Live Preview Box */}
          <div className="lg:col-span-5 bg-paper rounded-2xl p-4 border border-line flex flex-col h-full min-h-[380px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-note-light/60 block mb-3">
              Live Branded Email Preview
            </span>
            <div className="bg-white border rounded-xl overflow-hidden shadow-sm flex-1 flex flex-col text-xs font-sans text-gray-700">
              {/* Header block */}
              <div className="bg-ink text-white p-4 text-center">
                <span className="text-lg font-black tracking-widest block text-coin">EARNNOW</span>
                <span className="text-[9px] uppercase tracking-wide opacity-80">Official Member Dispatch</span>
              </div>
              
              {/* Email Content body */}
              <div className="p-5 flex-1 space-y-4">
                <p className="font-bold text-gray-900">
                  Hello, {emailTarget === "specific" ? (emailCustomEmail.split("@")[0] || "Worker") : "EarnNow Worker"},
                </p>
                <div className="leading-relaxed whitespace-pre-line text-gray-600 font-medium">
                  {emailSubject ? (
                    <p className="font-extrabold text-ink mb-2 border-b pb-1">Subject: {emailSubject}</p>
                  ) : null}
                  {emailMessage || "Your composed message body will live render here in real-time. Use the options to apply presets or write a custom message..."}
                </div>
                
                {/* CTA Button */}
                <div className="pt-4 text-center">
                  <div className="inline-block bg-coin text-ink font-extrabold px-5 py-2.5 rounded-lg shadow-sm text-[10px] uppercase tracking-wider">
                    Go to EarnNow Dashboard
                  </div>
                </div>
              </div>

              {/* Footer block */}
              <div className="bg-gray-50 border-t p-4 text-center text-[10px] text-gray-400 font-medium space-y-1">
                <p>© {new Date().getFullYear()} EARNNOW Network Inc. All rights reserved.</p>
                <p>This email was sent regarding your official worker account.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ⚙️ System & Adsterra Monetization Settings */}
      <div className="bg-white border border-line rounded-2xl p-6 shadow-sm mt-8">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 bg-note/10 rounded-lg text-note">
            <ShieldAlert className="w-5 h-5 text-coin" />
          </div>
          <div>
            <h3 className="text-lg font-bold font-display text-ink">System & Adsterra Monetization Settings</h3>
            <p className="text-xs text-note-light/60">Configure your global support details, ad rates, and Adsterra network integrations</p>
          </div>
        </div>

        {saveSuccess && (
          <div className="mb-4 p-4 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800 text-xs rounded-r-lg font-medium">
            System settings updated successfully! New ad watchers and cashout users will immediately use these details.
          </div>
        )}

        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Adsterra Direct Link */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Adsterra Direct Link URL
              </label>
              <input
                type="url"
                required
                placeholder="https://www.profitablecpmrate.com/xxxxx"
                value={adsterraDirectLink}
                onChange={(e) => setAdsterraDirectLink(e.target.value)}
                className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-medium"
              />
              <p className="text-[10px] text-note-light/50 font-medium">
                When a worker touches any of the 5 ad slots or watches an ad, this link will open in a new window to earn you revenue.
              </p>
            </div>

            {/* Support WhatsApp Number */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Support WhatsApp Number
              </label>
              <input
                type="text"
                required
                placeholder="01765777465"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
                className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-medium"
              />
              <p className="text-[10px] text-note-light/50 font-medium">
                This WhatsApp number will be displayed dynamically across the platform to help users request assistance.
              </p>
            </div>

            {/* Pay Per Ad Watch */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Pay Per Ad Watch (৳)
              </label>
              <input
                type="number"
                step="0.1"
                required
                placeholder="2.00"
                value={adPaymentAmount}
                onChange={(e) => setAdPaymentAmount(parseFloat(e.target.value) || 0)}
                className="w-full px-4 py-2.5 bg-paper border border-line rounded-xl text-sm text-ink focus:outline-none focus:border-note font-mono font-bold"
              />
              <p className="text-[10px] text-note-light/50 font-medium">
                The amount of money credited to the worker's balance after completing each 15-second ad session. Default is ৳2.00.
              </p>
            </div>

            {/* Adsterra Banner Code */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Adsterra HTML Banner Script Code (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Paste your Adsterra 300x250 or 468x60 script widget code here..."
                value={adsterraBannerCode}
                onChange={(e) => setAdsterraBannerCode(e.target.value)}
                className="w-full px-4 py-2 bg-paper border border-line rounded-xl text-xs font-mono text-ink focus:outline-none focus:border-note"
              />
              <p className="text-[10px] text-note-light/50 font-medium">
                If provided, this script banner widget will be rendered live inside the 15-second ad-watching modal, generating view CPM.
              </p>
            </div>
          </div>

          {/* SMTP Configuration Parameters */}
          <div className="border-t border-line/60 pt-6 space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-note-light flex items-center gap-1.5">
              <Key className="w-4 h-4 text-coin" />
              SMTP Gateway Settings (Forgot Password & Communications Dispatcher)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-note-light">SMTP Outbound Host</label>
                <input
                  type="text"
                  placeholder="smtp.gmail.com"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-xs font-semibold text-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-note-light">SMTP Outbound Port</label>
                <input
                  type="text"
                  placeholder="587"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-xs font-semibold text-ink font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-note-light">Use Secure TLS / SSL</label>
                <div className="flex items-center h-9">
                  <input
                    type="checkbox"
                    id="smtpSecure"
                    checked={smtpSecure}
                    onChange={(e) => setSmtpSecure(e.target.checked)}
                    className="w-4 h-4 text-note border-line rounded focus:ring-note cursor-pointer"
                  />
                  <label htmlFor="smtpSecure" className="ml-2 text-xs font-bold text-ink cursor-pointer">Enable SSL/TLS (Implicit)</label>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-note-light">SMTP Login User</label>
                <input
                  type="text"
                  placeholder="support@earnnow.com"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-xs font-semibold text-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-note-light">SMTP Access Key / Password</label>
                <input
                  type="password"
                  placeholder="••••••••••••••••"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-xs font-semibold text-ink"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-note-light">Branded Sender Email Address</label>
                <input
                  type="email"
                  placeholder="noreply@earnnow.com"
                  value={smtpFrom}
                  onChange={(e) => setSmtpFrom(e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-xs font-semibold text-ink"
                />
              </div>
              <div className="space-y-1.5 md:col-span-3">
                <label className="block text-[11px] font-bold text-note-light">Sender Name Display (e.g. EARNNOW)</label>
                <input
                  type="text"
                  placeholder="EARNNOW"
                  value={smtpFromName}
                  onChange={(e) => setSmtpFromName(e.target.value)}
                  className="w-full px-3 py-2 bg-paper border border-line rounded-lg text-xs font-semibold text-ink"
                />
                <p className="text-[10px] text-note-light/40 font-medium">
                  Note: If SMTP config parameters are left blank, all reset passwords and email campaigns operate in simulated outbox logger mode.
                </p>
              </div>

              {/* Real SMTP Outbox Sender Testing Portal */}
              <div className="space-y-2.5 md:col-span-3 bg-paper p-4 rounded-xl border border-line/60 mt-3">
                <span className="text-[11px] font-black uppercase tracking-wider text-ink flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5 text-coin" />
                  Validate Outbound SMTP Gateway Connection
                </span>
                <p className="text-[10px] text-note-light/80">
                  Compose and dispatch an immediate connection test message using the parameters above. This confirms if your email gateway can reach external accounts without throwing authentication/TLS errors.
                </p>
                <div className="flex flex-col sm:flex-row gap-2 mt-2">
                  <input
                    type="email"
                    placeholder="Test Recipient: e.g. your_email@gmail.com"
                    value={testEmailAddress}
                    onChange={(e) => setTestEmailAddress(e.target.value)}
                    className="flex-1 px-3 py-2 bg-white border border-line rounded-lg text-xs font-semibold text-ink focus:outline-none focus:border-note"
                  />
                  <button
                    type="button"
                    onClick={handleSendTestEmail}
                    disabled={testEmailLoading}
                    className="bg-ink hover:bg-note text-white font-extrabold px-4 py-2 rounded-lg transition-all text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {testEmailLoading ? (
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckSquare className="w-4 h-4 text-coin" />
                        Send connection test email
                      </>
                    )}
                  </button>
                </div>
                {testEmailStatus && (
                  <div className={`p-3 rounded-lg text-xs font-bold ${testEmailStatus.success ? "bg-emerald-50 text-emerald-800 border border-emerald-100" : "bg-rose-50 text-rose-800 border border-rose-100"}`}>
                    {testEmailStatus.message}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={settingsLoading}
              className="px-6 py-3 bg-note hover:bg-note-light text-white text-xs font-extrabold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50"
            >
              {settingsLoading ? "Saving Settings..." : "Save Configuration"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
