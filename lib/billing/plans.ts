/**
 * Catálogo de planos — assinatura + impulsionamento, sem pontos.
 *
 * Quem assina Diamante, Top ou Super Top aparece acima de quem não tem plano
 * (o nível manda na ordem do deck) e o "Subir Agora" coloca o perfil no topo
 * por algumas horas.
 *
 * Este arquivo é público (vai para o browser). Os preços que valem são os
 * daqui — o servidor recalcula tudo a partir do SKU, nunca do valor enviado
 * pelo cliente.
 */

export type Feature = 'see_likes';

export type PlanKind = 'plan' | 'boost' | 'feature';

export interface Plan {
    sku: string;
    name: string;
    tagline: string;
    priceCents: number;
    /** Duração do plano em dias (planos e desbloqueios). */
    days?: number;
    /** Duração do impulsionamento em horas. */
    hours?: number;
    /** Posição na fila do deck: 1 Diamante, 2 Top, 3 Super Top. */
    level?: number;
    kind: PlanKind;
    features?: Feature[];
    badge?: string;
    highlight?: boolean;
    bullets: string[];
}

export const PLANS: Plan[] = [
    {
        sku: 'subir_1h',
        name: 'Subir Agora 1h',
        tagline: 'Topo do deck por 1 hora',
        priceCents: 490,
        hours: 1,
        kind: 'boost',
        bullets: ['Vai para o topo da sua cidade agora', 'Vale por 1 hora'],
    },
    {
        sku: 'subir_3h',
        name: 'Subir Agora 3h',
        tagline: 'Topo do deck por 3 horas',
        priceCents: 1190,
        hours: 3,
        kind: 'boost',
        badge: 'Mais vendido',
        highlight: true,
        bullets: ['Vai para o topo por 3 horas', 'Melhor custo por hora'],
    },
    {
        sku: 'subir_5h',
        name: 'Subir Agora 5h',
        tagline: 'Topo do deck por 5 horas',
        priceCents: 1790,
        hours: 5,
        kind: 'boost',
        bullets: ['Vai para o topo por 5 horas', 'Bom para o fim de semana'],
    },
    {
        sku: 'diamante',
        name: 'Diamante',
        tagline: '30 dias',
        priceCents: 990,
        days: 30,
        level: 1,
        kind: 'plan',
        badge: 'Diamante',
        bullets: ['Selo Diamante no seu card', 'Aparece acima de quem não tem plano'],
    },
    {
        sku: 'top',
        name: 'Top',
        tagline: '30 dias',
        priceCents: 1990,
        days: 30,
        level: 2,
        kind: 'plan',
        badge: 'Top',
        features: ['see_likes'],
        bullets: ['Selo Top no seu card', 'Vê quem te curtiu', 'Aparece acima do Diamante'],
    },
    {
        sku: 'super_top',
        name: 'Super Top',
        tagline: '30 dias',
        priceCents: 3990,
        days: 30,
        level: 3,
        kind: 'plan',
        badge: 'Super Top',
        highlight: true,
        features: ['see_likes'],
        bullets: ['Selo Super Top e card em destaque', 'Vê quem te curtiu', 'Prioridade máxima no deck'],
    },
    {
        sku: 'ver_curtidas',
        name: 'Ver quem me curtiu',
        tagline: '30 dias',
        priceCents: 1290,
        days: 30,
        kind: 'feature',
        features: ['see_likes'],
        bullets: ['Desbloqueia a lista de curtidas recebidas', 'Sem assinatura'],
    },
];

export const getPlan = (sku: string): Plan | undefined => PLANS.find((plan) => plan.sku === sku);

export const formatBRL = (cents: number) =>
    (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const levelName = (level: number): string =>
    level >= 3 ? 'Super Top' : level === 2 ? 'Top' : level === 1 ? 'Diamante' : '';

/** Nível do plano ativo (0 = sem plano ou vencido). */
export function activeLevel(
    profile: { plan_level?: number; plan_until?: number },
    now = Date.now()
): number {
    return (profile.plan_until ?? 0) > now ? profile.plan_level ?? 0 : 0;
}

/**
 * Ordem no deck: impulsionamento ativo vai na frente de tudo; depois o nível
 * do plano (Super Top > Top > Diamante > sem plano).
 */
export function rankScore(
    profile: { plan_level?: number; plan_until?: number; boost_until?: number },
    now = Date.now()
): number {
    const boostAtivo = (profile.boost_until ?? 0) > now;
    return (boostAtivo ? 10_000 : 0) + activeLevel(profile, now);
}

/** Selo exibido no card, do mais forte para o mais fraco. */
export function planBadge(
    profile: { plan_level?: number; plan_until?: number; boost_until?: number },
    now = Date.now()
): { label: string; color: string } | null {
    if ((profile.boost_until ?? 0) > now) return { label: 'Impulsionado', color: '#ff5c00' };
    const level = activeLevel(profile, now);
    if (level >= 3) return { label: 'Super Top', color: '#d4af37' };
    if (level === 2) return { label: 'Top', color: '#1786ff' };
    if (level === 1) return { label: 'Diamante', color: '#8f7bff' };
    return null;
}
