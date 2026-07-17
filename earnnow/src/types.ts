export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  balance: number;
  dailyCount: number;
  totalAdsWatched: number;
  lastAdTimestamp: string | null;
  createdAt: string;
  banned?: boolean;
  suspicious?: boolean;
  cheatAttempts?: number;
  cheatLogs?: string[];
}

export interface WithdrawalRequest {
  id: string;
  uid: string;
  name: string;
  email: string;
  method: "bKash" | "Nagad";
  accountNumber: string;
  amount: number;
  status: "pending" | "paid" | "rejected";
  createdAt: string;
  paidAt: string | null;
}

export interface AdSlotDefinition {
  id: number;
  title: string;
  reward: number;
  durationSeconds: number;
}
