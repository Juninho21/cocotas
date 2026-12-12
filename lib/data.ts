import {
    collection,
    deleteDoc,
    doc,
    documentId,
    getDoc,
    getDocs,
    onSnapshot,
    orderBy,
    query,
    setDoc,
    updateDoc,
    where,
    writeBatch,
    type QueryConstraint,
    type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';
import { rankScore } from './billing/plans';
import type { MatchDoc, PhotoDoc, ProfileDoc, ProfileWithId, SwipeDirection, SwipeDoc } from './types';

// ─── Helpers de caminho ──────────────────────────────────────────────────────

const PROFILES = 'profiles';
const SWIPES = 'swipes';
const MATCHES = 'matches';
const PHOTOS = 'photos';
const MAX_PHOTOS = 6;

/** Id determinístico do swipe: "{quem}_{quem recebeu}". */
export const swipeId = (swiperId: string, swipedId: string) => `${swiperId}_${swipedId}`;

/** Id determinístico do match: os dois uids em ordem alfabética. */
export const matchId = (a: string, b: string) => [a, b].sort().join('_');

const chunk = <T,>(arr: T[], size: number): T[][] => {
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
};

// ─── Perfis ──────────────────────────────────────────────────────────────────

export async function getProfile(uid: string): Promise<ProfileWithId | null> {
    const snap = await getDoc(doc(db, PROFILES, uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as ProfileDoc) };
}

export async function saveProfile(uid: string, data: Partial<ProfileDoc>): Promise<void> {
    await setDoc(
        doc(db, PROFILES, uid),
        { ...data, updated_at: Date.now() },
        { merge: true }
    );
}

// ─── Fotos (subcoleção) ──────────────────────────────────────────────────────

/** Fotos grandes do perfil, na ordem escolhida pelo usuário. */
export async function getProfilePhotos(uid: string): Promise<string[]> {
    const snap = await getDocs(
        query(collection(db, PROFILES, uid, PHOTOS), orderBy('order'))
    );
    return snap.docs.map((d) => (d.data() as PhotoDoc).data);
}

/**
 * Grava a galeria: um documento por foto em `profiles/{uid}/photos/{0..5}`.
 * Documents que sobraram são apagados para a ordem não ficar furada.
 */
export async function saveProfilePhotos(uid: string, photos: string[]): Promise<void> {
    const batch = writeBatch(db);
    const col = collection(db, PROFILES, uid, PHOTOS);
    const now = Date.now();

    photos.forEach((data, index) => {
        batch.set(doc(col, String(index)), { order: index, data, updated_at: now } as PhotoDoc);
    });

    for (let index = photos.length; index < MAX_PHOTOS; index++) {
        batch.delete(doc(col, String(index)));
    }

    await batch.commit();
}

/**
 * Imagem que o deck, as curtidas e o match exibem.
 * Perfis antigos (antes da subcoleção) têm a foto grande em `images`.
 */
export function profileImage(
    profile: { thumb?: string; images?: string[] },
    fallback = ''
): string {
    return profile.thumb || profile.images?.[0] || fallback;
}

export interface ListProfilesOptions {
    excludeId: string;
    city?: string | null;
    gender?: 'Homem' | 'Mulher' | null;
    excludeIds?: string[];
}

/**
 * Perfis para o deck. Usa apenas filtros de igualdade (sem index composto)
 * e devolve a lista já sem o próprio usuário e sem quem ele já deslizou.
 *
 * A ordem segue o modelo do Fatal Model: quem tem mais PONTOS de destaque
 * (plano + impulsionamento ativo) aparece primeiro.
 */
export async function listProfiles({
    excludeId,
    city,
    gender,
    excludeIds = [],
}: ListProfilesOptions): Promise<ProfileWithId[]> {
    const constraints: QueryConstraint[] = [];
    if (city) constraints.push(where('city', '==', city));
    if (gender) constraints.push(where('gender', '==', gender));

    const snap = await getDocs(query(collection(db, PROFILES), ...constraints));
    const skip = new Set([excludeId, ...excludeIds]);
    const now = Date.now();

    return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as ProfileDoc) }))
        .filter((p) => !skip.has(p.id))
        .sort((a, b) => rankScore(b, now) - rankScore(a, now));
}

/** Busca vários perfis por id (lotes de 30, limite do operador `in`). */
export async function getProfilesByIds(ids: string[]): Promise<ProfileWithId[]> {
    if (ids.length === 0) return [];
    const unique = Array.from(new Set(ids));
    const results: ProfileWithId[] = [];

    for (const group of chunk(unique, 30)) {
        const snap = await getDocs(
            query(collection(db, PROFILES), where(documentId(), 'in', group))
        );
        snap.forEach((d) => results.push({ id: d.id, ...(d.data() as ProfileDoc) }));
    }

    return results;
}

// ─── Swipes / curtidas ───────────────────────────────────────────────────────

export async function saveSwipe(
    swiperId: string,
    swipedId: string,
    direction: SwipeDirection
): Promise<void> {
    const payload: SwipeDoc = {
        swiperId,
        swipedId,
        direction,
        created_at: Date.now(),
    };
    await setDoc(doc(db, SWIPES, swipeId(swiperId, swipedId)), payload);
}

export async function removeSwipe(swiperId: string, swipedId: string): Promise<void> {
    await deleteDoc(doc(db, SWIPES, swipeId(swiperId, swipedId)));
}

/**
 * Lê o swipe de `swiperId` -> `swipedId` usando uma consulta (não getDoc):
 * as regras do Firestore negam a leitura direta de documentos inexistentes.
 */
export async function getSwipe(
    swiperId: string,
    swipedId: string
): Promise<SwipeDoc | null> {
    const snap = await getDocs(
        query(
            collection(db, SWIPES),
            where('swiperId', '==', swiperId),
            where('swipedId', '==', swipedId)
        )
    );
    if (snap.empty) return null;
    return snap.docs[0].data() as SwipeDoc;
}

/** Quem curtiu o usuário (direction = right), sem filtrar quem ele já deslizou. */
export async function listIncomingLikes(uid: string): Promise<SwipeDoc[]> {
    const snap = await getDocs(
        query(
            collection(db, SWIPES),
            where('swipedId', '==', uid),
            where('direction', '==', 'right')
        )
    );
    return snap.docs.map((d) => d.data() as SwipeDoc);
}

/** Curtidas que o usuário enviou (direction = right). */
export async function listSentLikes(uid: string): Promise<SwipeDoc[]> {
    const snap = await getDocs(
        query(
            collection(db, SWIPES),
            where('swiperId', '==', uid),
            where('direction', '==', 'right')
        )
    );
    return snap.docs.map((d) => d.data() as SwipeDoc);
}

/** Ids de todo mundo que o usuário já deslizou (para esconder do deck). */
export async function listSwipedIds(uid: string): Promise<string[]> {
    const snap = await getDocs(query(collection(db, SWIPES), where('swiperId', '==', uid)));
    return snap.docs.map((d) => (d.data() as SwipeDoc).swipedId);
}

/** Escuta em tempo real as curtidas recebidas (usado no badge do menu). */
export function subscribeIncomingLikes(
    uid: string,
    onChange: (likes: SwipeDoc[]) => void,
    onError?: (error: Error) => void
): Unsubscribe {
    return onSnapshot(
        query(
            collection(db, SWIPES),
            where('swipedId', '==', uid),
            where('direction', '==', 'right')
        ),
        (snap) => onChange(snap.docs.map((d) => d.data() as SwipeDoc)),
        (error) => onError?.(error)
    );
}

// ─── Matches ─────────────────────────────────────────────────────────────────

/**
 * Registra o swipe e, se o outro lado já curtiu, cria/atualiza o match.
 * Retorna o id do match ou null quando ainda não é recíproco.
 */
export async function swipeAndMaybeMatch(
    swiperId: string,
    swipedId: string,
    direction: SwipeDirection
): Promise<string | null> {
    await saveSwipe(swiperId, swipedId, direction);
    if (direction !== 'right') return null;

    const reciprocal = await getSwipe(swipedId, swiperId);
    if (reciprocal?.direction !== 'right') return null;

    const id = matchId(swiperId, swipedId);
    const payload: MatchDoc = {
        users: [swiperId, swipedId].sort(),
        created_at: Date.now(),
        last_message: '',
        last_message_at: Date.now(),
    };
    await setDoc(doc(db, MATCHES, id), payload, { merge: true });
    return id;
}

export async function listMatches(uid: string): Promise<(MatchDoc & { id: string })[]> {
    const snap = await getDocs(
        query(collection(db, MATCHES), where('users', 'array-contains', uid))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as MatchDoc) }));
}

/**
 * Desfaz o match: apaga o documento do match e a minha curtida.
 * Sem a minha curtida a pessoa volta a aparecer no deck; se as duas curtidas
 * voltarem a existir, o match é criado de novo.
 */
export async function undoMatch(
    match: string,
    myUid: string,
    otherUid: string
): Promise<void> {
    await removeSwipe(myUid, otherUid);
    await deleteDoc(doc(db, MATCHES, match));
}

export async function touchMatch(match: string, message: string): Promise<void> {
    await updateDoc(doc(db, MATCHES, match), {
        last_message: message,
        last_message_at: Date.now(),
    });
}
