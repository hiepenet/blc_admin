import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AuthProvider } from './AuthContext.jsx';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { ProtectedRoute } from '../components/shared/ProtectedRoute.jsx';
import { RoleProtectedRoute } from '../components/shared/RoleProtectedRoute.jsx';
import { MainLayout } from '../layouts/MainLayout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import TasksPage from '../features/tasks/pages/TasksPage.jsx';
import IssuesPage from '../features/issues/pages/IssuesPage.jsx';
import UsersPage from '../features/users/pages/UsersPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          closeButton
          duration={3500}
          toastOptions={{
            classNames: {
              toast: 'shadow-lg border font-medium',
              success: '!bg-green-600 !text-white !border-green-700',
              error: '!bg-red-600 !text-white !border-red-700',
              warning: '!bg-amber-600 !text-white !border-amber-700',
              info: '!bg-blue-600 !text-white !border-blue-700',
              title: '!text-white font-semibold',
              description: '!text-white/90',
              icon: '!text-white',
              closeButton: '!bg-white/20 !text-white !border-white/30 hover:!bg-white/30',
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/dashboard" element={<Navigate to="/" replace />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/issues" element={<IssuesPage />} />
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
