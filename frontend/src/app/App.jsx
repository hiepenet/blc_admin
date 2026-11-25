import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import {
  configureToastDurations,
  TOAST_SUCCESS_DURATION_MS,
} from '../utils/toastConfig.js';
import { AuthProvider } from './AuthContext.jsx';
import { LoginPage } from '../features/auth/pages/LoginPage.jsx';
import { ProtectedRoute } from '../components/shared/ProtectedRoute.jsx';
import { RoleProtectedRoute } from '../components/shared/RoleProtectedRoute.jsx';
import { MainLayout } from '../layouts/MainLayout.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import TasksPage from '../features/tasks/pages/TasksPage.jsx';
import IssuesPage from '../features/issues/pages/IssuesPage.jsx';
import OffRequestsPage from '../features/offRequests/pages/OffRequestsPage.jsx';
import UsersPage from '../features/users/pages/UsersPage.jsx';
import ProductivityPage from '../features/productivity/pages/ProductivityPage.jsx';
import CustomersPage from '../features/customers/pages/CustomersPage.jsx';

configureToastDurations();

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster
          position="top-right"
          closeButton
          duration={TOAST_SUCCESS_DURATION_MS}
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
              closeButton:
                '!bg-white !text-slate-900 !border-2 !border-slate-300 shadow-md hover:!bg-red-600 hover:!text-white hover:!border-red-700',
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
              <Route path="/off-requests" element={<OffRequestsPage />} />
              <Route
                element={
                  <RoleProtectedRoute
                    allowedRoles={['BoD', 'Sale', 'Finance']}
                    allowedDepts={['Sale', 'Finance']}
                  />
                }
              >
                <Route path="/customers" element={<CustomersPage />} />
              </Route>
              <Route element={<RoleProtectedRoute allowedRoles={['BoD']} />}>
                <Route path="/users" element={<UsersPage />} />
              </Route>
              <Route
                element={
                  <RoleProtectedRoute allowedRoles={['BoD']} allowedUserIds={['BLC-001']} />
                }
              >
                <Route path="/productivity" element={<ProductivityPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
