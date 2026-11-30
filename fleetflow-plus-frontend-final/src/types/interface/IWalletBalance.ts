export interface IWalletBalance {
  balance: number;
  refundedCredit: number;
  usedCredit: number;
  expiredCredit: number;
  nextExpiry: string | null;
  credits: { id: string; amount: number; expiresAt: string }[];
}
