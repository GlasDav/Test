import React from 'react';

const Invoices: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Invoices</h1>
        <p className="text-muted-foreground">Create and manage customer invoices.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Invoice Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to create, send, and track customer invoices, including payments and outstanding balances.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Invoice creation, payment tracking, automated reminders, and invoice templates.
        </p>
      </div>
    </div>
  );
};

export default Invoices;