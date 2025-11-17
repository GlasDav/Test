export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'USER';
  isActive: boolean;
  createdAt: string;
  companyUsers?: CompanyUser[];
}

export interface CompanyUser {
  id: string;
  userId: string;
  companyId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  createdAt: string;
  company?: Company;
  user?: User;
}

export interface Company {
  id: string;
  name: string;
  legalName?: string;
  taxId?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: Address;
  currency: Currency;
  fiscalYearStart: number;
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  street?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}

export interface Account {
  id: string;
  companyId: string;
  code: string;
  name: string;
  description?: string;
  type: AccountType;
  subtype?: AccountSubtype;
  isActive: boolean;
  balance: number;
  createdAt: string;
  updatedAt: string;
  parent?: Account;
  children?: Account[];
}

export interface Customer {
  id: string;
  companyId: string;
  name: string;
  email?: string;
  phone?: string;
  taxId?: string;
  address?: Address;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    invoices: number;
  };
  invoices?: Invoice[];
}

export interface Vendor {
  id: string;
  companyId: string;
  name: string;
  email?: string;
  phone?: string;
  taxId?: string;
  address?: Address;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    bills: number;
  };
  bills?: Bill[];
}

export interface Invoice {
  id: string;
  companyId: string;
  customerId: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  status: InvoiceStatus;
  currency: Currency;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  notes?: string;
  terms?: string;
  createdAt: string;
  updatedAt: string;
  customer?: Customer;
  createdBy?: User;
  lineItems?: InvoiceLineItem[];
  payments?: InvoicePayment[];
  _count?: {
    payments: number;
  };
}

export interface InvoiceLineItem {
  id: string;
  invoiceId: string;
  accountId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  amount: number;
  createdAt: string;
  account?: Account;
}

export interface InvoicePayment {
  id: string;
  invoiceId: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  createdAt: string;
}

export interface Bill {
  id: string;
  companyId: string;
  vendorId: string;
  billNumber: string;
  issueDate: string;
  dueDate: string;
  status: BillStatus;
  currency: Currency;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  vendor?: Vendor;
  createdBy?: User;
  lineItems?: BillLineItem[];
  payments?: BillPayment[];
  _count?: {
    payments: number;
  };
}

export interface BillLineItem {
  id: string;
  billId: string;
  accountId: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  amount: number;
  createdAt: string;
  account?: Account;
}

export interface BillPayment {
  id: string;
  billId: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference?: string;
  notes?: string;
  createdAt: string;
}

export interface Transaction {
  id: string;
  companyId: string;
  description: string;
  date: string;
  amount: number;
  currency: Currency;
  type: TransactionType;
  reference?: string;
  createdAt: string;
  lines?: TransactionLine[];
  customer?: Customer;
  vendor?: Vendor;
}

export interface TransactionLine {
  id: string;
  transactionId: string;
  accountId: string;
  description?: string;
  debit: number;
  credit: number;
  createdAt: string;
  account?: Account;
}

export interface JournalEntry {
  id: string;
  companyId: string;
  entryNumber: string;
  date: string;
  description?: string;
  createdAt: string;
  lines?: JournalEntryLine[];
}

export interface JournalEntryLine {
  id: string;
  journalEntryId: string;
  accountId: string;
  description?: string;
  debit: number;
  credit: number;
  createdAt: string;
  account?: Account;
}

// Enums
export type Currency = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'JPY' | 'CNY' | 'INR';
export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
export type AccountSubtype = 
  | 'CURRENT_ASSET' | 'FIXED_ASSET' | 'INVENTORY' | 'ACCOUNTS_RECEIVABLE' | 'CASH' | 'BANK'
  | 'CURRENT_LIABILITY' | 'LONG_TERM_LIABILITY' | 'ACCOUNTS_PAYABLE'
  | 'COMMON_STOCK' | 'RETAINED_EARNINGS'
  | 'SALES_REVENUE' | 'SERVICE_REVENUE' | 'OTHER_REVENUE'
  | 'COST_OF_GOODS_SOLD' | 'OPERATING_EXPENSE' | 'DEPRECIATION_EXPENSE' | 'INTEREST_EXPENSE' | 'TAX_EXPENSE';
export type InvoiceStatus = 'DRAFT' | 'SENT' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED';
export type BillStatus = 'DRAFT' | 'SCHEDULED' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CANCELLED';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'CHECK' | 'ONLINE_PAYMENT';
export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER' | 'ADJUSTMENT';

// API Response Types
export interface ApiResponse<T> {
  data?: T;
  error?: {
    message: string;
  };
  message?: string;
}

export interface PaginatedResponse<T> {
  data?: T[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
  error?: {
    message: string;
  };
}

// Auth Types
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  companyName?: string;
}

export interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

// Dashboard Types
export interface DashboardStats {
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
  outstandingInvoices: number;
  unpaidBills: number;
  cashBalance: number;
  accountsReceivable: number;
  accountsPayable: number;
}

export interface RecentTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
}

export interface ChartData {
  name: string;
  value: number;
  date?: string;
}