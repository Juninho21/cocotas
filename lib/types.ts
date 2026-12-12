/**
 * Tipos dos documentos do Firestore.
 * Os nomes dos campos seguem o mesmo padrão snake_case usado antes no Supabase,
 * para facilitar a leitura de quem já conhece o projeto.
 */

export interface ProfileDoc {
    full_name: string;
    age: number;
    city: string;
    bio: string;
    images: string[];
    gender: string;
    orientation: string;
    hide_age: boolean;
    hide_city: boolean;
    sign: string;
    education: string;
    family: string;
    communication: string;
    love_language: string;
    musical_style: string;
    pets: string;
    drink: string;
    smoke: string;
    exercise: string;
    social: string;
    interests: string;
    intention: string;
    distance: number;
    preference: 'Homens' | 'Mulheres' | 'Todos';
    created_at: number;
    updated_at: number;
    // Campos gravados apenas pelo servidor (webhook de pagamento)
    plan_points?: number;
    plan_until?: number;
    boost_points?: number;
    boost_until?: number;
    features?: Array<'see_likes'>;
    perks_updated_at?: number;
}

export type ProfileWithId = ProfileDoc & { id: string };

export type SwipeDirection = 'left' | 'right';

export interface SwipeDoc {
    swiperId: string;
    swipedId: string;
    direction: SwipeDirection;
    created_at: number;
}

export interface MatchDoc {
    users: string[];
    created_at: number;
    last_message: string;
    last_message_at: number;
}

export interface ChatMessageDoc {
    senderId: string;
    content: string;
    created_at: number;
}

/** Perfil padrão criado no cadastro (antes era feito direto no Supabase). */
export const emptyProfile = (data: Partial<ProfileDoc> = {}): ProfileDoc => ({
    full_name: '',
    age: 18,
    city: '',
    bio: '',
    images: [],
    gender: '',
    orientation: '',
    hide_age: false,
    hide_city: false,
    sign: '',
    education: '',
    family: '',
    communication: '',
    love_language: '',
    musical_style: '',
    pets: '',
    drink: '',
    smoke: '',
    exercise: '',
    social: '',
    interests: '',
    intention: '',
    distance: 10,
    preference: 'Todos',
    created_at: Date.now(),
    updated_at: Date.now(),
    ...data,
});
