'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Loader, QrCode, CheckCircle2 } from 'lucide-react';
import { createCheckout, watchPurchase, type CheckoutResult } from '@/lib/billing/client';
import { formatBRL, type Plan } from '@/lib/billing/plans';

interface PixCheckoutProps {
    plan: Plan;
    onClose: () => void;
    onPaid: () => void;
}

/**
 * Modal de pagamento Pix: gera a cobrança no servidor, mostra o QR e
 * acompanha a compra em tempo real (o webhook do Mercado Pago confirma).
 *
 * Vai num portal para o <body>: dentro da página, um ancestral com transform
 * (as animações do framer-motion) prende o `position: fixed` e o conteúdo de
 * trás vaza por cima do QR.
 */
export default function PixCheckout({ plan, onClose, onPaid }: PixCheckoutProps) {
    const [checkout, setCheckout] = useState<CheckoutResult | null>(null);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);
    const [paid, setPaid] = useState(false);
    const [montado, setMontado] = useState(false);

    useEffect(() => setMontado(true), []);

    useEffect(() => {
        let alive = true;
        createCheckout(plan.sku)
            .then((result) => {
                if (alive) setCheckout(result);
            })
            .catch((err) => {
                if (alive) setError(err?.message ?? 'Erro ao gerar o Pix.');
            });
        return () => {
            alive = false;
        };
    }, [plan.sku]);

    useEffect(() => {
        if (!checkout) return;
        const unsubscribe = watchPurchase(checkout.purchaseId, (purchase) => {
            if (purchase?.status === 'paid' && !paid) {
                setPaid(true);
                setTimeout(onPaid, 1800);
            }
        });
        return unsubscribe;
    }, [checkout, paid, onPaid]);

    const copyPix = async () => {
        if (!checkout?.qrCode) return;
        try {
            await navigator.clipboard.writeText(checkout.qrCode);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            setError('Não foi possível copiar. Selecione o código manualmente.');
        }
    };

    if (!montado) return null;

    return createPortal(
        <div
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.94)',
                zIndex: 2147483000,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '20px',
                isolation: 'isolate',
            }}
        >
            <motion.div
                initial={false}
                animate={{ scale: 1, y: 0 }}
                style={{
                    width: '100%',
                    maxWidth: '380px',
                    maxHeight: '92vh',
                    overflowY: 'auto',
                    background: '#111',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '24px',
                    padding: '24px',
                    color: '#fff',
                    position: 'relative',
                    zIndex: 1,
                    boxShadow: '0 30px 80px rgba(0,0,0,0.8)',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                    <h2 style={{ fontSize: '18px', fontWeight: 900, margin: 0 }}>{plan.name}</h2>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer' }}>
                        <X size={20} />
                    </button>
                </div>
                <p style={{ color: '#8e8e93', fontSize: '13px', margin: '0 0 18px' }}>
                    {formatBRL(plan.priceCents)} · pagamento único via Pix
                </p>

                <AnimatePresence mode="wait">
                    {error && (
                        <motion.div
                            key="erro"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            style={{ background: 'rgba(255,68,88,0.12)', border: '1px solid rgba(255,68,88,0.3)', color: '#ff6b7a', padding: '12px', borderRadius: '12px', fontSize: '13px' }}
                        >
                            {error}
                        </motion.div>
                    )}

                    {paid ? (
                        <motion.div key="pago" initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ textAlign: 'center', padding: '20px 0' }}>
                            <CheckCircle2 size={48} color="#21d07c" />
                            <h3 style={{ margin: '12px 0 4px', fontSize: '17px' }}>Pagamento confirmado!</h3>
                            <p style={{ color: '#8e8e93', fontSize: '13px', margin: 0 }}>Seu plano já está ativo.</p>
                        </motion.div>
                    ) : !checkout && !error ? (
                        <motion.div key="carregando" style={{ textAlign: 'center', padding: '30px 0' }}>
                            <Loader size={28} className="spin-anim" style={{ animation: 'spin 0.9s linear infinite' }} />
                            <p style={{ color: '#8e8e93', fontSize: '13px', marginTop: '10px' }}>Gerando o Pix...</p>
                        </motion.div>
                    ) : !checkout ? (
                        <motion.div key="falhou" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingTop: '14px' }}>
                            <button
                                onClick={onClose}
                                style={{ width: '100%', padding: '13px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.14)', background: 'transparent', color: '#fff', fontWeight: 800, fontSize: '14px', cursor: 'pointer' }}
                            >
                                Fechar
                            </button>
                        </motion.div>
                    ) : (
                        <motion.div key="qr" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                            {checkout.qrCodeBase64 ? (
                                <img
                                    src={`data:image/png;base64,${checkout.qrCodeBase64}`}
                                    alt="QR Code Pix"
                                    style={{
                                        width: '100%',
                                        maxWidth: '240px',
                                        margin: '0 auto',
                                        display: 'block',
                                        borderRadius: '16px',
                                        background: '#fff',
                                        padding: '8px',
                                    }}
                                />
                            ) : (
                                <div style={{ textAlign: 'center', color: '#8e8e93' }}><QrCode size={40} /></div>
                            )}

                            <p style={{ fontSize: '12px', color: '#8e8e93', margin: '14px 0 6px', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 800 }}>
                                Pix copia e cola
                            </p>
                            <div
                                style={{
                                    background: '#1c1c1e',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: '12px',
                                    padding: '10px 12px',
                                    fontSize: '11px',
                                    color: '#bbb',
                                    maxHeight: '64px',
                                    overflow: 'hidden',
                                    wordBreak: 'break-all',
                                    lineHeight: 1.5,
                                }}
                            >
                                {checkout.qrCode?.slice(0, 180)}...
                            </div>

                            <button
                                onClick={copyPix}
                                style={{
                                    marginTop: '12px',
                                    width: '100%',
                                    padding: '14px',
                                    borderRadius: '14px',
                                    border: 'none',
                                    background: copied ? '#21d07c' : 'linear-gradient(45deg,#1786ff,#00c2ff)',
                                    color: copied ? '#000' : '#fff',
                                    fontWeight: 900,
                                    fontSize: '14px',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '8px',
                                }}
                            >
                                {copied ? <><Check size={16} /> Código copiado</> : <><Copy size={16} /> Copiar código Pix</>}
                            </button>

                            <p style={{ fontSize: '12px', color: '#666', textAlign: 'center', marginTop: '14px' }}>
                                Abra o app do seu banco, escolha Pix e cole o código. A confirmação é automática.
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>

            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>,
        document.body
    );
}
