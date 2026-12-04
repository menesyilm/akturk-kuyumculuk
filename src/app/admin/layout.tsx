'use client';

import useAuth from '@/hooks/useAuth';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth(true);
  if (loading) {
    return <p className="p-6 text-center" role="status">Yönetim oturumu kontrol ediliyor…</p>;
  }
  return user ? <>{children}</> : null;
}
