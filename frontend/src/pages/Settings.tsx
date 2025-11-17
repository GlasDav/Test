import React from 'react';

const Settings: React.FC = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application settings.</p>
      </div>
      
      <div className="bg-card rounded-lg border p-8 text-center">
        <h2 className="text-xl font-semibold mb-2">Settings</h2>
        <p className="text-muted-foreground mb-4">
          This page will allow you to manage your profile, company settings, preferences, and application configuration.
        </p>
        <p className="text-sm text-muted-foreground">
          Features coming soon: Profile management, company settings, user preferences, security settings, and data management.
        </p>
      </div>
    </div>
  );
};

export default Settings;