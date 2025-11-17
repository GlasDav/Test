import React from 'react';

const Companies: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Companies</h1>
        <p className="text-muted-foreground">Manage your company profiles and settings.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Companies Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to manage multiple companies, switch between them, and configure company-specific settings.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Company creation, user management, billing, and more.
        </p>
      </div>
    </div>
  );
};

export default Companies;