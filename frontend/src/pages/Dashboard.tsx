import React from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Users, 
  FileText, 
  Receipt,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';

const Dashboard: React.FC = () => {
  // Mock data - in a real app, this would come from API calls
  const stats = {
    totalRevenue: 125430,
    totalExpenses: 87320,
    netIncome: 38110,
    outstandingInvoices: 24500,
    unpaidBills: 18200,
    cashBalance: 156780,
    accountsReceivable: 24500,
    accountsPayable: 18200,
  };

  const recentTransactions = [
    { id: '1', description: 'Client payment - ABC Corp', amount: 5000, type: 'income', date: '2024-01-15' },
    { id: '2', description: 'Office supplies', amount: 250, type: 'expense', date: '2024-01-14' },
    { id: '3', description: 'Consulting services - XYZ Ltd', amount: 3500, type: 'income', date: '2024-01-13' },
    { id: '4', description: 'Software subscription', amount: 99, type: 'expense', date: '2024-01-12' },
    { id: '5', description: 'Product sales - Customer A', amount: 1200, type: 'income', date: '2024-01-11' },
  ];

  const upcomingInvoices = [
    { id: '1', customer: 'ABC Corp', amount: 8000, dueDate: '2024-01-20' },
    { id: '2', customer: 'XYZ Ltd', amount: 5500, dueDate: '2024-01-22' },
    { id: '3', customer: 'Customer B', amount: 3200, dueDate: '2024-01-25' },
  ];

  const upcomingBills = [
    { id: '1', vendor: 'Office Supply Co', amount: 450, dueDate: '2024-01-18' },
    { id: '2', vendor: 'Software Inc', amount: 199, dueDate: '2024-01-19' },
    { id: '3', vendor: 'Utilities Co', amount: 280, dueDate: '2024-01-21' },
  ];

  const StatCard: React.FC<{
    title: string;
    value: string;
    description: string;
    icon: React.ReactNode;
    trend?: 'up' | 'down';
    trendValue?: string;
  }> = ({ title, value, description, icon, trend, trendValue }) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          {trend && (
            <>
              {trend === 'up' ? (
                <ArrowUpRight className="h-3 w-3 text-green-500" />
              ) : (
                <ArrowDownRight className="h-3 w-3 text-red-500" />
              )}
              <span className={trend === 'up' ? 'text-green-500' : 'text-red-500'}>
                {trendValue}
              </span>
            </>
          )}
          {description}
        </p>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's an overview of your financial data.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Revenue"
          value={formatCurrency(stats.totalRevenue)}
          description="from last month"
          icon={<TrendingUp className="h-4 w-4 text-green-500" />}
          trend="up"
          trendValue="12.5%"
        />
        <StatCard
          title="Total Expenses"
          value={formatCurrency(stats.totalExpenses)}
          description="from last month"
          icon={<TrendingDown className="h-4 w-4 text-red-500" />}
          trend="up"
          trendValue="8.2%"
        />
        <StatCard
          title="Net Income"
          value={formatCurrency(stats.netIncome)}
          description="from last month"
          icon={<DollarSign className="h-4 w-4 text-blue-500" />}
          trend="up"
          trendValue="15.3%"
        />
        <StatCard
          title="Cash Balance"
          value={formatCurrency(stats.cashBalance)}
          description="available funds"
          icon={<DollarSign className="h-4 w-4 text-green-500" />}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Recent Transactions */}
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Latest financial activities</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentTransactions.map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
                      transaction.type === 'income' ? 'bg-green-100' : 'bg-red-100'
                    }`}>
                      {transaction.type === 'income' ? (
                        <ArrowUpRight className="h-4 w-4 text-green-600" />
                      ) : (
                        <ArrowDownRight className="h-4 w-4 text-red-600" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{transaction.description}</p>
                      <p className="text-xs text-muted-foreground">{transaction.date}</p>
                    </div>
                  </div>
                  <div className={`font-medium ${
                    transaction.type === 'income' ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {transaction.type === 'income' ? '+' : '-'}
                    {formatCurrency(transaction.amount)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Outstanding Invoices</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.outstandingInvoices)}</div>
              <p className="text-xs text-muted-foreground">3 invoices pending</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Unpaid Bills</CardTitle>
              <Receipt className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{formatCurrency(stats.unpaidBills)}</div>
              <p className="text-xs text-muted-foreground">5 bills pending</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Customers</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">24</div>
              <p className="text-xs text-muted-foreground">+2 this month</p>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Upcoming Invoices */}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Invoices</CardTitle>
            <CardDescription>Invoices due soon</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingInvoices.map((invoice) => (
                <div key={invoice.id} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{invoice.customer}</p>
                    <p className="text-xs text-muted-foreground">Due {invoice.dueDate}</p>
                  </div>
                  <div className="font-medium">{formatCurrency(invoice.amount)}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Bills */}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Bills</CardTitle>
            <CardDescription>Bills due soon</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {upcomingBills.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">{bill.vendor}</p>
                    <p className="text-xs text-muted-foreground">Due {bill.dueDate}</p>
                  </div>
                  <div className="font-medium">{formatCurrency(bill.amount)}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;