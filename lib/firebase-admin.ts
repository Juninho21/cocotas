import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

/**
 * Firebase Admin — só pode ser importado no servidor (rotas de API).
 * A credencial vem de FIREBASE_SERVICE_ACCOUNT_B64 (JSON da conta de serviço
 * em base64), nunca do cliente.
 */

function loadApp(): App {
    if (getApps().length) return getApps()[0];

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
    if (!raw) {
        throw new Error(
            'FIREBASE_SERVICE_ACCOUNT_B64 não configurada: o servidor não consegue gravar compras.'
        );
    }

    const serviceAccount = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));

    return initializeApp({ credential: cert(serviceAccount) });
}

const app = loadApp();

export const adminDb = getFirestore(app);
export const adminAuth = getAuth(app);
