/**
 * Catálogo de planos — inspirado no modelo do Fatal Model:
 * o anunciante compra PONTOS e os pontos definem a posição dele na
 * listagem (aqui, no deck) da cidade. Os planos duram 30 dias e a
 * pontuação expira junto com o plano.
 *
 * Este arquivo é público (vai para o browser). Os preços que valem são os
 * daqui — o servidor recalcula tudo a partir do SKU, nunca do valor enviado
 * pelo cliente.
 */

export type Feature = 'see_likes';

export type PlanKind = 'plan' | 'boost' | 'points' | 'feature';

export interface Plan {
    sku: string;
    name: string;
    tagline: string;
    priceCents: number;
    points: number;
    /** Duração dos pontos, em dias (planos e pacotes). */
    days?: number;
    /** Duração do impulsionamento, em horas. */
    hours?: number;
    kind: PlanKind;
    features?: Feature[];
    badge?: string;
    highlight?: boolean;
    /** Texto curto do benefício principal. */
    bullets: string[];
}

export const PLANS: Plan[] = [
    {
        sku: 'subir_1h',
        name: 'Subir Agora 1h',
        tagline: '4.000 pontos por 1 hora',
        priceCents: 490,
        points: 4000,
        hours: 1,
        kind: 'boost',
        bullets: ['Topo do deck da sua cidade agora', '4.000 pontos temporários'],
    },
    {
        sku: 'subir_3h',
        name: 'Subir Agora 3h',
        tagline: '4.000 pontos por 3 horas',
        priceCents: 1190,
        points: 4000,
        hours: 3,
        kind: 'boost',
        badge: 'Mais vendido',
        highlight: true,
        bullets: ['Topo do deck por 3 horas', '4.000 pontos temporários'],
    },
    {
        sku: 'subir_5h',
        name: 'Subir Agora 5h',
        tagline: '4.000 pontos por 5 horas',
        priceCents: 1790,
        points: 4000,
        hours: 5,
        kind: 'boost',
        bullets: ['Topo do deck por 5 horas', '4.000 pontos temporários'],
    },
    {
        sku: 'diamante',
        name: 'Diamante',
        tagline: '500 pontos / 30 dias',
        priceCents: 990,
        points: 500,
        days: 30,
        kind: 'plan',
        badge: 'Diamante',
        bullets: ['Sobe algumas posições no deck', 'Selo Diamante no seu card'],
    },
    {
        sku: 'top',
        name: 'Top',
        tagline: '1.000 pontos / 30 dias',
        priceCents: 1990,
        points: 1000,
        days: 30,
        kind: 'plan',
        badge: 'Top',
        features: ['see_likes'],
        bullets: ['Selo Top + card maior no deck', 'Vê quem te curtiu', '1.000 pontos por 30 dias'],
    },
    {
        sku: 'super_top',
        name: 'Super Top',
        tagline: '2.000 pontos / 30 dias',
        priceCents: 3990,
        points: 2000,
        days: 30,
        kind: 'plan',
        badge: 'Super Top',
        highlight: true,
        features: ['see_likes'],
        bullets: [
            'Selo Super Top + card em destaque',
            'Vê quem te curtiu',
            '2.000 pontos por 30 dias',
            'Prioridade sobre Top e Diamante',
        ],
    },
    {
        sku: 'pontos_500',
        name: 'Pacote 500 pontos',
        tagline: 'Some pontos ao seu saldo',
        priceCents: 490,
        points: 500,
        days: 30,
        kind: 'points',
        bullets: ['500 pontos por 30 dias', 'Combina com qualquer plano'],
    },
    {
        sku: 'pontos_1500',
        name: 'Pacote 1.500 pontos',
        tagline: 'Some pontos ao seu saldo',
        priceCents: 1290,
        points: 1500,
        days: 30,
        kind: 'points',
        bullets: ['1.500 pontos por 30 dias', 'Combina com qualquer plano'],
    },
    {
        sku: 'pontos_3000',
        name: 'Pacote 3.000 pontos',
        tagline: 'Some pontos ao seu saldo',
        priceCents: 2290,
        points: 3000,
        days: 30,
        kind: 'points',
        bullets: ['3.000 pontos por 30 dias', 'Combina com qualquer plano'],
    },
    {
        sku: 'ver_curtidas',
        name: 'Ver quem me curtiu',
        tagline: '30 dias',
        priceCents: 1290,
        points: 0,
        days: 30,
        kind: 'feature',
        features: ['see_likes'],
        bullets: ['Desbloqueia a lista de curtidas recebidas', 'Sem pontos de listagem'],
    },
];

export const getPlan = (sku: string): Plan | undefined => PLANS.find((plan) => plan.sku === sku);

export const formatBRL = (cents: number) =>
    (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Pontos de plano ainda válidos (o crédito expira junto com o plano). */
export function activePlanPoints(
    profile: { plan_points?: number; plan_until?: number },
    now = Date.now()
): number {
    return (profile.plan_until ?? 0) > now ? profile.plan_points ?? 0 : 0;
}

/** Score de posição no deck: pontos do plano + impulsionamento ativo. */
export function rankScore(
    profile: { plan_points?: number; plan_until?: number; boost_points?: number; boost_until?: number },
    now = Date.now()
): number {
    const boostAtivo = (profile.boost_until ?? 0) > now;
    return activePlanPoints(profile, now) + (boostAtivo ? profile.boost_points ?? 0 : 0);
}

/** Selo exibido no card, do mais forte para o mais fraco. */
export function planBadge(profile: {
    plan_points?: number;
    plan_until?: number;
    boost_points?: number;
    boost_until?: number;
}, now = Date.now()): { label: string; color: string } | null {
    if ((profile.boost_until ?? 0) > now) return { label: 'Impulsionado', color: '#ff5c00' };
    const pontos = activePlanPoints(profile, now);
    if (pontos >= 2000) return { label: 'Super Top', color: '#d4af37' };
    if (pontos >= 1000) return { label: 'Top', color: '#1786ff' };
    if (pontos >= 500) return { label: 'Diamante', color: '#8f7bff' };
    return null;
}
