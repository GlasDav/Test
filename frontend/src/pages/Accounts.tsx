import React from 'react';

const Accounts: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Chart of Accounts</h1>
        <p className="text-muted-foreground">Manage your company's chart of accounts.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Chart of Accounts</h2>
        <p className="text-muted-foreground mb-4">
          This page will display and manage your chart of accounts, including assets, liabilities, equity, revenue, and expense accounts.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Account creation, hierarchy management, balance tracking, and reporting.
        </p>
      </div>
    </div>
  );
};

export default Accounts;