import React, { useState } from "react";
import { LogIn, UserPlus, Mail, Lock, User, Sparkles, CheckCircle2, ArrowLeft, KeyRound } from "lucide-react";
import { motion } from "motion/react";

interface LoginSignupProps {
  onAuthSuccess: (token: string, user: any) => void;
}

export default function LoginSignup({ onAuthSuccess }: LoginSignupProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [isForgot, setIsForgot] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoverySuccess, setRecoverySuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoverySuccess(null);
    setLoading(true);

    try {
      // 1. Authenticate directly with the Backend Server
      const endpoint = isLogin ? "/api/auth/login" : "/api/auth/signup";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "An error occurred during authentication.");
      }

      onAuthSuccess(data.token, data.user);
    } catch (err: any) {
      console.error("Auth submit error:", err);
      setError(err.message || "Failed to complete authentication. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setRecoverySuccess(null);
    setLoading(true);

    if (!email) {
      setError("Please specify your email address first.");
      setLoading(false);
      return;
    }

    try {
      // Request a temporary login password from the server
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to process forgot password instructions.");
      }

      if (data.emailSent) {
        setRecoverySuccess(`Success! A temporary login key has been dispatched to ${email.toLowerCase()}. For immediate test access: your temporary password is ${data.temporaryPassword}`);
      } else {
        setRecoverySuccess(`Temporary login password successfully created: ${data.temporaryPassword}. Please use this password to sign in now.`);
      }
    } catch (err: any) {
      console.error("Forgot password submission failure:", err);
      setError(err.message || "No matching account was found with that email address.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4" id="login-signup-container">
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-white border border-line rounded-2xl p-8 shadow-sm relative overflow-hidden"
      >
        {/* Decorative corner accent */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-coin/10 rounded-bl-full pointer-events-none" />
        
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-note/10 text-note rounded-2xl mb-4">
            <Sparkles className="w-7 h-7 text-coin animate-pulse" />
          </div>
          <h2 className="text-3xl font-bold font-display text-ink tracking-tight">
            {isForgot ? "Recover Password" : "EarnNow"}
          </h2>
          <p className="text-sm text-note/70 mt-2 font-medium">
            {isForgot ? "Get temporary access to your wallet" : "Watch Ads. Build Your Wallet. Cash Out."}
          </p>
        </div>

        {!isForgot && (
          <div className="flex bg-paper p-1 rounded-xl mb-6 border border-line">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError(null);
                setRecoverySuccess(null);
              }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                isLogin
                  ? "bg-note text-white shadow-sm"
                  : "text-note-light hover:bg-note/5"
              }`}
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError(null);
                setRecoverySuccess(null);
              }}
              className={`flex-1 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer ${
                !isLogin
                  ? "bg-note text-white shadow-sm"
                  : "text-note-light hover:bg-note/5"
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Sign Up
            </button>
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 bg-danger/10 border-l-4 border-danger text-danger text-sm rounded-r-lg font-medium animate-shake">
            {error}
          </div>
        )}

        {recoverySuccess && (
          <div className="mb-6 p-4 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800 text-xs rounded-r-lg font-bold space-y-2">
            <p className="flex items-center gap-1.5 font-extrabold uppercase tracking-wide text-emerald-700">
              <KeyRound className="w-4 h-4" /> Recovery Active
            </p>
            <p className="leading-relaxed font-semibold">{recoverySuccess}</p>
          </div>
        )}

        {isForgot ? (
          <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light mb-1.5">
                Registered Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink placeholder:text-note-light/40 focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-note hover:bg-note-light text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-md flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Mail className="w-4 h-4" />
                  Dispatch Reset Email
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsForgot(false);
                setError(null);
                setRecoverySuccess(null);
              }}
              className="w-full border border-line hover:bg-paper text-note-light font-bold py-3.5 px-4 rounded-xl transition-all duration-200 flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-note-light mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
                  <input
                    type="text"
                    required
                    placeholder="Fahim Mahmud"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink placeholder:text-note-light/40 focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink placeholder:text-note-light/40 focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                  Password
                </label>
                {isLogin && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgot(true);
                      setError(null);
                      setRecoverySuccess(null);
                    }}
                    className="text-xs font-bold text-coin hover:text-coin-dark hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink placeholder:text-note-light/40 focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-note hover:bg-note-light text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-md flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : isLogin ? (
                <>
                  <LogIn className="w-4 h-4" />
                  Sign In to Earn
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Create Free Account
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-6 pt-6 border-t border-line text-center text-xs text-note-light/60 font-semibold space-y-2">
          <div className="flex items-center justify-center gap-1.5 text-note">
            <CheckCircle2 className="w-3.5 h-3.5 text-coin" />
            Each ad watched pays real rewards
          </div>
          <div className="flex items-center justify-center gap-1.5 text-note">
            <CheckCircle2 className="w-3.5 h-3.5 text-coin" />
            Withdraw instantly to bKash or Nagad (Min. ৳100)
          </div>
        </div>
      </motion.div>
    </div>
  );
}
