import React from 'react';

const Transactions: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Transactions</h1>
        <p className="text-muted-foreground">View and manage all financial transactions.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Transaction Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will display all financial transactions with filtering, search, and detailed views.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Transaction search, filtering by date/account/category, bulk editing, and export capabilities.
        </p>
      </div>
    </div>
  );
};

export default Transactions;