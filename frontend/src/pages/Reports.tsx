import React from 'react';

const Reports: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Financial Reports</h1>
        <p className="text-muted-foreground">Generate and view financial reports.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Financial Reporting</h2>
        <p className="text-muted-foreground mb-4">
          This page will provide comprehensive financial reports including balance sheet, profit & loss, cash flow, and more.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Balance Sheet, Profit & Loss, Cash Flow Statement, Trial Balance, General Ledger, and custom reports.
        </p>
      </div>
    </div>
  );
};

export default Reports;