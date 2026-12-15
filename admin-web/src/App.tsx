import React from 'react';
import { BrandMark } from './components/BrandMark';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginScreen } from './screens/LoginScreen';
import { DashboardScreen } from './screens/DashboardScreen';

const RootApp: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
        <BrandMark className="w-12 h-12 motion-safe:animate-pulse" />
        <p className="text-xs font-bold text-textMuted mt-3 tracking-wider uppercase">
          Loading Sahyān administration…
        </p>
      </div>
    );
  }

  return isAuthenticated ? <DashboardScreen /> : <LoginScreen />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <RootApp />
    </AuthProvider>
  );
};
export default App;
