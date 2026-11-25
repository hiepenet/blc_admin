import React, { Suspense, lazy } from 'react';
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

const DashboardPage = lazy(() => import('../pages/DashboardPage.jsx'));
const TasksPage = lazy(() => import('../features/tasks/pages/TasksPage.jsx'));
const IssuesPage = lazy(() => import('../features/issues/pages/IssuesPage.jsx'));
const OffRequestsPage = lazy(() => import('../features/offRequests/pages/OffRequestsPage.jsx'));
const UsersPage = lazy(() => import('../features/users/pages/UsersPage.jsx'));
const ProductivityPage = lazy(() => import('../features/productivity/pages/ProductivityPage.jsx'));
const SettingsPage = lazy(() => import('../features/settings/pages/SettingsPage.jsx'));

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
        <Suspense
          fallback={
            <div className="min-h-[60vh] flex items-center justify-center text-sm font-medium text-slate-500">
              Đang tải trang...
            </div>
          }
        >
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<MainLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/dashboard" element={<Navigate to="/" replace />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route path="/issues" element={<IssuesPage />} />
                <Route path="/off-requests" element={<OffRequestsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/customers" element={<Navigate to="/" replace />} />
                <Route element={<RoleProtectedRoute allowedRoles={['BoD']} />}>
                  <Route path="/users" element={<UsersPage />} />
                </Route>
                <Route
                  element={
                    // Chỉ BoD có id=BLC-001 mới được vào trang Năng suất (cần đủ cả role VÀ userId)
                    <RoleProtectedRoute
                      allowedRoles={['BoD']}
                      allowedUserIds={['BLC-001']}
                      requireAllConditions
                    />
                  }
                >
                  <Route path="/productivity" element={<ProductivityPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
