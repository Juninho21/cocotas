'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import BottomNav from '@/components/BottomNav';
import {
    Settings as SettingsIcon, Edit3, Camera, X, Plus, ChevronLeft,
    Music, Moon, GraduationCap, Baby, MessageCircle,
    Heart, Dog, GlassWater as Wine, Cigarette, Dumbbell, AtSign, MapPin,
    CheckCircle, Loader, Star, type LucideIcon
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { getProfile, getProfilePhotos, saveProfile, saveProfilePhotos } from '@/lib/data';
import { assertPhotosFit, compressImage, makeThumb } from '@/lib/image';
import type { ProfileDoc } from '@/lib/types';

// ─── Estilos compartilhados ───────────────────────────────────────────────────

const rotulo: React.CSSProperties = {
    display: 'block',
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: '#8e8e93',
    marginBottom: 6,
};

const campo: React.CSSProperties = {
    width: '100%',
    background: '#18181b',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 12,
    padding: '13px 14px',
    color: '#fff',
    fontSize: 15,
    outline: 'none',
    boxSizing: 'border-box',
};

const cartao: React.CSSProperties = {
    background: '#141416',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: '4px 16px',
};

const listaBotao: React.CSSProperties = {
    padding: '13px 10px',
    borderRadius: 14,
    border: '1px solid rgba(255,255,255,0.1)',
    background: '#161618',
    color: '#fff',
    fontWeight: 800,
    fontSize: 13,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
};

/** Valor aceito pelos campos dinâmicos do formulário. */
type ValorCampo = string | number | boolean;
type UpdateField = (field: string, value: ValorCampo) => void;
type FormData = Record<string, ValorCampo>;

// ─── Sub-componentes (fora do escopo principal: evita perda de foco) ─────────

const SectionHeader = ({ title, badge }: { title: string; badge?: string }) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '26px', marginBottom: '10px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>{title}</h2>
        {badge && (
            <span style={{ fontSize: '11px', fontWeight: 800, color: '#1786ff', background: 'rgba(23, 134, 255, 0.1)', padding: '2px 8px', borderRadius: '100px' }}>
                {badge}
            </span>
        )}
    </div>
);

const Field = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
    <div style={{ marginBottom: 14 }}>
        <span style={rotulo}>{label}</span>
        {children}
        {hint && <span style={{ display: 'block', fontSize: 11, color: '#636366', marginTop: 5 }}>{hint}</span>}
    </div>
);

const Chips = ({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => {
            const ativo = value === option;
            return (
                <button
                    key={option}
                    type="button"
                    onClick={() => onChange(ativo ? '' : option)}
                    style={{
                        padding: '10px 14px',
                        borderRadius: 100,
                        border: ativo ? '1px solid #1786ff' : '1px solid rgba(255,255,255,0.1)',
                        background: ativo ? 'rgba(23,134,255,0.16)' : '#18181b',
                        color: ativo ? '#6fb4ff' : '#c7c7cc',
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                    }}
                >
                    {option}
                </button>
            );
        })}
    </div>
);

const EditableListItem = ({
    icon: Icon, label, field, profileData, updateField, color = '#8e8e93'
}: {
    icon: LucideIcon; label: string; field: string;
    profileData: FormData; updateField: UpdateField; color?: string;
}) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
        <Icon size={18} color={color} />
        <div style={{ flex: 1, minWidth: 0 }}>
            <span style={{ ...rotulo, marginBottom: 2 }}>{label}</span>
            <input
                value={String(profileData[field] ?? '')}
                onChange={(e) => updateField(field, e.target.value)}
                placeholder="Adicionar"
                style={{ width: '100%', background: 'none', border: 'none', color: '#fff', fontSize: 14, padding: 0, outline: 'none' }}
            />
        </div>
    </div>
);

const ControlToggle = ({
    label, field, profileData, updateField
}: {
    label: string; field: string; profileData: FormData; updateField: UpdateField;
}) => {
    const active = Boolean(profileData[field]);
    return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <span style={{ fontSize: '15px', fontWeight: '700' }}>{label}</span>
            <div
                onClick={() => updateField(field, !active)}
                role="switch"
                aria-checked={Boolean(active)}
                style={{
                    width: '44px', height: '24px', flexShrink: 0,
                    backgroundColor: active ? '#1786ff' : '#3a3a3c',
                    borderRadius: '12px', position: 'relative', cursor: 'pointer', transition: 'background 0.3s'
                }}>
                <div style={{
                    width: '18px', height: '18px', backgroundColor: '#fff', borderRadius: '50%',
                    position: 'absolute', top: '3px', left: active ? '23px' : '3px',
                    transition: 'left 0.3s', boxShadow: '0 2px 4px rgba(0,0,0,0.3)'
                }} />
            </div>
        </div>
    );
};

const PreferenciaChips = ({ profileData, updateField }: { profileData: { preference: string }; updateField: UpdateField }) => (
    <div style={{ display: 'flex', gap: 8 }}>
        {['Homens', 'Mulheres', 'Todos'].map(pref => {
            const ativo = profileData.preference === pref;
            return (
                <button
                    key={pref}
                    type="button"
                    onClick={() => updateField('preference', pref)}
                    style={{
                        flex: 1, padding: '12px', borderRadius: 12,
                        border: ativo ? '1px solid #1786ff' : '1px solid rgba(255,255,255,0.1)',
                        background: ativo ? 'rgba(23,134,255,0.16)' : '#18181b',
                        color: ativo ? '#6fb4ff' : '#c7c7cc',
                        fontWeight: 800, fontSize: 13, cursor: 'pointer',
                    }}>
                    {pref}
                </button>
            );
        })}
    </div>
);

// ─── Componente principal ─────────────────────────────────────────────────────

const INTENCOES = ['Relacionamento sério', 'Algo casual', 'Amizade', 'Só conversar'];

export default function ProfilePage() {
    const [isEditing, setIsEditing] = useState(false);
    const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
    const [ajustesAberto, setAjustesAberto] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [avisoAjustes, setAvisoAjustes] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [photos, setPhotos] = useState<(string | null)[]>([null, null, null, null, null, null]);

    const [profileData, setProfileData] = useState({
        name: '',
        age: 25,
        city: '',
        bio: '',
        interests: '',
        intention: '',
        musicalStyle: '',
        gender: '',
        orientation: '',
        hideAge: false,
        hideCity: false,
        sign: '',
        education: '',
        family: '',
        communication: '',
        loveLanguage: '',
        pets: '',
        drink: '',
        smoke: '',
        exercise: '',
        social: '',
        preference: 'Todos',
    });

    const { user } = useAuth();

    // ── Carregar dados do Firestore ao montar ─────────────────────────────────
    useEffect(() => {
        const loadProfile = async () => {
            if (!user) return;
            setIsLoading(true);
            try {
                const [data, fotos] = await Promise.all([
                    getProfile(user.uid),
                    getProfilePhotos(user.uid),
                ]);

                if (data) {
                    setProfileData({
                        name: data.full_name || '',
                        age: data.age || 25,
                        city: data.city || '',
                        bio: data.bio || '',
                        interests: data.interests || '',
                        intention: data.intention || '',
                        musicalStyle: data.musical_style || '',
                        gender: data.gender || '',
                        orientation: data.orientation || '',
                        hideAge: data.hide_age || false,
                        hideCity: data.hide_city || false,
                        sign: data.sign || '',
                        education: data.education || '',
                        family: data.family || '',
                        communication: data.communication || '',
                        loveLanguage: data.love_language || '',
                        pets: data.pets || '',
                        drink: data.drink || '',
                        smoke: data.smoke || '',
                        exercise: data.exercise || '',
                        social: data.social || '',
                        preference: data.preference || 'Todos',
                    });

                    // Galeria: subcoleção primeiro; perfis antigos ainda têm as fotos em `images`
                    const galeria = fotos.length > 0 ? fotos : data.images ?? [];
                    if (galeria.length > 0) {
                        const photoSlots: (string | null)[] = [...galeria];
                        while (photoSlots.length < 6) photoSlots.push(null);
                        setPhotos(photoSlots.slice(0, 6));
                    }
                }
            } catch (err) {
                console.error('Erro ao carregar perfil:', (err as Error)?.message || err);
            } finally {
                setIsLoading(false);
            }
        };

        loadProfile();
    }, [user]);

    // ── Salvar dados no Firestore ─────────────────────────────────────────────
    const handleSave = async () => {
        if (!user) return;
        setIsSaving(true);
        setSaveSuccess(false);
        try {
            const validPhotos = photos.filter(Boolean) as string[];
            assertPhotosFit(validPhotos);

            const age = Number(profileData.age);
            if (!Number.isFinite(age) || age < 18) {
                throw new Error('A idade precisa ser 18 ou mais.');
            }

            const payload: Partial<ProfileDoc> = {
                full_name: profileData.name || 'Sem nome',
                age,
                city: profileData.city,
                bio: profileData.bio,
                interests: profileData.interests,
                intention: profileData.intention,
                musical_style: profileData.musicalStyle,
                gender: profileData.gender,
                orientation: profileData.orientation,
                hide_age: profileData.hideAge,
                hide_city: profileData.hideCity,
                sign: profileData.sign,
                education: profileData.education,
                family: profileData.family,
                communication: profileData.communication,
                love_language: profileData.loveLanguage,
                pets: profileData.pets,
                drink: profileData.drink,
                smoke: profileData.smoke,
                exercise: profileData.exercise,
                social: profileData.social,
                preference: profileData.preference as ProfileDoc['preference'],
                // A foto grande vai para profiles/{uid}/photos; no documento fica só a miniatura
                thumb: validPhotos[0] ? await makeThumb(validPhotos[0]) : '',
                photo_count: validPhotos.length,
            };

            await saveProfilePhotos(user.uid, validPhotos);
            await saveProfile(user.uid, payload);

            setSaveSuccess(true);
            setTimeout(() => {
                setSaveSuccess(false);
                setIsEditing(false);
            }, 1200);
        } catch (err) {
            console.error('Erro ao salvar perfil:', (err as Error)?.message || err);
            alert('Ops! Erro ao salvar: ' + ((err as Error)?.message || 'tente novamente.'));
        } finally {
            setIsSaving(false);
        }
    };

    /** Ajustes (privacidade e filtro) salvam na hora, sem passar pela edição do perfil. */
    const salvarAjustes = async () => {
        if (!user) return;
        setAvisoAjustes('');
        try {
            await saveProfile(user.uid, {
                hide_age: profileData.hideAge,
                hide_city: profileData.hideCity,
                preference: profileData.preference as ProfileDoc['preference'],
            });
            setAvisoAjustes('Ajustes salvos');
            setTimeout(() => {
                setAvisoAjustes('');
                setAjustesAberto(false);
            }, 900);
        } catch (err) {
            console.error('Erro ao salvar ajustes:', (err as Error)?.message || err);
            setAvisoAjustes('Não foi possível salvar.');
        }
    };

    const updateField = useCallback((field: string, value: ValorCampo) => {
        setProfileData(prev => ({ ...prev, [field]: value }));
    }, []);

    const handleAddPhoto = () => {
        fileInputRef.current?.click();
    };

    /** Botão "Mídia": abre o editor já no seletor de arquivo. */
    const abrirMidia = () => {
        setIsEditing(true);
        setActiveTab('edit');
        setTimeout(() => fileInputRef.current?.click(), 350);
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        // Limpar para permitir re-upload do mesmo arquivo
        e.target.value = '';
        if (!file) return;

        try {
            // Redimensiona e comprime para caber no documento do Firestore
            const compressed = await compressImage(file);
            setPhotos(prev => {
                const nextEmpty = prev.indexOf(null);
                if (nextEmpty !== -1) {
                    const updated = [...prev];
                    updated[nextEmpty] = compressed;
                    return updated;
                }
                return prev;
            });
        } catch (err) {
            console.error('Erro ao processar a imagem:', err);
            alert((err as Error)?.message || 'Não foi possível usar essa foto.');
        }
    };

    const removePhoto = (index: number) => {
        setPhotos(prev => {
            const updated = [...prev];
            updated[index] = null;
            const filtered: (string | null)[] = updated.filter(p => p !== null);
            while (filtered.length < 6) filtered.push(null);
            return filtered;
        });
    };

    /** Move a foto escolhida para a primeira posição (vira a capa). */
    const definirCapa = (index: number) => {
        setPhotos(prev => {
            const foto = prev[index];
            if (!foto) return prev;
            const resto = prev.filter((_, i) => i !== index);
            const preenchido: (string | null)[] = [foto, ...resto];
            while (preenchido.length < 6) preenchido.push(null);
            return preenchido.slice(0, 6);
        });
    };

    const fotos = photos.filter(Boolean) as string[];
    const fotoPrincipal = fotos[0];

    // ── Loading state ─────────────────────────────────────────────────────────
    if (isLoading) {
        return (
            <main style={{ backgroundColor: '#000', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px' }}>
                <div style={{ width: '48px', height: '48px', border: '3px solid #1c1c1e', borderTopColor: '#1786ff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                <p style={{ color: '#8e8e93', fontSize: '14px', fontWeight: '700' }}>Carregando perfil...</p>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </main>
        );
    }

    // ── Tela de edição ────────────────────────────────────────────────────────
    if (isEditing) {
        return (
            <main style={{ backgroundColor: '#000', minHeight: '100vh', color: '#fff', paddingBottom: '120px', paddingTop: '64px', display: 'block', overflow: 'visible', maxWidth: 430, margin: '0 auto' }}>
                {/* Header */}
                <div style={{ position: 'sticky', top: 0, zIndex: 100, backgroundColor: '#000', borderBottom: '1px solid #1c1c1e' }}>
                    <div style={{ display: 'flex', alignItems: 'center', padding: '12px 20px' }}>
                        <button onClick={() => setIsEditing(false)} aria-label="Voltar" style={{ background: 'none', border: 'none', color: '#1786ff', cursor: 'pointer', padding: '4px' }}>
                            <ChevronLeft size={28} />
                        </button>
                        <h1 style={{ flex: 1, textAlign: 'center', fontSize: '18px', fontWeight: '800', marginRight: '28px' }}>Editar perfil</h1>
                    </div>

                    {/* Tabs */}
                    <div style={{ display: 'flex', padding: '0 20px' }}>
                        {(['edit', 'preview'] as const).map(tab => (
                            <button
                                key={tab}
                                onClick={() => setActiveTab(tab)}
                                style={{
                                    flex: 1, padding: '12px', border: 'none', background: 'none',
                                    color: activeTab === tab ? '#fff' : '#8e8e93',
                                    fontWeight: '800', fontSize: '14px',
                                    borderBottom: activeTab === tab ? '2px solid #1786ff' : '2px solid transparent',
                                    cursor: 'pointer', transition: 'all 0.2s'
                                }}>
                                {tab === 'edit' ? 'Editar' : 'Visualizar'}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ padding: '0 20px' }}>
                    {activeTab === 'edit' ? (
                        <>
                            {/* Fotos */}
                            <SectionHeader title="Fotos" badge={`${fotos.length}/6`} />
                            <p style={{ color: '#8e8e93', fontSize: 13, margin: '0 0 12px' }}>
                                A primeira foto é a capa. Toque em outra para promovê-la.
                            </p>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                                {photos.map((photo, index) => (
                                    <div
                                        key={index}
                                        onClick={() => photo && index > 0 && definirCapa(index)}
                                        style={{
                                            position: 'relative',
                                            aspectRatio: '3/4',
                                            borderRadius: 14,
                                            background: '#141416',
                                            overflow: 'hidden',
                                            border: photo ? '1px solid rgba(255,255,255,0.08)' : '2px dashed rgba(255,255,255,0.12)',
                                            cursor: photo && index > 0 ? 'pointer' : 'default',
                                        }}
                                    >
                                        {photo ? (
                                            <>
                                                <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                                {index === 0 && (
                                                    <span style={{ position: 'absolute', top: 6, left: 6, display: 'flex', alignItems: 'center', gap: 3, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)', color: '#d4af37', fontSize: 9, fontWeight: 900, letterSpacing: '0.06em', padding: '3px 7px', borderRadius: 6 }}>
                                                        <Star size={9} fill="#d4af37" /> CAPA
                                                    </span>
                                                )}
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); removePhoto(index); }}
                                                    aria-label="Remover foto"
                                                    style={{ position: 'absolute', bottom: 5, right: 5, background: 'rgba(0,0,0,0.75)', border: 'none', borderRadius: '50%', padding: '5px', color: '#fff', cursor: 'pointer', display: 'flex' }}
                                                >
                                                    <X size={13} strokeWidth={3} />
                                                </button>
                                            </>
                                        ) : (
                                            <button onClick={handleAddPhoto} style={{ width: '100%', height: '100%', background: 'none', border: 'none', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#8e8e93' }}>
                                                <div style={{ width: '30px', height: '30px', borderRadius: '50%', background: 'linear-gradient(45deg,#1786ff,#00c2ff)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                                                    <Plus size={17} strokeWidth={3} />
                                                </div>
                                                <span style={{ fontSize: 10, fontWeight: 700 }}>Adicionar</span>
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Básico */}
                            <SectionHeader title="Informações básicas" />
                            <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: 10 }}>
                                <Field label="Nome">
                                    <input
                                        value={profileData.name}
                                        onChange={(e) => updateField('name', e.target.value)}
                                        placeholder="Como quer ser chamado"
                                        style={campo}
                                    />
                                </Field>
                                <Field label="Idade">
                                    <input
                                        type="number"
                                        value={profileData.age}
                                        onChange={(e) => updateField('age', e.target.value === '' ? '' : parseInt(e.target.value))}
                                        min={18}
                                        max={100}
                                        style={campo}
                                    />
                                </Field>
                            </div>

                            <Field label="Cidade onde vive">
                                <input
                                    value={profileData.city}
                                    onChange={(e) => updateField('city', e.target.value)}
                                    placeholder="Sua cidade"
                                    style={campo}
                                />
                            </Field>

                            {/* Sobre mim */}
                            <SectionHeader title="Sobre mim" />
                            <div style={{ position: 'relative' }}>
                                <textarea
                                    value={profileData.bio}
                                    onChange={(e) => updateField('bio', e.target.value)}
                                    maxLength={500}
                                    placeholder="Escreva algo sobre você..."
                                    style={{ ...campo, minHeight: 120, lineHeight: 1.6, resize: 'none', paddingBottom: 28 }}
                                />
                                <span style={{ position: 'absolute', bottom: 10, right: 14, color: '#636366', fontSize: 11 }}>{profileData.bio.length}/500</span>
                            </div>

                            <div style={{ marginTop: 14 }}>
                                <Field label="Interesses" hint="Separe por vírgula">
                                    <input
                                        value={profileData.interests}
                                        onChange={(e) => updateField('interests', e.target.value)}
                                        placeholder="ex: Música, Viagens, Esportes"
                                        style={campo}
                                    />
                                </Field>
                            </div>

                            {/* Intenção */}
                            <SectionHeader title="Tô procurando" />
                            <Chips options={INTENCOES} value={profileData.intention} onChange={(v) => updateField('intention', v)} />

                            {/* Identidade */}
                            <SectionHeader title="Sou" />
                            <Chips options={['Homem', 'Mulher']} value={profileData.gender} onChange={(v) => updateField('gender', v)} />

                            <div style={{ marginTop: 14 }}>
                                <Field label="Orientação sexual">
                                    <input
                                        value={profileData.orientation}
                                        onChange={(e) => updateField('orientation', e.target.value)}
                                        placeholder="Sua orientação"
                                        style={campo}
                                    />
                                </Field>
                            </div>

                            {/* Preferência */}
                            <SectionHeader title="Quero ver no deck" />
                            <PreferenciaChips profileData={profileData} updateField={updateField} />

                            {/* Mais sobre mim */}
                            <SectionHeader title="Mais sobre mim" />
                            <div style={cartao}>
                                <EditableListItem icon={Moon} label="Signo" field="sign" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={GraduationCap} label="Formação" field="education" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={Baby} label="Família" field="family" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={MessageCircle} label="Comunicação" field="communication" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={Heart} label="Linguagem do amor" field="loveLanguage" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={Music} label="Estilo musical" field="musicalStyle" profileData={profileData} updateField={updateField} />
                            </div>

                            {/* Estilo de vida */}
                            <SectionHeader title="Estilo de vida" />
                            <div style={cartao}>
                                <EditableListItem icon={Dog} label="Pets" field="pets" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={Wine} label="Bebida" field="drink" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={Cigarette} label="Você fuma?" field="smoke" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={Dumbbell} label="Atividade física" field="exercise" profileData={profileData} updateField={updateField} />
                                <EditableListItem icon={AtSign} label="Redes sociais" field="social" profileData={profileData} updateField={updateField} />
                            </div>
                        </>
                    ) : (
                        /* Preview Mode */
                        <div style={{ marginTop: '18px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                            <div style={{ position: 'relative', width: '100%', aspectRatio: '4/5', borderRadius: '20px', overflow: 'hidden', backgroundColor: '#1c1c1e' }}>
                                {fotoPrincipal && <img src={fotoPrincipal} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '24px', background: 'linear-gradient(to top, rgba(0,0,0,0.9), transparent)' }}>
                                    <h1 style={{ fontSize: '28px', fontWeight: '900', color: '#fff', margin: '0 0 4px' }}>{profileData.name || 'Sem nome'}{!profileData.hideAge ? `, ${profileData.age}` : ''}</h1>
                                    {!profileData.hideCity && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#ddd', fontSize: '14px' }}>
                                            <MapPin size={14} />
                                            <span>{profileData.city}</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div style={{ padding: '0 4px' }}>
                                {profileData.bio && (
                                    <>
                                        <h3 style={{ fontSize: '17px', fontWeight: '800', marginBottom: '8px' }}>Sobre mim</h3>
                                        <p style={{ fontSize: '14px', color: '#ccc', lineHeight: '1.6', marginBottom: '20px' }}>{profileData.bio}</p>
                                    </>
                                )}

                                {profileData.interests && (
                                    <>
                                        <h3 style={{ fontSize: '17px', fontWeight: '800', marginBottom: '10px' }}>Interesses</h3>
                                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                            {profileData.interests.split(',').map((tag, i) => tag.trim() && (
                                                <span key={i} style={{ padding: '6px 14px', borderRadius: '100px', border: '1px solid #1786ff', color: '#1786ff', fontSize: '13px', fontWeight: '700' }}>
                                                    {tag.trim()}
                                                </span>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <input type="file" ref={fileInputRef} style={{ display: 'none' }} accept="image/*" onChange={handleFileChange} />

                {/* Botão Salvar */}
                <div style={{ position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', zIndex: 101, width: '100%', maxWidth: '430px', padding: '0 20px', boxSizing: 'border-box' }}>
                    <button
                        onClick={handleSave}
                        disabled={isSaving}
                        style={{
                            width: '100%', padding: '16px', borderRadius: '100px', border: 'none',
                            background: saveSuccess
                                ? 'linear-gradient(45deg,#21d07c,#00b360)'
                                : 'linear-gradient(45deg,#1786ff,#00c2ff)',
                            color: '#fff', fontWeight: '900', fontSize: '16px',
                            boxShadow: saveSuccess
                                ? '0 10px 30px rgba(33,208,124,0.4)'
                                : '0 10px 30px rgba(23, 134, 255, 0.4)',
                            textTransform: 'uppercase', cursor: isSaving ? 'not-allowed' : 'pointer',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                            opacity: isSaving ? 0.85 : 1, transition: 'background 0.3s, box-shadow 0.3s'
                        }}>
                        {isSaving
                            ? <><Loader size={18} style={{ animation: 'spin 0.8s linear infinite' }} /> Salvando...</>
                            : saveSuccess
                                ? <><CheckCircle size={18} /> Salvo com sucesso!</>
                                : 'Salvar alterações'}
                    </button>
                </div>

                <style>{`@keyframes spin { to { transform: rotate(360deg); } } textarea::-webkit-scrollbar { display: none; } input:focus, textarea:focus { color: #fff !important; border-color: rgba(23,134,255,0.6); }`}</style>
            </main>
        );
    }

    // ── Tela de perfil (visualização) ─────────────────────────────────────────
    return (
        <main style={{ backgroundColor: '#000', minHeight: '100vh', color: '#fff', paddingTop: '64px', paddingBottom: '110px', display: 'block', overflow: 'visible' }}>
            <div style={{ width: '100%', maxWidth: '430px', margin: '0 auto', padding: '12px 16px' }}>

                {/* Foto de perfil (círculo centralizado, como era antes) */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 8 }}>
                    <div style={{ position: 'relative', marginBottom: 16 }}>
                        <div
                            style={{
                                width: 180,
                                height: 180,
                                borderRadius: '50%',
                                background: '#1c1c1e',
                                padding: 4,
                                border: '2px solid rgba(255,255,255,0.1)',
                                boxSizing: 'border-box',
                            }}
                        >
                            <div style={{ width: '100%', height: '100%', borderRadius: '50%', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {fotoPrincipal ? (
                                    // preenche o círculo; o enquadramento puxa para cima
                                    // (25% do topo) para não cortar o rosto
                                    <img
                                        src={fotoPrincipal}
                                        alt="Sua foto"
                                        style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', display: 'block' }}
                                    />
                                ) : (
                                    <button
                                        onClick={abrirMidia}
                                        style={{ width: '100%', height: '100%', background: 'none', border: 'none', color: '#8e8e93', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                    >
                                        <Camera size={28} />
                                    </button>
                                )}
                            </div>
                        </div>

                        <button
                            onClick={abrirMidia}
                            aria-label="Trocar foto"
                            style={{ position: 'absolute', bottom: 4, right: 4, width: 40, height: 40, background: '#fff', border: 'none', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#000', boxShadow: '0 4px 12px rgba(0,0,0,0.5)', cursor: 'pointer' }}
                        >
                            <Camera size={18} />
                        </button>
                    </div>

                    <h2 style={{ fontSize: 26, fontWeight: 900, margin: '0 0 4px', textAlign: 'center' }}>
                        {profileData.name || 'Seu perfil'}{!profileData.hideAge ? `, ${profileData.age}` : ''}
                    </h2>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#8e8e93', fontSize: 14, marginBottom: 16 }}>
                        <MapPin size={14} color="#21d07c" />
                        <span>{!profileData.hideCity ? (profileData.city || 'Sem cidade') : 'Cidade oculta'}</span>
                    </div>
                </div>

                {/* Bio resumida */}
                {profileData.bio && (
                    <p style={{ color: '#a1a1aa', fontSize: 14, lineHeight: 1.55, margin: '0 2px', textAlign: 'center' }}>
                        {profileData.bio.length > 140 ? `${profileData.bio.slice(0, 140)}...` : profileData.bio}
                    </p>
                )}

                {/* Ações — mesmo estilo e mesma largura para os dois botões */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 18 }}>
                    <button
                        onClick={() => { setIsEditing(true); setActiveTab('edit'); }}
                        style={listaBotao}
                    >
                        <Edit3 size={16} /> Editar
                    </button>
                    <button onClick={() => setAjustesAberto(true)} style={listaBotao}>
                        <SettingsIcon size={16} /> Ajustes
                    </button>
                </div>
            </div>

            <BottomNav />

            {/* Folha de ajustes: privacidade do perfil e filtro do deck */}
            {ajustesAberto && (
                <div
                    onClick={() => setAjustesAberto(false)}
                    style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 9998, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{ width: '100%', maxWidth: 430, background: '#141416', borderTopLeftRadius: 24, borderTopRightRadius: 24, border: '1px solid rgba(255,255,255,0.08)', borderBottom: 'none', padding: '20px 20px 28px' }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                            <h3 style={{ fontSize: 18, fontWeight: 900, margin: 0 }}>Ajustes</h3>
                            <button onClick={() => setAjustesAberto(false)} aria-label="Fechar" style={{ background: 'none', border: 'none', color: '#8e8e93', cursor: 'pointer' }}>
                                <X size={20} />
                            </button>
                        </div>
                        <p style={{ color: '#8e8e93', fontSize: 12, margin: '0 0 6px' }}>
                            Privacidade do perfil e quem você quer ver no deck.
                        </p>

                        <ControlToggle label="Ocultar minha idade" field="hideAge" profileData={profileData} updateField={updateField} />
                        <ControlToggle label="Ocultar minha cidade" field="hideCity" profileData={profileData} updateField={updateField} />

                        <div style={{ marginTop: 16 }}>
                            <span style={rotulo}>Quero ver no deck</span>
                            <PreferenciaChips profileData={profileData} updateField={updateField} />
                        </div>

                        <button
                            onClick={salvarAjustes}
                            style={{ marginTop: 20, width: '100%', padding: '15px', borderRadius: 100, border: 'none', background: 'linear-gradient(45deg,#1786ff,#00c2ff)', color: '#fff', fontWeight: 900, fontSize: 15, cursor: 'pointer' }}
                        >
                            {avisoAjustes || 'Salvar ajustes'}
                        </button>
                    </div>
                </div>
            )}

            <style>{`
                button { transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275); }
                button:active { transform: scale(0.96); }
                @keyframes spin { to { transform: rotate(360deg); } }
            `}</style>
        </main>
    );
}
