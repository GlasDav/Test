import React from 'react';

const JournalEntries: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Journal Entries</h1>
        <p className="text-muted-foreground">Create and manage manual journal entries.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Journal Entry Management</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to create manual journal entries for adjustments and corrections.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Journal entry creation, double-entry validation, entry templates, and audit trail.
        </p>
      </div>
    </div>
  );
};

export default JournalEntries;