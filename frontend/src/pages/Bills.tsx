import React from 'react';

const Bills: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Bills</h1>
        <p className="text-muted-foreground">Manage your bills and expenses.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Bill Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to manage vendor bills, track expenses, and schedule payments.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Bill creation, payment scheduling, expense categorization, and vendor bill history.
        </p>
      </div>
    </div>
  );
};

export default Bills;