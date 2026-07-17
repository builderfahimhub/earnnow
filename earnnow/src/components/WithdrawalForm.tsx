import React, { useState } from "react";
import { Wallet, Smartphone, Landmark, ArrowUpRight, CheckCircle2, Clock, AlertCircle, XCircle } from "lucide-react";
import { WithdrawalRequest } from "../types";

interface WithdrawalFormProps {
  token: string;
  balance: number;
  withdrawals: WithdrawalRequest[];
  onWithdrawalSubmitted: (newBalance: number, newWithdrawal: WithdrawalRequest) => void;
}

export default function WithdrawalForm({ token, balance, withdrawals, onWithdrawalSubmitted }: WithdrawalFormProps) {
  const [method, setMethod] = useState<"bKash" | "Nagad">("bKash");
  const [accountNumber, setAccountNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Check if user has already requested a withdrawal in the last 30 days (excluding rejected ones)
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const activeWithdrawalInThirtyDays = withdrawals
    .filter((w) => w.status !== "rejected")
    .find((w) => {
      const withdrawDate = new Date(w.createdAt);
      return withdrawDate >= thirtyDaysAgo;
    });

  const nextAllowedWithdrawalDate = activeWithdrawalInThirtyDays
    ? new Date(new Date(activeWithdrawalInThirtyDays.createdAt).getTime() + 30 * 24 * 60 * 60 * 1000)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (activeWithdrawalInThirtyDays) {
      setError(`Limit Exceeded: You can only get payment once a month (every 30 days). Next eligible date is ${nextAllowedWithdrawalDate?.toLocaleDateString()}.`);
      return;
    }

    // Basic Validation
    if (!accountNumber) {
      setError("Please provide a phone number.");
      return;
    }
    const bdPhoneRegex = /^01[3-9]\d{8}$/;
    if (!bdPhoneRegex.test(accountNumber)) {
      setError("Please provide a valid 11-digit Bangladeshi mobile number (e.g., 017XXXXXXXX).");
      return;
    }

    const numericAmount = parseFloat(amount);
    if (isNaN(numericAmount) || numericAmount < 100) {
      setError("Minimum cash-out threshold is ৳100.00.");
      return;
    }

    if (numericAmount > balance) {
      setError(`Insufficient balance. You only have ৳${balance.toFixed(2)} in your wallet.`);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/user/withdraw", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ method, accountNumber, amount: numericAmount })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to submit cash-out request.");
      }

      setSuccess("Your withdrawal request has been submitted successfully and is pending admin approval!");
      setAccountNumber("");
      setAmount("");
      onWithdrawalSubmitted(data.balance, data.withdrawal);

      // Clear success banner after 5s
      setTimeout(() => setSuccess(null), 5000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillMaxAmount = () => {
    if (balance >= 100) {
      setAmount(balance.toFixed(2));
    } else {
      setError("You must have at least ৳100.00 to cash out.");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Withdrawal Form Card */}
      <div className="lg:col-span-5 bg-white border border-line rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-6">
          <div className="p-2 bg-note/10 rounded-lg text-note">
            <Wallet className="w-5 h-5 text-coin" />
          </div>
          <h3 className="text-xl font-bold font-display text-ink">
            Request Cashout
          </h3>
        </div>

        {error && (
          <div className="mb-4 p-4 bg-danger/10 border-l-4 border-danger text-danger text-xs rounded-r-lg font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mb-4 p-4 bg-emerald-50 border-l-4 border-emerald-500 text-emerald-800 text-xs rounded-r-lg font-medium flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Method Select */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-note-light mb-2">
              Select Wallet Provider
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMethod("bKash")}
                className={`p-4 rounded-xl border-2 transition-all text-left flex flex-col justify-between h-24 ${
                  method === "bKash"
                    ? "border-[#E11D48] bg-rose-50 text-[#E11D48]"
                    : "border-line bg-paper hover:bg-note/5 text-note-light"
                }`}
              >
                <div className="flex justify-between items-center w-full">
                  <span className="font-extrabold text-sm tracking-tight font-display">bKash</span>
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${method === "bKash" ? "border-[#E11D48]" : "border-line"}`}>
                    {method === "bKash" && <div className="w-2 h-2 rounded-full bg-[#E11D48]" />}
                  </div>
                </div>
                <span className="text-[10px] font-bold opacity-80 uppercase tracking-widest">Mobile Wallet</span>
              </button>

              <button
                type="button"
                onClick={() => setMethod("Nagad")}
                className={`p-4 rounded-xl border-2 transition-all text-left flex flex-col justify-between h-24 ${
                  method === "Nagad"
                    ? "border-[#EA580C] bg-orange-50 text-[#EA580C]"
                    : "border-line bg-paper hover:bg-note/5 text-note-light"
                }`}
              >
                <div className="flex justify-between items-center w-full">
                  <span className="font-extrabold text-sm tracking-tight font-display">Nagad</span>
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${method === "Nagad" ? "border-[#EA580C]" : "border-line"}`}>
                    {method === "Nagad" && <div className="w-2 h-2 rounded-full bg-[#EA580C]" />}
                  </div>
                </div>
                <span className="text-[10px] font-bold opacity-80 uppercase tracking-widest">Digital Wallet</span>
              </button>
            </div>
          </div>

          {/* Account Number */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-note-light mb-1.5">
              Personal {method} Number
            </label>
            <div className="relative">
              <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
              <input
                type="text"
                required
                maxLength={11}
                placeholder="017XXXXXXXX"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink placeholder:text-note-light/40 focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
              />
            </div>
            <p className="text-[10px] font-semibold text-note-light/60 mt-1">
              Must be a valid 11-digit mobile wallet number.
            </p>
          </div>

          {/* Cashout Amount */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-note-light">
                Cashout Amount (৳)
              </label>
              <button
                type="button"
                onClick={fillMaxAmount}
                className="text-xs font-bold text-note hover:text-note-light cursor-pointer"
              >
                Max Available (৳{balance.toFixed(2)})
              </button>
            </div>
            <div className="relative">
              <Landmark className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-note-light/50" />
              <input
                type="text"
                required
                placeholder="100.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                className="w-full pl-10 pr-4 py-3 bg-paper border border-line rounded-xl text-ink placeholder:text-note-light/40 focus:outline-none focus:ring-2 focus:ring-note/20 focus:border-note transition-all text-sm font-medium"
              />
            </div>
            <p className="text-[10px] font-semibold text-note-light/60 mt-1">
              Minimum: ৳100.00 • No processing fees apply.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || balance < 100 || !!activeWithdrawalInThirtyDays}
            className="w-full bg-note hover:bg-note-light text-white font-bold py-3.5 px-4 rounded-xl transition-all duration-200 shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : activeWithdrawalInThirtyDays ? (
              <span>Once-A-Month Limit Active</span>
            ) : (
              <>
                <ArrowUpRight className="w-4 h-4" />
                Submit Cashout Request
              </>
            )}
          </button>
        </form>
      </div>

      {/* Cashout History Card */}
      <div className="lg:col-span-7 bg-white border border-line rounded-2xl p-6 shadow-sm flex flex-col justify-between">
        <div>
          <h3 className="text-xl font-bold font-display text-ink mb-4 flex items-center gap-2">
            Withdrawal History
          </h3>
          
          {withdrawals.length === 0 ? (
            <div className="text-center py-12 bg-paper rounded-xl border border-dashed border-line">
              <p className="text-sm font-medium text-note-light/50">
                You haven't requested any cashouts yet.
              </p>
              <p className="text-xs text-note-light/40 mt-1">
                Once you earn ৳100.00 or more, submit a request to see it here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs font-bold uppercase tracking-wider text-note-light/60">
                    <th className="py-3">Method</th>
                    <th className="py-3">Account</th>
                    <th className="py-3">Amount</th>
                    <th className="py-3">Date</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="text-sm font-medium text-ink divide-y divide-line/30">
                  {withdrawals.slice().reverse().map((w) => (
                    <tr key={w.id} className="hover:bg-paper/50 transition-colors">
                      <td className="py-3">
                        <span className={`px-2 py-1 rounded text-[10px] font-extrabold tracking-tight uppercase ${
                          w.method === "bKash" ? "bg-rose-100 text-rose-700" : "bg-orange-100 text-orange-700"
                        }`}>
                          {w.method}
                        </span>
                      </td>
                      <td className="py-3 font-mono text-xs">{w.accountNumber}</td>
                      <td className="py-3 text-note font-bold">৳{w.amount.toFixed(2)}</td>
                      <td className="py-3 text-xs text-note-light/70">
                        {new Date(w.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric"
                        })}
                      </td>
                      <td className="py-3">
                        {w.status === "paid" ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 bg-emerald-50 border border-emerald-200 text-[11px] font-bold px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3 stroke-[2.5px]" />
                            Paid
                          </span>
                        ) : w.status === "rejected" ? (
                          <span className="inline-flex items-center gap-1 text-red-600 bg-red-50 border border-red-200 text-[11px] font-bold px-2 py-0.5 rounded-full">
                            <XCircle className="w-3 h-3 stroke-[2.5px]" />
                            Rejected (Refunded)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-600 bg-amber-50 border border-amber-200 text-[11px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-6 p-4 bg-paper rounded-xl border border-line text-xs text-note-light/70 font-semibold space-y-2">
          <div className="flex items-start gap-1.5 text-amber-700 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Monthly limit active: Workers can withdraw payment once a month (once every 30 days) to prevent spamming. Refunded/rejected attempts do not count against this limit.</span>
          </div>
          <div className="flex items-start gap-1.5 pt-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-coin shrink-0 mt-0.5" />
            <span>Withdrawals are usually processed inside 24 hours.</span>
          </div>
          <div className="flex items-start gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-coin shrink-0 mt-0.5" />
            <span>Cashout directly to your personal mobile wallet number. No fees.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
