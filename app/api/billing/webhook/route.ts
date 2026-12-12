import { NextResponse } from 'next/server';
import { creditPurchase, markRefunded } from '@/lib/billing/credit';

export const runtime = 'nodejs';

/**
 * Webhook do Mercado Pago.
 *
 * Nunca confia no corpo da notificação: pega só o id do pagamento e
 * consulta o Mercado Pago com o nosso access token — quem decide se o
 * dinheiro entrou é a API deles.
 */
export async function POST(request: Request) {
    const accessToken = process.env.MP_ACCESS_TOKEN;
    if (!accessToken) return NextResponse.json({ ok: false }, { status: 503 });

    let paymentId: string | null = null;

    try {
        const body = (await request.json()) as {
            type?: string;
            action?: string;
            data?: { id?: string | number };
        };
        paymentId = body?.data?.id ? String(body.data.id) : null;
    } catch {
        // algumas notificações chegam sem corpo JSON
    }

    if (!paymentId) {
        const { searchParams } = new URL(request.url);
        paymentId = searchParams.get('data.id') ?? searchParams.get('id');
    }

    if (!paymentId) return NextResponse.json({ ok: true, ignored: 'sem id' });

    try {
        const response = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
        });

        if (!response.ok) {
            console.error('Webhook: pagamento não encontrado no MP', paymentId, response.status);
            return NextResponse.json({ ok: false }, { status: 404 });
        }

        const payment = (await response.json()) as {
            id: number;
            status: string;
            external_reference?: string;
        };

        const purchaseId = payment.external_reference;
        if (!purchaseId) return NextResponse.json({ ok: true, ignored: 'sem referência' });

        if (payment.status === 'approved') {
            const result = await creditPurchase(purchaseId, String(payment.id));
            console.log('Webhook: compra creditada', purchaseId, result);
        } else if (payment.status === 'refunded' || payment.status === 'charged_back') {
            await markRefunded(purchaseId, String(payment.id));
        }

        return NextResponse.json({ ok: true, status: payment.status });
    } catch (error) {
        console.error('Erro no webhook:', error);
        // Servidor sem credencial do Firebase Admin: falha de configuração, não do pagamento
        if (error instanceof Error && error.message.includes('FIREBASE_SERVICE_ACCOUNT_B64')) {
            return NextResponse.json({ ok: false, error: 'indisponível' }, { status: 503 });
        }
        return NextResponse.json({ ok: false }, { status: 500 });
    }
}

export async function GET() {
    return NextResponse.json({ ok: true, service: 'cocotas vip billing webhook' });
}
