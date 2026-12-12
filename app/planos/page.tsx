'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import { ChevronLeft, Zap, Award, Unlock, Crown, Check, Flame } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getProfile } from '@/lib/data';
import { activeLevel, formatBRL, getPlan, levelName, PLANS, type Plan } from '@/lib/billing/plans';
import PixCheckout from '@/components/PixCheckout';
import BottomNav from '@/components/BottomNav';
import type { ProfileWithId } from '@/lib/types';

const grupos: { titulo: string; descricao: string; icone: React.ElementType; kinds: Plan['kind'][] }[] = [
    {
        titulo: 'Assinatura',
        descricao: 'Aparece acima de quem não tem plano e libera os recursos de cada nível.',
        icone: Award,
        kinds: ['plan'],
    },
    {
        titulo: 'Subir Agora',
        descricao: 'Vai para o topo do deck da sua cidade por algumas horas.',
        icone: Zap,
        kinds: ['boost'],
    },
    {
        titulo: 'Desbloquear',
        descricao: 'Recursos soltos, sem assinatura.',
        icone: Unlock,
        kinds: ['feature'],
    },
];

export default function PlanosPage() {
    const router = useRouter();
    const { user } = useAuth();
    const [perfil, setPerfil] = useState<ProfileWithId | null>(null);
    const [skuAberto, setSkuAberto] = useState<Plan | null>(null);
    const [sucesso, setSucesso] = useState('');
    // Relógio local para o status (impulsionamento expira em horas)
    const [agora, setAgora] = useState(() => Date.now());

    useEffect(() => {
        const timer = setInterval(() => setAgora(Date.now()), 30_000);
        return () => clearInterval(timer);
    }, []);

    // Depois do pagamento a página volta para cá com ?pago=<sku>: mostra o aviso
    // e limpa a URL para o banner não reaparecer em recarregamentos.
    useEffect(() => {
        const pago = new URLSearchParams(window.location.search).get('pago');
        if (!pago) return;
        window.history.replaceState(null, '', '/planos');
        setSucesso(`${getPlan(pago)?.name ?? 'Plano'} ativado! Bom proveito.`);
        const timer = setTimeout(() => setSucesso(''), 8000);
        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!user) return;
        let vivo = true;
        getProfile(user.uid).then((perfilAtual) => {
            if (vivo) setPerfil(perfilAtual);
        });
        return () => {
            vivo = false;
        };
    }, [user]);

    const nivel = perfil ? activeLevel(perfil, agora) : 0;
    const boostAtivo = (perfil?.boost_until ?? 0) > agora;
    const nomePlano = nivel > 0 ? perfil?.plan_name || levelName(nivel) : 'Sem plano';

    return (
        <main
            style={{
                backgroundColor: '#000',
                minHeight: '100vh',
                color: '#fff',
                paddingBottom: '120px',
                paddingTop: '72px',
                display: 'block',
                overflow: 'visible',
            }}
        >
            <div style={{ maxWidth: '430px', margin: '0 auto', padding: '0 16px' }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '24px' }}>
                    <button
                        onClick={() => router.push('/')}
                        style={{ background: 'none', border: 'none', color: '#1786ff', cursor: 'pointer', padding: '4px' }}
                    >
                        <ChevronLeft size={26} />
                    </button>
                    <h1 style={{ fontSize: '24px', fontWeight: 900, margin: 0, letterSpacing: '-0.03em' }}>Planos</h1>
                </div>
                <p style={{ color: '#8e8e93', fontSize: '13px', margin: '6px 0 20px' }}>
                    Assinantes aparecem antes no deck da cidade. O Subir Agora coloca você no topo por algumas horas.
                </p>

                {/* Status */}
                <div
                    style={{
                        background: 'linear-gradient(135deg, rgba(23,134,255,0.16), rgba(0,194,255,0.06))',
                        border: '1px solid rgba(23,134,255,0.3)',
                        borderRadius: '18px',
                        padding: '16px',
                        marginBottom: '24px',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                        <Crown size={18} color="#d4af37" />
                        <span style={{ fontSize: '13px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            Seu plano
                        </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                        <span style={{ fontSize: '22px', fontWeight: 900, lineHeight: 1.1 }}>{nomePlano}</span>
                        {nivel > 0 && (
                            <span style={{ fontSize: '12px', color: '#8e8e93' }}>
                                até {new Date(perfil!.plan_until!).toLocaleDateString('pt-BR')}
                            </span>
                        )}
                    </div>

                    {boostAtivo ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '10px' }}>
                            <Flame size={13} color="#ff5c00" />
                            <span style={{ fontSize: '12px', color: '#ff9d6b', fontWeight: 700 }}>
                                {perfil?.boost_name || 'Impulsionado'} até{' '}
                                {new Date(perfil!.boost_until!).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                    ) : (
                        <p style={{ fontSize: '12px', color: '#8e8e93', margin: '8px 0 0' }}>
                            {nivel > 0
                                ? 'Assinatura ativa.'
                                : 'Assine ou use o Subir Agora para aparecer primeiro.'}
                        </p>
                    )}
                </div>

                {sucesso && (
                    <div
                        style={{
                            background: 'rgba(33,208,124,0.12)',
                            border: '1px solid rgba(33,208,124,0.3)',
                            color: '#21d07c',
                            padding: '12px 14px',
                            borderRadius: '14px',
                            fontSize: '13px',
                            fontWeight: 700,
                            marginBottom: '18px',
                        }}
                    >
                        {sucesso}
                    </div>
                )}

                {grupos.map((grupo) => {
                    const itens = PLANS.filter((p) => grupo.kinds.includes(p.kind));
                    if (!itens.length) return null;
                    const Icone = grupo.icone;
                    return (
                        <section key={grupo.titulo} style={{ marginBottom: '28px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                <Icone size={16} color="#1786ff" />
                                <h2 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>{grupo.titulo}</h2>
                            </div>
                            <p style={{ color: '#666', fontSize: '12px', margin: '0 0 12px' }}>{grupo.descricao}</p>

                            <div style={{ display: 'grid', gap: '10px' }}>
                                {itens.map((plan) => (
                                    <button
                                        key={plan.sku}
                                        onClick={() => setSkuAberto(plan)}
                                        style={{
                                            textAlign: 'left',
                                            background: plan.highlight ? 'rgba(212,175,55,0.08)' : '#121214',
                                            border: plan.highlight ? '1px solid rgba(212,175,55,0.45)' : '1px solid rgba(255,255,255,0.08)',
                                            borderRadius: '16px',
                                            padding: '14px 16px',
                                            color: '#fff',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: '12px',
                                        }}
                                    >
                                        <div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ fontSize: '15px', fontWeight: 800 }}>{plan.name}</span>
                                                {plan.badge && (
                                                    <span
                                                        style={{
                                                            fontSize: '9px',
                                                            fontWeight: 900,
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.06em',
                                                            background: plan.highlight ? '#d4af37' : 'rgba(23,134,255,0.2)',
                                                            color: plan.highlight ? '#000' : '#6fb4ff',
                                                            padding: '2px 6px',
                                                            borderRadius: '6px',
                                                        }}
                                                    >
                                                        {plan.badge}
                                                    </span>
                                                )}
                                            </div>
                                            {plan.bullets.slice(0, 2).map((b) => (
                                                <div key={b} style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '5px' }}>
                                                    <Check size={11} color="#21d07c" />
                                                    <span style={{ fontSize: '11.5px', color: '#9a9a9f' }}>{b}</span>
                                                </div>
                                            ))}
                                        </div>
                                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                            <div style={{ fontSize: '16px', fontWeight: 900 }}>{formatBRL(plan.priceCents)}</div>
                                            <div style={{ fontSize: '10px', color: '#666' }}>Pix</div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </section>
                    );
                })}
            </div>

            <BottomNav />

            <AnimatePresence>
                {skuAberto && (
                    <PixCheckout
                        plan={skuAberto}
                        onClose={() => setSkuAberto(null)}
                        onPaid={() => {
                            // Fecha o modal e recarrega a página de planos do zero,
                            // com o aviso de sucesso — some qualquer estado antigo
                            // (plano vencido, impulsionamento ainda não carregado).
                            const sku = skuAberto.sku;
                            setSkuAberto(null);
                            window.location.replace(`/planos?pago=${encodeURIComponent(sku)}`);
                        }}
                    />
                )}
            </AnimatePresence>
        </main>
    );
}
