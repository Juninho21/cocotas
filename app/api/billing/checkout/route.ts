import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { verifyIdToken } from '@/lib/verify-id-token';
import { getPlan } from '@/lib/billing/plans';

export const runtime = 'nodejs';

const MP_API = 'https://api.mercadopago.com/v1/payments';

interface PixPayment {
    id: number;
    status: string;
    date_of_expiration?: string;
    point_of_interaction?: {
        transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string };
    };
}

export async function POST(request: Request) {
    try {
        const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
        if (!token) return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });

        let sessao;
        try {
            sessao = await verifyIdToken(token);
        } catch {
            return NextResponse.json({ error: 'Sessão inválida. Entre novamente.' }, { status: 401 });
        }
        const { uid, email } = sessao;

        const { sku } = (await request.json()) as { sku?: string };
        const plan = sku ? getPlan(sku) : undefined;
        if (!plan) return NextResponse.json({ error: 'Plano inválido.' }, { status: 400 });

        const accessToken = process.env.MP_ACCESS_TOKEN;
        if (!accessToken) {
            return NextResponse.json({ error: 'Pagamento não configurado.' }, { status: 503 });
        }

        // Credencial de teste em produção gera um BR Code de sandbox (live_mode
        // false): nenhum banco paga esse código e a compra nunca é confirmada.
        // Melhor recusar com clareza do que entregar um QR inválido ao cliente.
        if (process.env.NODE_ENV === 'production' && accessToken.startsWith('TEST-')) {
            console.error(
                'MP_ACCESS_TOKEN é de teste em produção: ative as credenciais de produção do app no painel do Mercado Pago.'
            );
            return NextResponse.json(
                { error: 'Pagamento indisponível no momento. Tente novamente mais tarde.' },
                { status: 503 }
            );
        }

        const now = Date.now();
        const expiresAt = plan.hours ? now + plan.hours * 3600_000 : now + (plan.days ?? 30) * 86_400_000;

        // 1. Cria a compra pendente (o valor e o plano vêm do catálogo, não do cliente)
        const purchaseRef = adminDb().collection('purchases').doc();
        await purchaseRef.set({
            uid,
            sku: plan.sku,
            name: plan.name,
            kind: plan.kind,
            level: plan.level ?? 0,
            hours: plan.hours ?? 0,
            features: plan.features ?? [],
            amount_cents: plan.priceCents,
            status: 'pending',
            created_at: now,
            expires_at: expiresAt,
            mp_payment_id: null,
        });

        // O Mercado Pago recusa notificação de webhook com URL local/inválida:
        // só envia quando estivermos num domínio https público (produção).
        const appUrl = process.env.APP_URL ?? '';
        const notificationUrl = /^https:\/\//.test(appUrl) ? `${appUrl}/api/billing/webhook` : undefined;

        // 2. Cria a cobrança Pix no Mercado Pago
        const response = await fetch(MP_API, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
                'X-Idempotency-Key': purchaseRef.id,
            },
            body: JSON.stringify({
                transaction_amount: Number((plan.priceCents / 100).toFixed(2)),
                description: `cocotas vip - ${plan.name}`,
                payment_method_id: 'pix',
                external_reference: purchaseRef.id,
                ...(notificationUrl ? { notification_url: notificationUrl } : {}),
                payer: { email: email ?? `${uid}@cocotasvip.com` },
            }),
        });

        const payment = (await response.json()) as PixPayment & { message?: string; cause?: unknown };

        if (!response.ok) {
            await purchaseRef.update({ status: 'failed', mp_error: JSON.stringify(payment).slice(0, 500) });
            console.error('Mercado Pago recusou a cobrança:', response.status, payment);
            return NextResponse.json(
                { error: payment.message ?? 'Não foi possível gerar o Pix.' },
                { status: 502 }
            );
        }

        const qr = payment.point_of_interaction?.transaction_data;

        await purchaseRef.update({
            mp_payment_id: String(payment.id),
            mp_status: payment.status,
            qr_code: qr?.qr_code ?? null,
            qr_code_base64: qr?.qr_code_base64 ?? null,
            ticket_url: qr?.ticket_url ?? null,
        });

        return NextResponse.json({
            purchaseId: purchaseRef.id,
            amountCents: plan.priceCents,
            qrCode: qr?.qr_code ?? null,
            qrCodeBase64: qr?.qr_code_base64 ?? null,
            ticketUrl: qr?.ticket_url ?? null,
            expiresAt,
        });
    } catch (error) {
        console.error('Erro no checkout:', error);
        // Servidor sem credencial do Firebase Admin: falha de configuração, não do cliente
        if (error instanceof Error && error.message.includes('FIREBASE_SERVICE_ACCOUNT_B64')) {
            return NextResponse.json({ error: 'Pagamento indisponível no momento.' }, { status: 503 });
        }
        return NextResponse.json({ error: 'Erro ao criar a cobrança.' }, { status: 500 });
    }
}
