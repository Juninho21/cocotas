import { doc, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

export interface CheckoutResult {
    purchaseId: string;
    amountCents: number;
    qrCode: string | null;
    qrCodeBase64: string | null;
    ticketUrl: string | null;
    expiresAt: number;
}

export interface PurchaseDoc {
    status: 'pending' | 'paid' | 'failed' | 'refunded';
    sku: string;
    name: string;
    amount_cents: number;
    mp_status?: string;
    created_at: number;
}

/** Cria a cobrança Pix no servidor (o preço vem do catálogo, nunca do cliente). */
export async function createCheckout(sku: string): Promise<CheckoutResult> {
    const user = auth.currentUser;
    if (!user) throw new Error('Você precisa estar logado.');

    const token = await user.getIdToken();
    const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ sku }),
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? 'Não foi possível gerar o Pix.');
    return data as CheckoutResult;
}

/** Acompanha a compra em tempo real (o webhook marca como paga). */
export function watchPurchase(
    purchaseId: string,
    onChange: (purchase: PurchaseDoc | null) => void
): Unsubscribe {
    return onSnapshot(doc(db, 'purchases', purchaseId), (snap) => {
        onChange(snap.exists() ? (snap.data() as PurchaseDoc) : null);
    });
}
