import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './AuthContext.jsx';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { ProtectedRoute } from '../components/shared/ProtectedRoute.jsx';
import { RoleProtectedRoute } from '../components/shared/RoleProtectedRoute.jsx';
import { MainLayout } from '../layouts/MainLayout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import UsersPage from '../features/users/pages/UsersPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/dashboard" element={<Navigate to="/" replace />} />
              <Route element={<RoleProtectedRoute allowedRoles={['BoD']} />}>
                <Route path="/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
