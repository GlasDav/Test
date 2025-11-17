import React from 'react';

const Customers: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Customers</h1>
        <p className="text-muted-foreground">Manage your customer relationships and information.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Customer Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to manage customer information, view customer history, and track customer relationships.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Customer creation, contact management, statement generation, and communication history.
        </p>
      </div>
    </div>
  );
};

export default Customers;