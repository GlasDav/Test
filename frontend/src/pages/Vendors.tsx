import React from 'react';

const Vendors: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Vendors</h1>
        <p className="text-muted-foreground">Manage your vendor relationships and information.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Vendor Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to manage vendor information, track vendor relationships, and manage vendor payments.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Vendor creation, contact management, payment tracking, and vendor performance metrics.
        </p>
      </div>
    </div>
  );
};

export default Vendors;