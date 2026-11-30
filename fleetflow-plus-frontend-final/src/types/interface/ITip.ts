export interface ITip {
    amount: number;
    status: 'pending' | 'failed' | 'paid';
    paymentId?: string;
    paidAt?: string;
}
