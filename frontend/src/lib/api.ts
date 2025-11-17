import axios, { AxiosResponse } from 'axios';
import { 
  User, 
  Company, 
  Account, 
  Customer, 
  Vendor, 
  Invoice, 
  Bill, 
  Transaction, 
  JournalEntry,
  LoginCredentials,
  RegisterData,
  AuthResponse,
  ApiResponse,
  PaginatedResponse
} from '@/types';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:3001/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor to include auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('authToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Add response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('authToken');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response: AxiosResponse<AuthResponse> = await api.post('/auth/login', credentials);
    return response.data;
  },

  register: async (data: RegisterData): Promise<AuthResponse> => {
    const response: AxiosResponse<AuthResponse> = await api.post('/auth/register', data);
    return response.data;
  },

  getCurrentUser: async (): Promise<User> => {
    const response: AxiosResponse<User> = await api.get('/auth/me');
    return response.data;
  },

  updateProfile: async (data: Partial<User>): Promise<{ message: string; user: User }> => {
    const response = await api.put('/auth/me', data);
    return response.data;
  },

  changePassword: async (data: { currentPassword: string; newPassword: string }): Promise<{ message: string }> => {
    const response = await api.put('/auth/change-password', data);
    return response.data;
  },
};

// Companies API
export const companiesAPI = {
  getAll: async (): Promise<Company[]> => {
    const response = await api.get('/companies');
    return response.data;
  },

  getById: async (id: string): Promise<Company> => {
    const response = await api.get(`/companies/${id}`);
    return response.data;
  },

  create: async (data: Partial<Company>): Promise<{ message: string; company: Company }> => {
    const response = await api.post('/companies', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Company>): Promise<{ message: string; company: Company }> => {
    const response = await api.put(`/companies/${id}`, data);
    return response.data;
  },

  getUsers: async (companyId: string): Promise<any[]> => {
    const response = await api.get(`/companies/${companyId}/users`);
    return response.data;
  },

  inviteUser: async (companyId: string, data: { email: string; role: string }): Promise<any> => {
    const response = await api.post(`/companies/${companyId}/users`, data);
    return response.data;
  },

  removeUser: async (companyId: string, userId: string): Promise<{ message: string }> => {
    const response = await api.delete(`/companies/${companyId}/users/${userId}`);
    return response.data;
  },
};

// Accounts API
export const accountsAPI = {
  getAll: async (companyId: string): Promise<Account[]> => {
    const response = await api.get('/accounts', { params: { companyId } });
    return response.data;
  },

  getById: async (id: string): Promise<Account> => {
    const response = await api.get(`/accounts/${id}`);
    return response.data;
  },

  create: async (data: Partial<Account>): Promise<{ message: string; account: Account }> => {
    const response = await api.post('/accounts', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Account>): Promise<{ message: string; account: Account }> => {
    const response = await api.put(`/accounts/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/accounts/${id}`);
    return response.data;
  },

  getBalance: async (id: string, asOfDate?: string): Promise<any> => {
    const response = await api.get(`/accounts/${id}/balance`, { params: { asOfDate } });
    return response.data;
  },
};

// Customers API
export const customersAPI = {
  getAll: async (companyId: string, page?: number, limit?: number, search?: string): Promise<PaginatedResponse<Customer>> => {
    const response = await api.get('/customers', { 
      params: { companyId, page, limit, search } 
    });
    return response.data;
  },

  getById: async (id: string): Promise<Customer> => {
    const response = await api.get(`/customers/${id}`);
    return response.data;
  },

  create: async (data: Partial<Customer>): Promise<{ message: string; customer: Customer }> => {
    const response = await api.post('/customers', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Customer>): Promise<{ message: string; customer: Customer }> => {
    const response = await api.put(`/customers/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/customers/${id}`);
    return response.data;
  },

  getStatement: async (id: string, startDate?: string, endDate?: string): Promise<any> => {
    const response = await api.get(`/customers/${id}/statement`, { params: { startDate, endDate } });
    return response.data;
  },
};

// Vendors API
export const vendorsAPI = {
  getAll: async (companyId: string, page?: number, limit?: number, search?: string): Promise<PaginatedResponse<Vendor>> => {
    const response = await api.get('/vendors', { 
      params: { companyId, page, limit, search } 
    });
    return response.data;
  },

  getById: async (id: string): Promise<Vendor> => {
    const response = await api.get(`/vendors/${id}`);
    return response.data;
  },

  create: async (data: Partial<Vendor>): Promise<{ message: string; vendor: Vendor }> => {
    const response = await api.post('/vendors', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Vendor>): Promise<{ message: string; vendor: Vendor }> => {
    const response = await api.put(`/vendors/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/vendors/${id}`);
    return response.data;
  },

  getStatement: async (id: string, startDate?: string, endDate?: string): Promise<any> => {
    const response = await api.get(`/vendors/${id}/statement`, { params: { startDate, endDate } });
    return response.data;
  },
};

// Invoices API
export const invoicesAPI = {
  getAll: async (companyId: string, page?: number, limit?: number, status?: string, customerId?: string, search?: string): Promise<PaginatedResponse<Invoice>> => {
    const response = await api.get('/invoices', { 
      params: { companyId, page, limit, status, customerId, search } 
    });
    return response.data;
  },

  getById: async (id: string): Promise<Invoice> => {
    const response = await api.get(`/invoices/${id}`);
    return response.data;
  },

  create: async (data: Partial<Invoice>): Promise<{ message: string; invoice: Invoice }> => {
    const response = await api.post('/invoices', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Invoice>): Promise<{ message: string; invoice: Invoice }> => {
    const response = await api.put(`/invoices/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/invoices/${id}`);
    return response.data;
  },

  addPayment: async (id: string, data: any): Promise<{ message: string; payment: any }> => {
    const response = await api.post(`/invoices/${id}/payments`, data);
    return response.data;
  },
};

// Bills API
export const billsAPI = {
  getAll: async (companyId: string, page?: number, limit?: number, status?: string, vendorId?: string, search?: string): Promise<PaginatedResponse<Bill>> => {
    const response = await api.get('/bills', { 
      params: { companyId, page, limit, status, vendorId, search } 
    });
    return response.data;
  },

  getById: async (id: string): Promise<Bill> => {
    const response = await api.get(`/bills/${id}`);
    return response.data;
  },

  create: async (data: Partial<Bill>): Promise<{ message: string; bill: Bill }> => {
    const response = await api.post('/bills', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Bill>): Promise<{ message: string; bill: Bill }> => {
    const response = await api.put(`/bills/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/bills/${id}`);
    return response.data;
  },

  addPayment: async (id: string, data: any): Promise<{ message: string; payment: any }> => {
    const response = await api.post(`/bills/${id}/payments`, data);
    return response.data;
  },
};

// Transactions API
export const transactionsAPI = {
  getAll: async (companyId: string, page?: number, limit?: number, type?: string, startDate?: string, endDate?: string, accountId?: string): Promise<PaginatedResponse<Transaction>> => {
    const response = await api.get('/transactions', { 
      params: { companyId, page, limit, type, startDate, endDate, accountId } 
    });
    return response.data;
  },

  getById: async (id: string): Promise<Transaction> => {
    const response = await api.get(`/transactions/${id}`);
    return response.data;
  },

  create: async (data: Partial<Transaction>): Promise<{ message: string; transaction: Transaction }> => {
    const response = await api.post('/transactions', data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/transactions/${id}`);
    return response.data;
  },
};

// Journal Entries API
export const journalEntriesAPI = {
  getAll: async (companyId: string, page?: number, limit?: number, startDate?: string, endDate?: string): Promise<PaginatedResponse<JournalEntry>> => {
    const response = await api.get('/journal-entries', { 
      params: { companyId, page, limit, startDate, endDate } 
    });
    return response.data;
  },

  getById: async (id: string): Promise<JournalEntry> => {
    const response = await api.get(`/journal-entries/${id}`);
    return response.data;
  },

  create: async (data: Partial<JournalEntry>): Promise<{ message: string; journalEntry: JournalEntry }> => {
    const response = await api.post('/journal-entries', data);
    return response.data;
  },

  delete: async (id: string): Promise<{ message: string }> => {
    const response = await api.delete(`/journal-entries/${id}`);
    return response.data;
  },
};

// Reports API
export const reportsAPI = {
  getBalanceSheet: async (companyId: string, asOfDate?: string): Promise<any> => {
    const response = await api.get('/reports/balance-sheet', { params: { companyId, asOfDate } });
    return response.data;
  },

  getProfitLoss: async (companyId: string, startDate?: string, endDate?: string): Promise<any> => {
    const response = await api.get('/reports/profit-loss', { params: { companyId, startDate, endDate } });
    return response.data;
  },

  getCashFlow: async (companyId: string, startDate?: string, endDate?: string): Promise<any> => {
    const response = await api.get('/reports/cash-flow', { params: { companyId, startDate, endDate } });
    return response.data;
  },

  getTrialBalance: async (companyId: string, asOfDate?: string): Promise<any> => {
    const response = await api.get('/reports/trial-balance', { params: { companyId, asOfDate } });
    return response.data;
  },

  getGeneralLedger: async (companyId: string, accountId?: string, startDate?: string, endDate?: string, page?: number, limit?: number): Promise<any> => {
    const response = await api.get('/reports/general-ledger', { 
      params: { companyId, accountId, startDate, endDate, page, limit } 
    });
    return response.data;
  },
};

export default api;