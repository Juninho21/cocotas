import { Timestamp } from 'firebase-admin/firestore';
import { adminDb } from '@/lib/firebase-admin';
import { getPlan, type Feature } from './plans';

/**
 * Efeito do pagamento: marca a compra como paga e recalcula os direitos do
 * perfil (plano ativo, impulsionamento e features).
 *
 * Idempotente: chamar duas vezes para a mesma compra não credita em dobro.
 */
export async function creditPurchase(
    purchaseId: string,
    paymentId?: string
): Promise<{ credited: boolean; reason?: string }> {
    const purchaseRef = adminDb().collection('purchases').doc(purchaseId);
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
    const ativas = await adminDb()
        .collection('purchases')
        .where('uid', '==', purchase.uid)
        .where('status', '==', 'paid')
        .get();

    let planLevel = 0;
    let planName = '';
    let planUntil = 0;
    let boostName = '';
    let boostUntil = 0;
    const features = new Set<Feature>();

    ativas.forEach((doc) => {
        const item = doc.data() as {
            kind: string;
            name?: string;
            level?: number;
            expires_at?: number;
            features?: Feature[];
        };
        if ((item.expires_at ?? 0) <= now) return; // plano vencido

        (item.features ?? []).forEach((f) => features.add(f));

        if (item.kind === 'boost') {
            if ((item.expires_at ?? 0) > boostUntil) {
                boostUntil = item.expires_at ?? 0;
                boostName = item.name ?? 'Impulsionamento';
            }
        } else {
            planUntil = Math.max(planUntil, item.expires_at ?? 0);
            if ((item.level ?? 0) >= planLevel) {
                planLevel = item.level ?? 0;
                planName = item.name ?? '';
            }
        }
    });

    await adminDb()
        .collection('profiles')
        .doc(purchase.uid)
        .set(
            {
                plan_level: planLevel,
                plan_name: planLevel > 0 ? planName : '',
                plan_until: planUntil,
                boost_name: boostUntil > 0 ? boostName : '',
                boost_until: boostUntil,
                features: Array.from(features),
                perks_updated_at: now,
                perks_updated_server: Timestamp.fromMillis(now),
            },
            { merge: true }
        );

    return { credited: true };
}

/** Marca a compra como estornada/cancelada (não mexe nos planos por simplicidade). */
export async function markRefunded(purchaseId: string, paymentId?: string): Promise<void> {
    await adminDb()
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
