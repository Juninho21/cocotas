import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * Valida o ID token do Firebase Auth sem o `firebase-admin/auth`.
 *
 * O Admin SDK valida assinatura baixando as chaves públicas do Google via
 * jwks-rsa — que é CommonJS e faz require() do jose, ESM puro: no runtime da
 * Vercel isso derruba a função com ERR_REQUIRE_ESM. Aqui o jose é importado
 * direto (empacotado no build) e a validação é a mesma: assinatura RS256,
 * emissor e público do projeto.
 */

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '';

const JWKS = createRemoteJWKSet(
    new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export interface TokenInfo {
    uid: string;
    email?: string;
}

export async function verifyIdToken(idToken: string): Promise<TokenInfo> {
    if (!PROJECT_ID) {
        throw new Error('NEXT_PUBLIC_FIREBASE_PROJECT_ID não configurada: não é possível validar a sessão.');
    }

    const { payload } = await jwtVerify(idToken, JWKS, {
        issuer: `https://securetoken.google.com/${PROJECT_ID}`,
        audience: PROJECT_ID,
    });

    if (!payload.sub) throw new Error('Token sem identificador de usuário.');

    return {
        uid: payload.sub,
        email: typeof payload.email === 'string' ? payload.email : undefined,
    };
}
