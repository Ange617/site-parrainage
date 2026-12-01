import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Users,
    UserCheck,
    GraduationCap,
    AlertTriangle,
    CheckCircle2,
    Lock,
    Globe,
    Camera,
    Calendar,
    Award,
    RefreshCw,
    Shuffle,
} from 'lucide-react';
import AdminLayout from '../components/AdminLayout';

const TIRAGE_LABELS = {
    non_effectue: {
        label: 'Non effectué',
        badge: 'bg-slate-100 text-slate-700 border-slate-300',
        desc: 'Aucune attribution générée pour le moment.',
    },
    brouillon: {
        label: 'Généré (à vérifier)',
        badge: 'bg-amber-50 text-amber-800 border-amber-300',
        desc: 'Les binômes peuvent encore être ajustés avant verrouillage.',
    },
    verrouille: {
        label: 'Verrouillé',
        badge: 'bg-emerald-50 text-emerald-800 border-emerald-300',
        desc: 'Tirage confirmé et protégé contre tout recalcul involontaire.',
    },
};

export default function AdminDashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const fetchStats = useCallback(async () => {
        setLoading(true);
        setError('');
        const token = localStorage.getItem('gid_admin_token');

        try {
            const response = await fetch('http://localhost:5000/api/admin/dashboard', {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            if (response.status === 401) {
                localStorage.removeItem('gid_admin_token');
                localStorage.removeItem('gid_admin_user');
                navigate('/admin/login');
                return;
            }

            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.message || 'Erreur lors du chargement des statistiques.');
            }

            setData(json);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        fetchStats();
    }, [fetchStats]);

    const tirageInfo = data ? TIRAGE_LABELS[data.statut.statut_tirage] : null;

    return (
        <AdminLayout
            title="Tableau de bord"
            subtitle="Vue synthétique du programme de parrainage académique 2026–2027"
        >
            {/* Barre d'action supérieure */}
            <div className="flex justify-end mb-6">
                <button
                    onClick={fetchStats}
                    disabled={loading}
                    className="px-3.5 py-2 bg-white hover:bg-slate-50 text-gid-blue border border-slate-300 rounded-lg text-sm font-medium flex items-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    Actualiser
                </button>
            </div>

            {error && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {loading && !data ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="h-32 bg-white rounded-xl border border-slate-200 animate-pulse" />
                    ))}
                </div>
            ) : (
                data && (
                    <div className="space-y-6">
                        {/* 1. Cartes principales d'effectifs */}
                        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                            <StatCard
                                label="Total participants"
                                value={data.effectifs.total}
                                sublabel="Inscrits en base"
                                icon={Users}
                                accent="blue"
                            />
                            <StatCard
                                label="Niveau 1 (Filleuls)"
                                value={data.effectifs.niveau1}
                                sublabel={`${data.parrainage.filleulsAssignes} assigné(s)`}
                                icon={GraduationCap}
                                accent="gold"
                            />
                            <StatCard
                                label="Niveau 2 (Parrains)"
                                value={data.effectifs.niveau2}
                                sublabel="Avec spécialité requise"
                                icon={Award}
                                accent="blue"
                            />
                            <StatCard
                                label="Dossiers validés"
                                value={data.qualite.valides}
                                sublabel={`${data.qualite.incomplets} dossier(s) incomplet(s)`}
                                icon={UserCheck}
                                accent="emerald"
                            />
                        </section>

                        {/* 2. Alerte sur la règle d'équilibre des effectifs (R02) */}
                        <section>
                            {data.effectifs.total === 0 ? (
                                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-gid-blue text-sm flex items-center gap-3">
                                    <Users className="w-5 h-5 text-gid-blue shrink-0" />
                                    <p>
                                        Aucun participant n’est encore enregistré. Les indicateurs se mettront à jour
                                        dès les premiers ajouts ou imports CSV.
                                    </p>
                                </div>
                            ) : data.effectifs.equilibreValide ? (
                                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-3">
                                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                                    <p>
                                        <strong>Équilibre conforme :</strong> il y a au moins autant de filleuls (
                                        {data.effectifs.niveau1}) que de parrains ({data.effectifs.niveau2}). Chaque
                                        parrain pourra recevoir au moins un filleul.
                                    </p>
                                </div>
                            ) : (
                                <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-center gap-3">
                                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                                    <p>
                                        <strong>Attention à l’équilibre :</strong> le tirage exige au moins un parrain
                                        et au moins autant de Niveau 1 ({data.effectifs.niveau1}) que de Niveau 2 (
                                        {data.effectifs.niveau2}).
                                    </p>
                                </div>
                            )}
                        </section>

                        {/* 3. Qualité des données & État du programme */}
                        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Panneau Qualité des données */}
                            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                                    <h3 className="font-bold text-gid-blue">Contrôle qualité des données</h3>
                                    <span
                                        className={`text-xs font-semibold px-2.5 py-1 rounded-full ${data.qualite.incomplets === 0
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-amber-50 text-amber-800'
                                            }`}
                                    >
                                        {data.qualite.incomplets === 0
                                            ? 'Aucune anomalie'
                                            : `${data.qualite.incomplets} dossier(s) à compléter`}
                                    </span>
                                </div>

                                <div className="p-6 space-y-4">
                                    <QualityRow
                                        icon={Camera}
                                        label="Photos de profil manquantes"
                                        count={data.qualite.sansPhoto}
                                    />
                                    <QualityRow
                                        icon={Calendar}
                                        label="Dates de naissance manquantes"
                                        count={data.qualite.sansDateNaissance}
                                    />
                                    <QualityRow
                                        icon={Award}
                                        label="Spécialités manquantes (Niveau 2)"
                                        count={data.qualite.n2SansSpecialite}
                                    />
                                </div>
                            </div>

                            {/* Panneau État du tirage et de la confidentialité */}
                            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                                <div className="px-6 py-4 border-b border-slate-100">
                                    <h3 className="font-bold text-gid-blue">État du parrainage & confidentialité</h3>
                                </div>

                                <div className="p-6 space-y-5">
                                    {/* Statut du tirage */}
                                    <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
                                        <div className="flex items-start gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-gid-blue/5 text-gid-blue flex items-center justify-center shrink-0">
                                                <Shuffle className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-gid-blue">Statut du tirage au sort</p>
                                                <p className="text-xs text-slate-500 mt-0.5">{tirageInfo.desc}</p>
                                            </div>
                                        </div>
                                        <span
                                            className={`text-xs font-semibold px-3 py-1 rounded-full border shrink-0 ${tirageInfo.badge}`}
                                        >
                                            {tirageInfo.label}
                                        </span>
                                    </div>

                                    {/* Statut de publication */}
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex items-start gap-3">
                                            <div
                                                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${data.statut.resultats_publies
                                                        ? 'bg-emerald-50 text-emerald-700'
                                                        : 'bg-gid-gold/15 text-gid-blue'
                                                    }`}
                                            >
                                                {data.statut.resultats_publies ? (
                                                    <Globe className="w-5 h-5" />
                                                ) : (
                                                    <Lock className="w-5 h-5" />
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-gid-blue">Visibilité publique</p>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {data.statut.resultats_publies
                                                        ? 'Les profils et binômes sont consultables par les visiteurs.'
                                                        : 'Verrouillé avant la cérémonie : aucun profil n’est exposé.'}
                                                </p>
                                            </div>
                                        </div>
                                        <span
                                            className={`text-xs font-semibold px-3 py-1 rounded-full border shrink-0 ${data.statut.resultats_publies
                                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                    : 'bg-gid-blue text-gid-gold border-gid-blue'
                                                }`}
                                        >
                                            {data.statut.resultats_publies ? 'Publié' : 'Confidentiel'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </section>
                    </div>
                )
            )}
        </AdminLayout>
    );
}

function StatCard({ label, value, sublabel, icon: Icon, accent }) {
    const accentStyles = {
        blue: 'bg-gid-blue text-gid-gold',
        gold: 'bg-gid-gold/20 text-gid-blue border border-gid-gold',
        emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex items-start justify-between">
            <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <p className="text-3xl font-bold text-gid-blue mt-2">{value}</p>
                <p className="text-xs text-slate-500 mt-1">{sublabel}</p>
            </div>
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${accentStyles[accent]}`}>
                <Icon className="w-5 h-5" />
            </div>
        </div>
    );
}

function QualityRow({ icon: Icon, label, count }) {
    const hasIssue = count > 0;
    return (
        <div className="flex items-center justify-between py-2.5 px-3.5 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center gap-3">
                <Icon className={`w-4 h-4 ${hasIssue ? 'text-amber-600' : 'text-slate-400'}`} />
                <span className="text-sm text-slate-700">{label}</span>
            </div>
            <span
                className={`text-sm font-bold px-2.5 py-0.5 rounded-md ${hasIssue ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                    }`}
            >
                {count}
            </span>
        </div>
    );
}