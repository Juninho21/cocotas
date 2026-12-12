import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { getPlan, type Feature } from './plans';

/**
 * Efeito do pagamento: marca a compra como paga e recalcula os direitos do
 * perfil (pontos de listagem, impulsionamento e features).
 *
 * Idempotente: chamar duas vezes para a mesma compra não credita em dobro.
 */
export async function creditPurchase(
    purchaseId: string,
    paymentId?: string
): Promise<{ credited: boolean; reason?: string }> {
    const purchaseRef = adminDb.collection('purchases').doc(purchaseId);
    const snap = await purchaseRef.get();

    if (!snap.exists) return { credited: false, reason: 'purchase_not_found' };

    const purchase = snap.data() as {
        uid: string;
        sku: string;
        status: string;
        [key: string]: unknown;
    };

    if (purchase.status === 'paid') return { credited: false, reason: 'already_paid' };
    if (purchase.status === 'refunded') return { credited: false, reason: 'refunded' };

    const plan = getPlan(purchase.sku);
    if (!plan) return { credited: false, reason: 'unknown_sku' };

    const now = Date.now();

    await purchaseRef.update({
        status: 'paid',
        paid_at: now,
        ...(paymentId ? { mp_payment_id: paymentId } : {}),
    });

    // Soma tudo que está ativo para este usuário (planos, pacotes e impulsos)
    const ativas = await adminDb
        .collection('purchases')
        .where('uid', '==', purchase.uid)
        .where('status', '==', 'paid')
        .get();

    let planPoints = 0;
    let planUntil = 0;
    let boostPoints = 0;
    let boostUntil = 0;
    const features = new Set<Feature>();

    ativas.forEach((doc) => {
        const item = doc.data() as {
            kind: string;
            points?: number;
            expires_at?: number;
            features?: Feature[];
        };
        if ((item.expires_at ?? 0) <= now) return; // plano vencido

        (item.features ?? []).forEach((f) => features.add(f));

        if (item.kind === 'boost') {
            boostPoints = Math.max(boostPoints, item.points ?? 0);
            boostUntil = Math.max(boostUntil, item.expires_at ?? 0);
        } else {
            planPoints += item.points ?? 0;
            planUntil = Math.max(planUntil, item.expires_at ?? 0);
        }
    });

    await adminDb
        .collection('profiles')
        .doc(purchase.uid)
        .set(
            {
                plan_points: planPoints,
                plan_until: planUntil,
                boost_points: boostPoints,
                boost_until: boostUntil,
                features: Array.from(features),
                perks_updated_at: now,
                perks_updated_server: Timestamp.fromMillis(now),
            },
            { merge: true }
        );

    return { credited: true };
}

/** Marca a compra como estornada/cancelada (não mexe nos pontos por simplicidade). */
export async function markRefunded(purchaseId: string, paymentId?: string): Promise<void> {
    await adminDb
        .collection('purchases')
        .doc(purchaseId)
        .set(
            {
                status: 'refunded',
                refunded_at: Date.now(),
                ...(paymentId ? { mp_payment_id: paymentId } : {}),
            },
            { merge: true }
        );
}
