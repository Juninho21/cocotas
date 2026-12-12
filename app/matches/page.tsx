'use client';

import React, { useEffect, useState } from 'react';
import BottomNav from '@/components/BottomNav';
import {
    getProfile,
    getProfilesByIds,
    listIncomingLikes,
    listMatches,
    listSentLikes,
    listSwipedIds,
    profileImage,
    removeSwipe,
    undoMatch,
} from '@/lib/data';
import { Crown, Lock, RotateCcw, Star, MapPin, Search, Flame, Heart, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';

interface Profile {
    id: string;
    name: string;
    age: number;
    image: string;
    distance?: string;
    online?: boolean;
    info_type?: 'distance' | 'search' | 'online';
    isNew?: boolean;
}

const ABAS = [
    { id: 'matches' as const, label: 'Matches' },
    { id: 'received' as const, label: 'Recebidas' },
    { id: 'sent' as const, label: 'Enviadas' },
    { id: 'featured' as const, label: 'Top Picks' },
];

export default function MatchesPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [receivedLikes, setReceivedLikes] = useState<Profile[]>([]);
    const [sentLikes, setSentLikes] = useState<Profile[]>([]);
    const [matches, setMatches] = useState<{ matchId: string; profileId: string; name: string; age: number; image: string }[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'matches' | 'received' | 'sent' | 'featured'>('matches');
    // Recurso pago: ver quem te curtiu (plano Top/Super Top ou compra avulsa)
    const [canSeeLikes, setCanSeeLikes] = useState(false);

    const fetchLikes = async () => {
        if (!user) return;
        setLoading(true);
        try {
            // 0. Direitos do plano (ver quem me curtiu é pago e expira junto com o plano)
            const meuPerfil = await getProfile(user.uid);
            const planoValido = (meuPerfil?.plan_until ?? 0) > Date.now();
            setCanSeeLikes(Boolean(meuPerfil?.features?.includes('see_likes')) && planoValido);

            // 1. Quem curtiu o usuário (Received) — sem quem ele já deslizou
            const [incoming, mySwipedIds] = await Promise.all([
                listIncomingLikes(user.uid),
                listSwipedIds(user.uid),
            ]);

            const mySwiped = new Set(mySwipedIds);
            const incomingLikeIds = Array.from(new Set(incoming.map((l) => l.swiperId))).filter(
                (id) => !mySwiped.has(id)
            );

            if (incomingLikeIds.length > 0) {
                const profiles = await getProfilesByIds(incomingLikeIds);
                setReceivedLikes(profiles.map((p, idx) => ({
                    id: p.id,
                    name: (p.full_name || 'Usuário').split(' ')[0],
                    age: p.age,
                    image: profileImage(p, 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?q=80&w=400'),
                    info_type: idx % 3 === 0 ? 'online' : idx % 3 === 1 ? 'distance' : 'search'
                })));
            } else {
                // Fallback para mock se não houver curtidas reais
                setReceivedLikes([
                    { id: 'r1', name: 'Sofia', age: 24, image: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?q=80&w=1000', info_type: 'online' },
                    { id: 'r2', name: 'Valentina', age: 22, image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?q=80&w=1000', info_type: 'distance' },
                    { id: 'r3', name: 'Mariana', age: 26, image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=1000', info_type: 'search' },
                    { id: 'r4', name: 'Juliana', age: 23, image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1000', info_type: 'online' }
                ]);
            }

            // 2. Quem o usuário curtiu (Sent)
            const sent = await listSentLikes(user.uid);
            const sentLikeIds = Array.from(new Set(sent.map((s) => s.swipedId)));

            if (sentLikeIds.length > 0) {
                const profiles = await getProfilesByIds(sentLikeIds);
                setSentLikes(profiles.map((p, idx) => ({
                    id: p.id,
                    name: (p.full_name || 'Usuário').split(' ')[0],
                    age: p.age,
                    image: profileImage(p, 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?q=80&w=400'),
                    info_type: idx % 2 === 0 ? 'online' : 'distance'
                })));
            } else {
                setSentLikes([
                    { id: 's1', name: 'Kétlin', age: 26, image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1000', info_type: 'online' },
                    { id: 's2', name: 'Lana', age: 25, image: 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?q=80&w=400', info_type: 'distance' }
                ]);
            }

            // 3. Matches de verdade (dá para desfazer)
            const meusMatches = await listMatches(user.uid);
            const outrosIds = meusMatches
                .map((m) => m.users.find((u) => u !== user.uid))
                .filter((id): id is string => Boolean(id));

            if (outrosIds.length > 0) {
                const perfis = await getProfilesByIds(outrosIds);
                const porId = new Map(perfis.map((p) => [p.id, p]));
                setMatches(
                    meusMatches
                        .map((m) => {
                            const outroId = m.users.find((u) => u !== user.uid);
                            const perfil = outroId ? porId.get(outroId) : undefined;
                            if (!outroId || !perfil) return null;
                            return {
                                matchId: m.id,
                                profileId: outroId,
                                name: (perfil.full_name || 'Usuário').split(' ')[0],
                                age: perfil.age,
                                image: profileImage(perfil, 'https://images.unsplash.com/photo-1511367461989-f85a21fda167?q=80&w=400'),
                            };
                        })
                        .filter((m): m is { matchId: string; profileId: string; name: string; age: number; image: string } => m !== null)
                );
            } else {
                setMatches([]);
            }
        } catch (err) { console.error(err); } finally { setLoading(false); }
    };

    /** Desfaz o match: some a conversa e a pessoa volta a poder aparecer no deck. */
    const handleUndoMatch = async (matchId: string, otherId: string, nome: string) => {
        if (!user) return;
        if (!window.confirm(`Desfazer o match com ${nome}? A conversa sai da lista e essa pessoa pode voltar ao seu deck.`)) {
            return;
        }

        setMatches((prev) => prev.filter((m) => m.matchId !== matchId));
        try {
            await undoMatch(matchId, user.uid, otherId);
        } catch (err) {
            console.error('Erro ao desfazer o match:', err);
            alert('Não foi possível desfazer o match.');
            await fetchLikes();
        }
    };

    const simulateIncomingLike = () => {
        if (!user) {
            alert("Você precisa estar logado para simular!");
            return;
        }

        // Simulação só na interface — não grava curtidas falsas no Firestore
        const newLike: Profile = {
            id: 'sim-' + Date.now(),
            name: 'Luana (Simulada)',
            age: 21,
            image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=1000',
            info_type: 'online',
            isNew: true
        };
        setActiveTab('received');
        setReceivedLikes(prev => [newLike, ...prev]);

        // Remover flag 'isNew' após 4 segundos para parar a animação de borda
        setTimeout(() => {
            setReceivedLikes(prev => prev.map(l => l.id === newLike.id ? { ...l, isNew: false } : l));
        }, 4000);
    };

    const handleDelete = async (profileId: string, direction: 'received' | 'sent') => {
        // Remove da tela imediatamente
        setReceivedLikes(prev => prev.filter(p => p.id !== profileId));
        setSentLikes(prev => prev.filter(p => p.id !== profileId));

        if (!user) return;

        try {
            if (direction === 'sent') {
                // Curtida que eu enviei
                await removeSwipe(user.uid, profileId);
            } else {
                // Curtida que eu recebi (quem curtiu foi o outro)
                await removeSwipe(profileId, user.uid);
            }
        } catch (err) {
            // Perfis de demonstração não têm curtida no banco: nada a apagar
            console.warn('Nada removido no Firestore:', err);
        }
    };

    useEffect(() => {
        if (user) fetchLikes();
    }, [user]);

    const isDarkMode = false;
    const locked = activeTab === 'received' && !canSeeLikes;

    return (
        <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', transition: 'background 0.3s ease', backgroundColor: '#fff', paddingTop: '64px' }}>
            <div style={{ width: '100%', maxWidth: '390px', display: 'flex', flexDirection: 'column', minHeight: '100vh', position: 'relative' }}>

                {/* Simulation Button */}
                <button
                    onClick={simulateIncomingLike}
                    style={{ position: 'fixed', top: '75px', right: '10px', zIndex: 1001, background: 'rgba(23, 134, 255, 0.1)', color: '#1786ff', border: '1px solid rgba(23, 134, 255, 0.2)', padding: '5px 10px', borderRadius: '5px', fontSize: '10px', fontWeight: 'bold', cursor: 'pointer' }}
                >
                    Simular Like Recebido
                </button>

                {/* Header Section */}
                <div style={{ paddingTop: '32px', paddingLeft: '20px', paddingRight: '20px', position: 'sticky', top: 0, zIndex: 50, backgroundColor: '#fff' }}>
                    <h1 style={{ fontSize: '32px', fontWeight: '900', marginBottom: '20px', letterSpacing: '-0.05em', color: '#111' }}>
                        {activeTab === 'matches'
                            ? `${matches.length} ${matches.length === 1 ? 'Match' : 'Matches'}`
                            : activeTab === 'received'
                                ? `${receivedLikes.length} Curtidas`
                                : activeTab === 'sent' ? 'Enviadas' : 'Destaques'}
                    </h1>

                    <div style={{ display: 'flex', borderBottom: '1px solid #f2f2f7', position: 'relative', alignItems: 'center', marginBottom: '8px' }}>
                        {ABAS.map((aba) => (
                            <button
                                key={aba.id}
                                onClick={() => setActiveTab(aba.id)}
                                style={{ flex: 1, paddingBottom: '16px', fontSize: '13px', fontWeight: '700', border: 'none', background: 'none', cursor: 'pointer', color: activeTab === aba.id ? '#111' : '#8e8e93', transition: 'color 0.2s' }}
                            >
                                {aba.label}
                            </button>
                        ))}
                        <motion.div
                            style={{ position: 'absolute', bottom: '-1px', height: '3px', backgroundColor: '#1786ff', borderRadius: '3px 3px 0 0' }}
                            animate={{ left: `${ABAS.findIndex((a) => a.id === activeTab) * 25}%`, width: '25%' }}
                            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                        />
                    </div>
                </div>

                {/* Grid Content */}
                <div style={{ flex: 1, paddingLeft: '12px', paddingRight: '12px', paddingTop: '20px', paddingBottom: '180px', overflowY: 'auto' }}>
                    {loading ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 0', gap: '16px' }}>
                            <div className="animate-spin" style={{ color: '#1786ff' }}><Flame size={32} /></div>
                            <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#8e8e93', letterSpacing: '0.1em' }}>CARREGANDO PERFIS...</span>
                        </div>
                    ) : activeTab === 'matches' ? (
                        matches.length === 0 ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '70px 24px', textAlign: 'center' }}>
                                <Heart size={34} color="#c7c7cc" />
                                <h3 style={{ fontSize: 16, fontWeight: 800, color: '#111', margin: 0 }}>Nenhum match ainda</h3>
                                <p style={{ fontSize: 13, color: '#8e8e93', margin: 0, lineHeight: 1.5 }}>
                                    Quando alguém curtir você de volta, o match aparece aqui — e dá para desfazer.
                                </p>
                                <button
                                    onClick={() => router.push('/')}
                                    style={{ marginTop: 6, padding: '11px 20px', borderRadius: 100, border: 'none', background: 'linear-gradient(45deg,#1786ff,#00c2ff)', color: '#fff', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
                                >
                                    Ir para o deck
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                                {matches.map((m) => (
                                    <div
                                        key={m.matchId}
                                        style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#f7f7fa', border: '1px solid #ececf1', borderRadius: 16, padding: 10 }}
                                    >
                                        <div style={{ width: 62, height: 62, borderRadius: 14, overflow: 'hidden', flexShrink: 0, background: '#e5e5ea' }}>
                                            <img src={m.image} alt={m.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        </div>

                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div style={{ fontSize: 16, fontWeight: 800, color: '#111', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {m.name}, {m.age}
                                            </div>
                                            <div style={{ fontSize: 12, color: '#8e8e93' }}>Vocês se curtiram</div>
                                        </div>

                                        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                                            <button
                                                onClick={() => router.push(`/messages?userId=${m.profileId}&userName=${encodeURIComponent(m.name)}`)}
                                                style={{ padding: '9px 12px', borderRadius: 100, border: 'none', background: 'linear-gradient(45deg,#1786ff,#00c2ff)', color: '#fff', fontWeight: 800, fontSize: 12, cursor: 'pointer' }}
                                            >
                                                Mensagem
                                            </button>
                                            <button
                                                onClick={() => handleUndoMatch(m.matchId, m.profileId, m.name)}
                                                title="Desfazer match"
                                                aria-label={`Desfazer match com ${m.name}`}
                                                style={{ width: 36, height: 36, borderRadius: '50%', border: '1px solid #e5e5ea', background: '#fff', color: '#ff4458', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                            >
                                                <RotateCcw size={16} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    ) : (
                        <div style={{ position: 'relative' }}>
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(2, 1fr)',
                                    gap: '10px',
                                    filter: locked ? 'blur(10px)' : 'none',
                                    pointerEvents: locked ? 'none' : 'auto',
                                    transition: 'filter 0.3s',
                                }}
                            >
                            <AnimatePresence>
                                {(activeTab === 'received' ? receivedLikes : sentLikes).map((profile) => (
                                    <motion.div
                                        key={profile.id}
                                        initial={profile.isNew ? { scale: 0, opacity: 0 } : false}
                                        animate={{ scale: 1, opacity: 1 }}
                                        layout
                                        className="grid-card-premium"
                                        style={{
                                            position: 'relative',
                                            aspectRatio: '165/225',
                                            borderRadius: '16px',
                                            overflow: 'hidden',
                                            backgroundColor: isDarkMode ? '#1c1c1e' : '#f2f2f7',
                                            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                                            border: profile.isNew ? '3px solid #1786ff' : 'none'
                                        }}
                                    >
                                        <div
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                backgroundImage: `url(${profile.image})`,
                                                backgroundSize: 'cover',
                                                backgroundPosition: 'center',
                                                transition: 'transform 0.5s ease'
                                            }}
                                        />

                                        {profile.isNew && (
                                            <div style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: '#1786ff', color: '#fff', fontSize: '10px', fontWeight: '900', padding: '4px 8px', borderRadius: '4px', zIndex: 10 }}>NOVO!</div>
                                        )}

                                        {/* Glass Overlay for Text */}
                                        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '40%', background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.4) 40%, transparent 100%)' }} />

                                        <div style={{ position: 'absolute', bottom: '12px', left: '12px', right: '12px', pointerEvents: 'none' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '2px' }}>
                                                <p style={{ fontWeight: '800', fontSize: '16px', color: '#fff', margin: 0, textShadow: '0 1px 4px rgba(0,0,0,0.3)' }}>
                                                    {profile.name}, {profile.age}
                                                </p>
                                            </div>

                                            {profile.info_type === 'online' && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                                                    <div className="pulse-green" style={{ width: '6px', height: '6px', backgroundColor: '#21d07c', borderRadius: '50%', boxShadow: '0 0 8px #21d07c' }} />
                                                    <span style={{ fontSize: '10px', fontWeight: '700', color: 'rgba(255,255,255,0.9)', textTransform: 'uppercase', letterSpacing: '0.02em' }}>Online recentemente</span>
                                                </div>
                                            )}
                                            {profile.info_type === 'distance' && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <MapPin size={10} color="#fff" fill="white" />
                                                    <span style={{ fontSize: '10px', fontWeight: '700', color: 'rgba(255,255,255,0.9)', textTransform: 'uppercase' }}>Mora em São Paulo</span>
                                                </div>
                                            )}
                                            {profile.info_type === 'search' && (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                    <Search size={10} color="#fff" strokeWidth={3} />
                                                    <span style={{ fontSize: '10px', fontWeight: '700', color: 'rgba(255,255,255,0.9)', textTransform: 'uppercase' }}>Procurando algo sério</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Botão Deletar */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleDelete(profile.id, activeTab === 'sent' ? 'sent' : 'received');
                                            }}
                                            style={{
                                                position: 'absolute',
                                                top: '10px',
                                                right: '10px',
                                                width: '32px',
                                                height: '32px',
                                                borderRadius: '50%',
                                                backgroundColor: 'rgba(0,0,0,0.5)',
                                                border: 'none',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: '#fff',
                                                cursor: 'pointer',
                                                zIndex: 10,
                                                backdropFilter: 'blur(4px)'
                                            }}
                                        >
                                            <X size={18} />
                                        </button>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                            </div>

                            {locked && (
                                <div
                                    style={{
                                        position: 'absolute',
                                        inset: 0,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '10px',
                                        padding: '0 22px',
                                        textAlign: 'center',
                                        background: 'linear-gradient(to bottom, rgba(255,255,255,0.35), rgba(255,255,255,0.9))',
                                    }}
                                >
                                    <div
                                        style={{
                                            width: '54px',
                                            height: '54px',
                                            borderRadius: '50%',
                                            background: 'linear-gradient(45deg,#1786ff,#00c2ff)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            boxShadow: '0 8px 24px rgba(23,134,255,0.35)',
                                        }}
                                    >
                                        <Lock size={24} color="#fff" />
                                    </div>
                                    <h3 style={{ fontSize: '17px', fontWeight: 900, color: '#111', margin: '6px 0 0' }}>
                                        Quem te curtiu está bloqueado
                                    </h3>
                                    <p style={{ fontSize: '13px', color: '#555', margin: 0, lineHeight: 1.5 }}>
                                        No plano Top ou Super Top você vê a foto e o nome de todo mundo
                                        que te curtiu. É o item mais vendido do app.
                                    </p>
                                    <button
                                        onClick={() => router.push('/planos')}
                                        style={{
                                            marginTop: '8px',
                                            padding: '12px 22px',
                                            borderRadius: '100px',
                                            border: 'none',
                                            background: 'linear-gradient(45deg,#1786ff,#00c2ff)',
                                            color: '#fff',
                                            fontWeight: 900,
                                            fontSize: '14px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                        }}
                                    >
                                        <Crown size={16} /> Liberar curtidas
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <BottomNav />
            </div>

            <style jsx global>{`
                @keyframes pulse-green {
                    0% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.5); opacity: 0.5; }
                    100% { transform: scale(1); opacity: 1; }
                }
                .pulse-green {
                    animation: pulse-green 2s infinite;
                }
                .grid-card-premium:active {
                    transform: scale(0.98);
                }
            `}</style>
        </main>
    );
}
