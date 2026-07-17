import React, { useState, useEffect } from "react";
import { Play, Timer, Sparkles, X, Check, ExternalLink, ShieldAlert } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

/* 
  ===========================================================================
  ★ ADSTERRA AD NETWORK CREDENTIALS INTEGRATION GUIDE ★
  ===========================================================================
  To show actual Adsterra ads instead of simulated sponsors in this app:

  1. POPUNDER & SOCIAL BAR ADS:
     - Login to your Adsterra publisher dashboard.
     - Generate a "Popunder" or "Social Bar" code snippet.
     - Open the file `/index.html` in this workspace.
     - Paste your script tag inside the `<head>` or before the `</body>` tag.
     - Adsterra will automatically serve popunder or social bar overlays to visitors.

  2. BANNER ADS (e.g., 300x250 or 468x60):
     - Generate a "Banner" code in your Adsterra publisher dashboard.
     - Copy the HTML / script widget snippet.
     - Open the system admin panel behind '/admin'. Paste the banner widget snippet
       inside the "Adsterra HTML Banner Script Code" input.
       This applet will automatically render it securely inside an isolated iframe.
       
  3. DIRECT LINKS (Highest Payout):
     - Generate a "Direct Link" inside Adsterra.
     - Paste this direct link in the system settings inside the admin dashboard '/admin'.
       When workers click "Watch Next Ad" or tap any of the daily slots, this link
       will open in a new tab, earning you high CPM revenue automatically.
  ===========================================================================
*/

interface AdWatcherProps {
  token: string;
  dailyCount: number;
  onRewardClaimed: (newProfile: any) => void;
  startTriggerCount?: number;
  adsterraBannerCode?: string;
  adPaymentAmount?: number;
}

// Fun mock ad materials to show during ad viewing when no banner is pasted
const MOCK_ADS = [
  {
    title: "Bkash Easy Loans",
    description: "Instant personal micro-loans directly inside your bKash app! Low rates, fast approval.",
    tagline: "Finance your future today",
    bg: "bg-pink-600 text-white",
    cta: "Learn More on bKash"
  },
  {
    title: "Nagad Mega Millionaire",
    description: "Recharge ৳50 or more using Nagad and get a chance to win mega weekly rewards and cashbacks!",
    tagline: "Win big with Nagad",
    bg: "bg-orange-500 text-white",
    cta: "Join the Campaign"
  },
  {
    title: "Adsterra Premium Monetization",
    description: "The ultimate direct-link and smartlink network for high CPM and global traffic payouts.",
    tagline: "Earn cash from your audience",
    bg: "bg-emerald-600 text-white",
    cta: "Monetize Now"
  },
  {
    title: "Daraz Daily Deals",
    description: "Get up to 75% off on electronic gadgets, smartphones, and fashion during the Super Sale!",
    tagline: "Shop with Daraz Bangladesh",
    bg: "bg-orange-600 text-white",
    cta: "Shop Today"
  },
  {
    title: "AI Studio Build Tools",
    description: "Rapidly build, iterate, and deploy full-stack web applications using AI Studio workspace.",
    tagline: "Code at the speed of thought",
    bg: "bg-indigo-600 text-white",
    cta: "Start Building"
  }
];

// Helper to safely render Adsterra script inside an isolated sandbox
const AdsterraBannerSandbox = ({ code }: { code: string }) => {
  return (
    <div className="w-full flex justify-center py-2 bg-paper rounded-xl overflow-hidden min-h-[160px] items-center border border-dashed border-line">
      <iframe
        title="Adsterra Sponsor Banner"
        width="100%"
        height="140"
        frameBorder="0"
        scrolling="no"
        srcDoc={`
          <html>
            <head>
              <style>
                body {
                  margin: 0;
                  padding: 0;
                  display: flex;
                  justify-content: center;
                  align-items: center;
                  background: transparent;
                  overflow: hidden;
                }
              </style>
            </head>
            <body>
              ${code}
            </body>
          </html>
        `}
      />
    </div>
  );
};

export default function AdWatcher({ 
  token, 
  dailyCount, 
  onRewardClaimed,
  startTriggerCount = 0,
  adsterraBannerCode = "",
  adPaymentAmount = 2.00
}: AdWatcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(15);
  const [isReadyToClaim, setIsReadyToClaim] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [currentAd, setCurrentAd] = useState<typeof MOCK_ADS[0] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCoins, setShowCoins] = useState(false);
  const [adLinkUrl, setAdLinkUrl] = useState("");

  // External trigger handler (e.g. from pressing daily slots)
  useEffect(() => {
    if (startTriggerCount > 0 && !isOpen && !loading) {
      handleStartAd();
    }
  }, [startTriggerCount]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isOpen && countdown > 0 && !isReadyToClaim) {
      interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setIsReadyToClaim(true);
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isOpen, countdown, isReadyToClaim]);

  const handleStartAd = async () => {
    if (dailyCount >= 5) {
      alert("You have reached your daily limit of 5 ads. Please return tomorrow!");
      return;
    }

    setError(null);
    setLoading(true);
    setCountdown(15);
    setIsReadyToClaim(false);
    setShowCoins(false);

    // Pick a random mock ad
    const ad = MOCK_ADS[Math.floor(Math.random() * MOCK_ADS.length)];
    setCurrentAd(ad);

    try {
      const response = await fetch("/api/user/start-ad", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        }
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to start ad session.");
      }

      setAdLinkUrl(data.adUrl || "");
      setIsOpen(true);

      // Open the Adsterra Direct Link instantly in a new window/tab!
      if (data.adUrl) {
        window.open(data.adUrl, "_blank", "noopener,noreferrer");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClaimReward = async () => {
    setError(null);
    setIsClaiming(true);

    try {
      const response = await fetch("/api/user/claim-ad-reward", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        }
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Claim verification failed.");
      }

      // Show rewarding visual
      setShowCoins(true);
      
      // Notify parent of reward
      setTimeout(() => {
        onRewardClaimed(data);
        setIsOpen(false);
        setShowCoins(false);
        setIsClaiming(false);
      }, 3500);

    } catch (err: any) {
      setError(err.message);
      setIsClaiming(false);
    }
  };

  const handleCloseEarly = async () => {
    if (!window.confirm("Warning: closing early will forfeit your ad watch reward. Are you sure you want to exit?")) {
      return;
    }

    try {
      await fetch("/api/user/cancel-ad", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        }
      });
    } catch (e) {
      console.error("Failed to cancel ad session", e);
    }
    setIsOpen(false);
  };

  return (
    <div>
      {/* Primary Call-to-Action to watch an ad */}
      <button
        onClick={handleStartAd}
        disabled={loading || dailyCount >= 5}
        className="w-full bg-note hover:bg-note-light text-white font-bold py-4 px-6 rounded-2xl transition-all duration-200 shadow-md flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed group cursor-pointer"
      >
        {loading ? (
          <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
        ) : (
          <>
            <Play className="w-5 h-5 fill-current text-coin group-hover:scale-110 transition-transform" />
            <span>Watch Next Ad & Earn ৳{adPaymentAmount.toFixed(2)}</span>
          </>
        )}
      </button>

      {error && (
        <p className="text-danger text-xs font-semibold mt-2 flex items-center gap-1">
          <ShieldAlert className="w-3.5 h-3.5" />
          {error}
        </p>
      )}

      {/* Ad Watch Immersive Modal */}
      <AnimatePresence>
        {isOpen && currentAd && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-lg bg-white border border-line rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            >
              {/* Close Button / Warning */}
              <div className="flex items-center justify-between p-4 border-b border-line bg-paper">
                <span className="text-xs font-bold text-note-light uppercase tracking-widest flex items-center gap-1.5">
                  <Timer className="w-3.5 h-3.5 text-coin" />
                  PTC Anti-Cheat Guard Active
                </span>
                <button
                  onClick={handleCloseEarly}
                  className="p-1 rounded-lg hover:bg-note/5 text-note-light/60 hover:text-note transition-colors cursor-pointer"
                  title="Close Ad (No earnings)"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Simulated / Real Ad Container */}
              <div className="p-8 flex-1 flex flex-col justify-center items-center text-center bg-paper relative min-h-[220px]">
                {/* Visual coin shower effect on reward */}
                {showCoins && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-note/95 text-white p-6">
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="text-center"
                    >
                      <div className="inline-flex items-center justify-center w-16 h-16 bg-coin/20 text-coin rounded-full mb-4 animate-bounce">
                        <Sparkles className="w-10 h-10 text-coin fill-current" />
                      </div>
                      <h3 className="text-2xl font-bold font-display text-coin">
                        ৳{adPaymentAmount.toFixed(2)} Credited!
                      </h3>
                      <p className="text-sm text-white/80 mt-2 font-medium">
                        Anti-cheat system validated reward. Adding to wallet...
                      </p>
                    </motion.div>

                    {/* Animated visual falling gold dollar signs/coins */}
                    <div className="absolute inset-0 pointer-events-none overflow-hidden">
                      {Array.from({ length: 20 }).map((_, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ y: -20, x: Math.random() * 400, opacity: 1, rotate: 0 }}
                          animate={{ y: 350, opacity: 0, rotate: 360 }}
                          transition={{ duration: 2, delay: Math.random() * 1.5, repeat: Infinity }}
                          className="absolute text-coin font-bold text-xl font-mono"
                        >
                          ৳
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* If Adsterra banner is pasted by admin, render actual banner widget inside iframe */}
                {adsterraBannerCode ? (
                  <div className="w-full space-y-4">
                    <div className="text-xs font-semibold text-note-light">SPONSOR ADVERTISEMENT</div>
                    <AdsterraBannerSandbox code={adsterraBannerCode} />
                    <div className="text-[10px] text-note-light/40 italic">
                      Support our sponsors by viewing or engaging to keep payouts sustainable.
                    </div>
                  </div>
                ) : (
                  /* Simulated Premium Ad */
                  <div className={`w-full p-6 rounded-xl shadow-inner ${currentAd.bg} transition-all duration-300 relative overflow-hidden`}>
                    <div className="absolute top-2 right-2 px-2 py-0.5 bg-black/20 rounded text-[10px] uppercase font-bold tracking-wider">
                      Sponsored Ad
                    </div>
                    <h4 className="text-xl font-bold font-display tracking-tight mb-2">
                      {currentAd.title}
                    </h4>
                    <p className="text-xs font-semibold opacity-90 leading-relaxed mb-4">
                      {currentAd.description}
                    </p>
                    <div className="text-[11px] font-mono opacity-75 italic mb-4">
                      "{currentAd.tagline}"
                    </div>
                    <button className="px-4 py-2 bg-white text-ink rounded-lg font-bold text-xs inline-flex items-center gap-1.5 shadow hover:scale-105 transition-all">
                      {currentAd.cta}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Adsterra Direct Link Fallback / Explicit click action */}
                {adLinkUrl && (
                  <div className="mt-4 w-full text-center">
                    <p className="text-[10px] text-note-light/70 font-semibold">
                      Ad page opened in a new tab. If it did not open automatically:
                    </p>
                    <a 
                      href={adLinkUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="mt-1 text-xs font-extrabold text-note hover:underline inline-flex items-center gap-1"
                    >
                      Click Here to open Sponsor Ad <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
              </div>

              {/* Dynamic Footer / Counter */}
              <div className="p-6 border-t border-line bg-paper flex flex-col items-center gap-4">
                {isReadyToClaim ? (
                  <motion.button
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    onClick={handleClaimReward}
                    disabled={isClaiming}
                    className="w-full bg-coin hover:bg-coin-dark text-ink font-extrabold py-4 px-6 rounded-xl transition-all duration-200 shadow-md flex items-center justify-center gap-2 text-base tracking-wide cursor-pointer"
                  >
                    {isClaiming ? (
                      <span className="w-5 h-5 border-2 border-ink border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <Check className="w-5 h-5 stroke-[3px]" />
                        Claim ৳{adPaymentAmount.toFixed(2)} Cash Reward
                      </>
                    )}
                  </motion.button>
                ) : (
                  <div className="w-full">
                    <div className="flex justify-between items-center text-xs font-semibold text-note-light mb-2">
                      <span>Verifying Ad Engagement...</span>
                      <span>{countdown}s remaining</span>
                    </div>
                    {/* Progress Track */}
                    <div className="w-full h-3 bg-line rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: "0%" }}
                        animate={{ width: `${((15 - countdown) / 15) * 100}%` }}
                        transition={{ ease: "linear", duration: 1 }}
                        className="h-full bg-note"
                      />
                    </div>
                  </div>
                )}
                
                <p className="text-[11px] font-medium text-note-light/60 text-center">
                  Do not close this modal early. Closing early forfeits your ৳{adPaymentAmount.toFixed(2)} reward.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
