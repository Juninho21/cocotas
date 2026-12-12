import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

/**
 * Firebase Admin — só pode ser importado no servidor (rotas de API).
 * A credencial vem de FIREBASE_SERVICE_ACCOUNT_B64 (JSON da conta de serviço
 * em base64), nunca do cliente.
 *
 * Dois cuidados que já custaram caro em produção:
 * 1. Inicialização preguiçosa: feita no import, o `next build` morre em
 *    "Collecting page data" quando a variável não existe no ambiente de build.
 * 2. Nada de `firebase-admin/auth`: ele carrega o jwks-rsa (CommonJS), que faz
 *    require() do jose (ESM puro) e derruba a função com ERR_REQUIRE_ESM no
 *    runtime da Vercel. A validação do ID token está em lib/verify-id-token.ts.
 */

let cachedApp: App | null = null;

function adminApp(): App {
    if (cachedApp) return cachedApp;
    if (getApps().length) {
        cachedApp = getApps()[0];
        return cachedApp;
    }

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
    if (!raw) {
        throw new Error(
            'FIREBASE_SERVICE_ACCOUNT_B64 não configurada: o servidor não consegue gravar compras.'
        );
    }

    const serviceAccount = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
    cachedApp = initializeApp({ credential: cert(serviceAccount) });
    return cachedApp;
}

export const adminDb = () => getFirestore(adminApp());
