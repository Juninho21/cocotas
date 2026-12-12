import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut as firebaseSignOut,
    updateProfile as updateAuthProfile,
} from 'firebase/auth';
import { auth } from './firebase';
import { saveProfile } from './data';
import { emptyProfile, type ProfileDoc } from './types';

export interface SignUpPayload {
    name: string;
    city: string;
    age: number;
}

/** Mensagens de erro do Firebase Auth traduzidas para pt-BR. */
export function authErrorMessage(error: unknown): string {
    const code = (error as { code?: string })?.code ?? '';
    switch (code) {
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
        case 'auth/user-not-found':
            return 'E-mail ou senha incorretos.';
        case 'auth/invalid-email':
            return 'E-mail inválido.';
        case 'auth/email-already-in-use':
            return 'Este e-mail já está cadastrado.';
        case 'auth/weak-password':
            return 'A senha deve ter pelo menos 6 caracteres.';
        case 'auth/missing-password':
            return 'Informe sua senha.';
        case 'auth/too-many-requests':
            return 'Muitas tentativas. Aguarde alguns instantes e tente novamente.';
        case 'auth/network-request-failed':
            return 'Falha de conexão. Verifique sua internet.';
        case 'auth/user-disabled':
            return 'Esta conta foi desativada.';
        case 'auth/operation-not-allowed':
            return 'Login por e-mail e senha não está habilitado no projeto Firebase.';
        default:
            return (error as { message?: string })?.message || 'Erro inesperado. Tente novamente.';
    }
}

export async function signIn(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email, password);
}

/** Cria a conta no Firebase Auth e já grava o documento do perfil. */
export async function signUp(email: string, password: string, payload: SignUpPayload) {
    const credential = await createUserWithEmailAndPassword(auth, email, password);

    await updateAuthProfile(credential.user, { displayName: payload.name });

    const profile: ProfileDoc = emptyProfile({
        full_name: payload.name,
        city: payload.city,
        age: payload.age,
        distance: 10,
    });

    await saveProfile(credential.user.uid, profile);

    return credential.user;
}

export async function signOut() {
    await firebaseSignOut(auth);
}
