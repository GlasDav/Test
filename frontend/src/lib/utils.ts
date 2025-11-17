import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { format } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(amount: number, currency: string = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
  }).format(amount)
}

export function formatDate(date: string | Date, formatString: string = 'MMM dd, yyyy'): string {
  const dateObj = typeof date === 'string' ? new Date(date) : date
  return format(dateObj, formatString)
}

export function formatDateTime(date: string | Date): string {
  return formatDate(date, 'MMM dd, yyyy HH:mm')
}

export function getStatusColor(status: string): string {
  const statusColors: Record<string, string> = {
    // Invoice/Bill statuses
    DRAFT: 'bg-gray-100 text-gray-800',
    SENT: 'bg-blue-100 text-blue-800',
    PAID: 'bg-green-100 text-green-800',
    PARTIALLY_PAID: 'bg-yellow-100 text-yellow-800',
    OVERDUE: 'bg-red-100 text-red-800',
    CANCELLED: 'bg-red-100 text-red-800',
    SCHEDULED: 'bg-purple-100 text-purple-800',
    
    // Account types
    ASSET: 'bg-green-100 text-green-800',
    LIABILITY: 'bg-red-100 text-red-800',
    EQUITY: 'bg-blue-100 text-blue-800',
    REVENUE: 'bg-emerald-100 text-emerald-800',
    EXPENSE: 'bg-orange-100 text-orange-800',
  }
  
  return statusColors[status] || 'bg-gray-100 text-gray-800'
}

export function getAccountTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    ASSET: 'Asset',
    LIABILITY: 'Liability',
    EQUITY: 'Equity',
    REVENUE: 'Revenue',
    EXPENSE: 'Expense',
  }
  
  return labels[type] || type
}

export function getAccountSubtypeLabel(subtype: string): string {
  const labels: Record<string, string> = {
    CURRENT_ASSET: 'Current Asset',
    FIXED_ASSET: 'Fixed Asset',
    INVENTORY: 'Inventory',
    ACCOUNTS_RECEIVABLE: 'Accounts Receivable',
    CASH: 'Cash',
    BANK: 'Bank',
    CURRENT_LIABILITY: 'Current Liability',
    LONG_TERM_LIABILITY: 'Long-term Liability',
    ACCOUNTS_PAYABLE: 'Accounts Payable',
    COMMON_STOCK: 'Common Stock',
    RETAINED_EARNINGS: 'Retained Earnings',
    SALES_REVENUE: 'Sales Revenue',
    SERVICE_REVENUE: 'Service Revenue',
    OTHER_REVENUE: 'Other Revenue',
    COST_OF_GOODS_SOLD: 'Cost of Goods Sold',
    OPERATING_EXPENSE: 'Operating Expense',
    DEPRECIATION_EXPENSE: 'Depreciation Expense',
    INTEREST_EXPENSE: 'Interest Expense',
    TAX_EXPENSE: 'Tax Expense',
  }
  
  return labels[subtype] || subtype
}

export function getPaymentMethodLabel(method: string): string {
  const labels: Record<string, string> = {
    CASH: 'Cash',
    BANK_TRANSFER: 'Bank Transfer',
    CREDIT_CARD: 'Credit Card',
    DEBIT_CARD: 'Debit Card',
    CHECK: 'Check',
    ONLINE_PAYMENT: 'Online Payment',
  }
  
  return labels[method] || method
}

export function getTransactionTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    INCOME: 'Income',
    EXPENSE: 'Expense',
    TRANSFER: 'Transfer',
    ADJUSTMENT: 'Adjustment',
  }
  
  return labels[type] || type
}

export function calculateDaysOverdue(dueDate: string | Date): number {
  const due = new Date(dueDate)
  const today = new Date()
  const diffTime = today.getTime() - due.getTime()
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24))
}

export function isOverdue(dueDate: string | Date): boolean {
  return calculateDaysOverdue(dueDate) > 0
}

export function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return text.substring(0, maxLength) + '...'
}

export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

export function generateRandomColor(): string {
  const colors = [
    '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6',
    '#ec4899', '#14b8a6', '#f97316', '#06b6d4', '#84cc16'
  ]
  return colors[Math.floor(Math.random() * colors.length)]
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

export function validatePhone(phone: string): boolean {
  const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/
  return phoneRegex.test(phone)
}

export function formatPhoneNumber(phone: string): string {
  // Remove all non-digits
  const cleaned = phone.replace(/\D/g, '')
  
  // Format as (xxx) xxx-xxxx for US numbers
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`
  }
  
  return phone
}

export function downloadFile(data: any, filename: string, type: string = 'application/json'): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.URL.revokeObjectURL(url)
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(text)
  }
  
  // Fallback for older browsers
  const textArea = document.createElement('textarea')
  textArea.value = text
  document.body.appendChild(textArea)
  textArea.focus()
  textArea.select()
  
  try {
    document.execCommand('copy')
    return Promise.resolve()
  } catch (err) {
    return Promise.reject(err)
  } finally {
    document.body.removeChild(textArea)
  }
}