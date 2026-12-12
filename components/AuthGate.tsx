'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';

/**
 * Substitui o antigo middleware do Supabase (proxy.ts).
 * O Firebase Auth guarda a sessão no navegador (IndexedDB), então a
 * proteção de rotas é feita no cliente. A segurança real dos dados fica
 * nas regras do Firestore (firestore.rules).
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();
    const pathname = usePathname();
    const router = useRouter();

    const isLoginRoute = pathname === '/login';

    useEffect(() => {
        if (loading) return;

        if (!user && !isLoginRoute) {
            router.replace('/login');
        } else if (user && isLoginRoute) {
            router.replace('/');
        }
    }, [user, loading, isLoginRoute, router]);

    if (loading || (!user && !isLoginRoute) || (user && isLoginRoute)) {
        return (
            <main
                style={{
                    backgroundColor: '#000',
                    minHeight: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '16px',
                }}
            >
                <div
                    style={{
                        width: '48px',
                        height: '48px',
                        border: '3px solid #1c1c1e',
                        borderTopColor: '#1786ff',
                        borderRadius: '50%',
                        animation: 'authgate-spin 0.8s linear infinite',
                    }}
                />
                <style>{`@keyframes authgate-spin { to { transform: rotate(360deg); } }`}</style>
            </main>
        );
    }

    return <>{children}</>;
}
