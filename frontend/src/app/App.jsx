import React from 'react';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  TrendingUp,
  Settings,
  ShieldCheck,
  Bell,
  Search,
  CheckCircle2,
} from 'lucide-react';

export default function App() {
  const stats = [
    { label: 'Total Revenue', value: '$124,592', change: '+12.5%', positive: true },
    { label: 'Active Users', value: '14,240', change: '+8.2%', positive: true },
    { label: 'Total Orders', value: '3,891', change: '+5.4%', positive: true },
    { label: 'System Health', value: '99.98%', change: 'Optimal', positive: true },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-100 flex flex-col p-4 shadow-lg shrink-0">
        <div className="flex items-center gap-3 px-3 py-4 border-b border-slate-800">
          <ShieldCheck className="w-8 h-8 text-indigo-400" />
          <div>
            <h2 className="font-bold text-lg leading-tight tracking-wide">BLC Admin</h2>
            <span className="text-xs text-slate-400 font-mono">Enterprise v1.0</span>
          </div>
        </div>

        <nav className="mt-6 flex flex-col gap-1 flex-1">
          <a
            href="#dashboard"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-indigo-600 text-white font-medium text-sm transition-colors"
          >
            <LayoutDashboard className="w-5 h-5" />
            Dashboard
          </a>
          <a
            href="#users"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white font-medium text-sm transition-colors"
          >
            <Users className="w-5 h-5" />
            Users
          </a>
          <a
            href="#orders"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white font-medium text-sm transition-colors"
          >
            <ShoppingBag className="w-5 h-5" />
            Orders
          </a>
          <a
            href="#analytics"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white font-medium text-sm transition-colors"
          >
            <TrendingUp className="w-5 h-5" />
            Analytics
          </a>
          <a
            href="#settings"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white font-medium text-sm transition-colors"
          >
            <Settings className="w-5 h-5" />
            Settings
          </a>
        </nav>

        <div className="p-3 bg-slate-800/80 rounded-xl mt-4 border border-slate-700/50 text-xs text-slate-400">
          <p className="font-semibold text-slate-200">API Proxy Target</p>
          <p className="font-mono text-emerald-400 mt-0.5">http://localhost:5000</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3 w-72">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search resources, users..."
                className="w-full pl-9 pr-4 py-1.5 text-sm rounded-lg border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg relative"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              <span className="w-2 h-2 bg-indigo-600 rounded-full absolute top-1.5 right-1.5 ring-2 ring-white"></span>
            </button>
            <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-bold flex items-center justify-center text-sm shadow-sm">
                A
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-sm font-semibold text-slate-800 leading-none">System Admin</p>
                <p className="text-xs text-slate-500 mt-1">admin@blc.com</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-6 md:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* Header Title */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
                BLC Admin Dashboard
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Overview and system operational metrics for the BLC enterprise platform.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Operational
              </span>
            </div>
          </div>

          {/* Metrics Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:shadow-sm transition-shadow"
              >
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {stat.label}
                </p>
                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-slate-900 tracking-tight">
                    {stat.value}
                  </span>
                  <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                    {stat.change}
                  </span>
                </div>
              </div>
            ))}
          </section>

          {/* Status Details */}
          <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-800">Platform Environment</h2>
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 uppercase font-semibold">Frontend Engine</span>
                <p className="font-medium text-slate-800 mt-1">React 18 + Vite + Tailwind</p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 uppercase font-semibold">Backend Proxy</span>
                <p className="font-medium text-slate-800 mt-1">http://localhost:5000/api</p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-xs text-slate-500 uppercase font-semibold">Testing Suite</span>
                <p className="font-medium text-slate-800 mt-1">Vitest + React Testing Library</p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
