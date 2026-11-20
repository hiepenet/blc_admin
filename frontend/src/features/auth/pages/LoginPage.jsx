import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { LoginForm } from '../components/LoginForm.jsx';
import { useAuth } from '../hooks/useAuth.js';

export function LoginPage() {
  const { login, isAuthenticated, isLoading: authLoading } = useAuth();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  // If already authenticated, redirect to dashboard
  if (!authLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleLogin = async (credentials) => {
    setError('');
    setIsSubmitting(true);
    try {
      await login(credentials);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Email hoặc mật khẩu không chính xác');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        {/* Branding */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200 mb-4">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            BLC Admin Portal
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Hệ thống quản lý BLC Admin
          </p>
        </div>

        {/* Card */}
        <div className="bg-white p-8 border border-slate-200 rounded-2xl shadow-sm">
          <LoginForm
            onSubmit={handleLogin}
            error={error}
            isLoading={isSubmitting}
          />
        </div>

        {/* Footer info */}
        <div className="text-center mt-6">
          <p className="text-xs text-slate-400">
            Hệ thống quản lý nội bộ BLC • Phiên bản 1.0.0
          </p>
        </div>
      </div>
    </div>
  );
}
