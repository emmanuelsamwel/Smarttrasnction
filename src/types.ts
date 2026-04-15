export type TransactionType = 'sent' | 'received' | 'withdrawal' | 'deposit' | 'payment';
export type ServiceProvider = 'M-Pesa' | 'Airtel Money' | 'Tigo Pesa' | 'Halopesa' | 'Mixby Yas' | 'Bank' | 'Other';

export interface Transaction {
  id?: string;
  userId: string;
  amount: number;
  type: TransactionType;
  service: ServiceProvider;
  senderRecipient: string;
  balance: number;
  timestamp: string; // ISO 8601
  rawSms: string;
  transactionId: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  currency?: string;
  phone?: string;
}
