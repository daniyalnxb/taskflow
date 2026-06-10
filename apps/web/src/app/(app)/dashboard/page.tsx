'use client';

import { useAuthStore } from '@/stores/auth.store';
import { useAuth } from '@/hooks/useAuth';

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <nav className="border-b border-gray-800 bg-gray-900 px-6 py-4">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <h1 className="text-xl font-bold">
            Task<span className="text-violet-500">Flow</span>
          </h1>
          <div className="flex items-center gap-4">
            <div className="text-sm text-gray-400">
              {user?.name}
            </div>
            <button
              onClick={() => logout()}
              className="text-sm text-gray-400 hover:text-white transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="space-y-2">
          <h2 className="text-3xl font-bold">
            Welcome back, {user?.name?.split(' ')[0]} 👋
          </h2>
          <p className="text-gray-400">
            You are authenticated. Day 2 complete.
          </p>
        </div>

        <div className="mt-8 rounded-xl border border-gray-800 bg-gray-900 p-6 max-w-sm">
          <h3 className="text-sm font-medium text-gray-400 mb-3">Session Info</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">User ID</span>
              <span className="text-gray-300 font-mono text-xs">{user?.id?.slice(0, 8)}...</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Email</span>
              <span className="text-gray-300">{user?.email}</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
