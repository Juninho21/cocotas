'use client';

import React, { useState, useEffect } from 'react';
import { Flame, Heart, MessageSquare, User, Crown } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './AuthProvider';
import { subscribeIncomingLikes } from '@/lib/data';

export default function BottomNav() {
    const pathname = usePathname();
    const { user } = useAuth();
    const [likesCount, setLikesCount] = useState(0);

    useEffect(() => {
        if (!user) return;

        // Contador em tempo real das curtidas recebidas (Firestore onSnapshot)
        const unsubscribe = subscribeIncomingLikes(
            user.uid,
            (likes) => setLikesCount(likes.length),
            (error) => console.error('Erro no contador de curtidas:', error)
        );

        return unsubscribe;
    }, [user]);

    // Sem usuário logado não há badge
    const badgeCount = user ? likesCount : 0;

    const navItems = [
        { icon: Flame, label: 'Deslizar', href: '/', id: 'swipes' },
        { icon: Heart, label: 'Curtidas', href: '/matches', id: 'matches', badge: badgeCount },
        { icon: MessageSquare, label: 'Chat', href: '/messages', id: 'messages' },
        { icon: Crown, label: 'Planos', href: '/planos', id: 'planos' },
        { icon: User, label: 'Perfil', href: '/profile', id: 'profile' },
    ];

    return (
        <nav className="bottom-navbar">
            <div className="bottom-navbar-container">
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.id}
                            href={item.href}
                            className={`nav-btn ${isActive ? 'active' : ''}`}
                        >
                            <div className="icon-wrapper">
                                <item.icon
                                    size={28}
                                    strokeWidth={isActive ? 2.5 : 2}
                                    fill={isActive ? "currentColor" : "none"}
                                />
                                {item.badge !== undefined && item.badge > 0 && (
                                    <span
                                        className="gold-badge"
                                        style={{
                                            position: 'absolute',
                                            top: '-4px',
                                            right: '-8px',
                                            backgroundColor: '#f2ca5a',
                                            color: '#000',
                                            fontSize: '10px',
                                            fontWeight: '900',
                                            minWidth: '18px',
                                            height: '18px',
                                            padding: '0 4px',
                                            borderRadius: '50%',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            border: '2px solid white',
                                            boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
                                            zIndex: 10
                                        }}
                                    >
                                        {item.badge}
                                    </span>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
