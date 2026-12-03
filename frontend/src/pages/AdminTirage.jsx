import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Shuffle,
    Lock,
    Unlock,
    AlertTriangle,
    CheckCircle2,
    Search,
    ArrowLeftRight,
    User,
    Users,
    Award,
    GraduationCap,
    RefreshCw,
    X,
    UserPlus,
    Trash2,
} from 'lucide-react';
import AdminLayout from '../components/AdminLayout';

const API_URL = 'http://localhost:5000';

const STATUT_BADGES = {
    non_effectue: {
        label: 'Non effectué',
        style: 'bg-slate-100 text-slate-700 border-slate-300',
    },
    brouillon: {
        label: 'Brouillon (modifiable)',
        style: 'bg-amber-50 text-amber-800 border-amber-300',
    },
    verrouille: {
        label: 'Verrouillé (prêt pour la cérémonie)',
        style: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    },
};

export default function AdminTirage() {
    const navigate = useNavigate();
    const token = localStorage.getItem('gid_admin_token');

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busyAction, setBusyAction] = useState(false);
    const [error, setError] = useState('');
    const [feedback, setFeedback] = useState('');
    const [search, setSearch] = useState('');

    // État de la modale de correction manuelle (Déplacer / Échanger)
    const [modalTarget, setModalTarget] = useState(null); // { filleul, currentParrain, currentCount }
    const [modalMode, setModalMode] = useState('echanger'); // 'echanger' | 'deplacer'
    const [selectedParrainId, setSelectedParrainId] = useState('');
    const [selectedOtherFilleulId, setSelectedOtherFilleulId] = useState('');
    const [modalError, setModalError] = useState('');
    const [savingAdjustment, setSavingAdjustment] = useState(false);

    const getPhotoUrl = (filename) => {
        if (!filename) return null;
        return `${API_URL}/api/photos/${encodeURIComponent(filename)}?token=${encodeURIComponent(token || '')}`;
    };

    const handleUnauthorized = useCallback(() => {
        localStorage.removeItem('gid_admin_token');
        localStorage.removeItem('gid_admin_user');
        navigate('/admin/login');
    }, [navigate]);

    const showFeedback = (msg) => {
        setFeedback(msg);
        setTimeout(() => setFeedback(''), 5000);
    };

    // Charger l'état complet du tirage et des binômes
    const fetchTirage = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/admin/tirage`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.message || 'Impossible de charger les données du tirage.');
            }

            setData(json);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [token, handleUnauthorized]);

    useEffect(() => {
        fetchTirage();
    }, [fetchTirage]);

    // Exécuter ou relancer le tirage au sort
    const handleExecuterTirage = async () => {
        const isRelance = data?.statut?.statut_tirage === 'brouillon';
        const message = isRelance
            ? 'Relancer un nouveau tirage au sort ? Toutes les attributions actuelles du brouillon seront remplacées.'
            : 'Lancer le tirage au sort aléatoire et équilibré pour tous les participants validés ?';

        if (!window.confirm(message)) return;

        setBusyAction(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/admin/tirage/executer`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.message || 'Échec lors du tirage au sort.');
            }

            showFeedback(json.message);
            await fetchTirage();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusyAction(false);
        }
    };

    // Verrouiller ou déverrouiller le tirage
    const handleToggleLock = async (verrouiller) => {
        const message = verrouiller
            ? 'Verrouiller ce tirage ? Le bouton de recalcul sera bloqué pour protéger les binômes avant la cérémonie (les corrections manuelles resteront possibles).'
            : 'Déverrouiller le tirage ? Il redeviendra possible de relancer un nouveau tirage au sort.';

        if (!window.confirm(message)) return;

        setBusyAction(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/admin/tirage/verrouiller`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ verrouiller }),
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.message || 'Impossible de modifier le verrouillage.');
            }

            showFeedback(json.message);
            await fetchTirage();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusyAction(false);
        }
    };

    // Effacer complètement le tirage en brouillon
    const handleEffacerTirage = async () => {
        const confirmed = window.confirm(
            'Effacer entièrement ce tirage ? Toutes les associations parrain–filleul actuelles seront supprimées (vos participants resteront intacts).'
        );
        if (!confirmed) return;

        setBusyAction(true);
        setError('');
        try {
            const response = await fetch(`${API_URL}/api/admin/tirage`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.message || 'Impossible d’effacer le tirage.');
            }

            showFeedback(json.message);
            await fetchTirage();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusyAction(false);
        }
    };

    // Ouvrir la modale de correction pour un filleul (assigné ou non)
    const openAdjustmentModal = (filleul, currentParrain = null, currentCount = 0) => {
        setModalTarget({ filleul, currentParrain, currentCount });
        setModalError('');
        setSelectedParrainId('');
        setSelectedOtherFilleulId('');

        // Si le filleul n'a pas encore de parrain, ou si son parrain a > 1 filleul, le déplacement simple est possible
        if (!currentParrain) {
            setModalMode('deplacer');
        } else if (currentCount <= 1) {
            setModalMode('echanger');
        } else {
            setModalMode('deplacer');
        }
    };

    const closeAdjustmentModal = () => {
        setModalTarget(null);
        setModalError('');
    };

    // Soumettre la réaffectation ou l'échange
    const handleSaveAdjustment = async (e) => {
        e.preventDefault();
        if (!modalTarget) return;

        setSavingAdjustment(true);
        setModalError('');

        const isSwap = modalMode === 'echanger';
        const endpoint = isSwap
            ? `${API_URL}/api/admin/tirage/echanger`
            : `${API_URL}/api/admin/tirage/reassigner`;
        const body = isSwap
            ? {
                filleul_a_id: modalTarget.filleul.id,
                filleul_b_id: Number(selectedOtherFilleulId),
            }
            : {
                filleul_id: modalTarget.filleul.id,
                nouveau_parrain_id: Number(selectedParrainId),
            };

        try {
            const response = await fetch(endpoint, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const json = await response.json();
            if (!response.ok) {
                throw new Error(json.message || 'Ajustement impossible.');
            }

            closeAdjustmentModal();
            showFeedback(json.message);
            await fetchTirage();
        } catch (err) {
            setModalError(err.message);
        } finally {
            setSavingAdjustment(false);
        }
    };

    // Liste de tous les filleuls assignés à un AUTRE parrain (pour le mode Échanger)
    const swappableFilleuls = useMemo(() => {
        if (!data || !modalTarget?.currentParrain) return [];
        const list = [];
        for (const b of data.binomes) {
            if (b.parrain.id === modalTarget.currentParrain.id) continue;
            for (const f of b.filleuls) {
                list.push({
                    ...f,
                    parrainNom: `${b.parrain.nom.toUpperCase()} ${b.parrain.prenom}`,
                });
            }
        }
        return list;
    }, [data, modalTarget]);

    // Filtrage visuel des binômes par nom, prénom ou spécialité
    const filteredBinomes = useMemo(() => {
        if (!data) return [];
        const q = search.trim().toLowerCase();
        if (!q) return data.binomes;

        return data.binomes.filter((b) => {
            const parrainMatch =
                b.parrain.nom.toLowerCase().includes(q) ||
                b.parrain.prenom.toLowerCase().includes(q) ||
                (b.parrain.specialite || '').toLowerCase().includes(q);

            const filleulMatch = b.filleuls.some(
                (f) => f.nom.toLowerCase().includes(q) || f.prenom.toLowerCase().includes(q)
            );

            return parrainMatch || filleulMatch;
        });
    }, [data, search]);

    const statutKey = data?.statut?.statut_tirage || 'non_effectue';
    const statutBadge = STATUT_BADGES[statutKey] || STATUT_BADGES.non_effectue;
    const isLocked = statutKey === 'verrouille';
    const isPublished = data?.statut?.resultats_publies === true;
    const hasUnvalidated =
        data && (data.resume.nonValidesN1 > 0 || data.resume.nonValidesN2 > 0);
    const canMoveCurrentTarget =
        modalTarget && (!modalTarget.currentParrain || modalTarget.currentCount > 1);

    return (
        <AdminLayout
            title="Tirage au sort & Binômes"
            subtitle="Générez la répartition équilibrée avant la cérémonie, ajustez si besoin et verrouillez les résultats"
        >
            {/* Messages de retour */}
            {feedback && (
                <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>{feedback}</span>
                </div>
            )}

            {error && (
                <div className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2.5">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {loading && !data ? (
                <div className="space-y-4">
                    <div className="h-32 bg-white rounded-xl border border-slate-200 animate-pulse" />
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="h-44 bg-white rounded-xl border border-slate-200 animate-pulse" />
                        <div className="h-44 bg-white rounded-xl border border-slate-200 animate-pulse" />
                    </div>
                </div>
            ) : (
                data && (
                    <div className="space-y-6">
                        {/* 1. PANNEAU DE CONTRÔLE DU TIRAGE */}
                        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                                <div className="space-y-1">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <h3 className="text-lg font-bold text-gid-blue">
                                            Pilotage du tirage — Édition {data.statut.edition}
                                        </h3>
                                        <span
                                            className={`text-xs font-semibold px-3 py-1 rounded-full border ${statutBadge.style}`}
                                        >
                                            {statutBadge.label}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        Chaque parrain (Niveau 2) reçoit au moins un filleul (Niveau 1), et le surplus
                                        est réparti équitablement. Les ajustements manuels restent possibles même après
                                        verrouillage.
                                    </p>
                                </div>

                                {/* Boutons d'actions principales */}
                                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={fetchTirage}
                                        disabled={loading}
                                        title="Actualiser"
                                        className="p-2.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
                                    >
                                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                    </button>

                                    {!isLocked && (
                                        <button
                                            type="button"
                                            onClick={handleExecuterTirage}
                                            disabled={busyAction || !data.resume.peutTirer || isPublished}
                                            className="px-4 py-2.5 rounded-lg bg-gid-blue hover:bg-gid-blue-light text-white text-sm font-semibold border-b-2 border-gid-gold flex items-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            <Shuffle className="w-4 h-4 text-gid-gold" />
                                            {statutKey === 'non_effectue'
                                                ? 'Lancer le tirage au sort'
                                                : 'Relancer le tirage'}
                                        </button>
                                    )}

                                    {statutKey === 'brouillon' && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => handleToggleLock(true)}
                                                disabled={busyAction}
                                                className="px-4 py-2.5 rounded-lg bg-gid-gold hover:bg-gid-gold-hover text-gid-blue text-sm font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                                            >
                                                <Lock className="w-4 h-4" />
                                                Verrouiller le tirage
                                            </button>

                                            <button
                                                type="button"
                                                onClick={handleEffacerTirage}
                                                disabled={busyAction}
                                                className="px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                Effacer le tirage
                                            </button>
                                        </>
                                    )}

                                    {isLocked && !isPublished && (
                                        <button
                                            type="button"
                                            onClick={() => handleToggleLock(false)}
                                            disabled={busyAction}
                                            className="px-4 py-2.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-sm font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                                        >
                                            <Unlock className="w-4 h-4" />
                                            Déverrouiller
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Compteurs des participants validés */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <MiniCounter
                                    icon={Award}
                                    label="Parrains validés (N2)"
                                    value={data.resume.validesN2}
                                    accent="blue"
                                />
                                <MiniCounter
                                    icon={GraduationCap}
                                    label="Filleuls validés (N1)"
                                    value={data.resume.validesN1}
                                    accent="gold"
                                />
                                <MiniCounter
                                    icon={Users}
                                    label="Filleuls assignés"
                                    value={`${data.resume.filleulsAssignes} / ${data.resume.validesN1}`}
                                    accent="emerald"
                                />
                                <MiniCounter
                                    icon={AlertTriangle}
                                    label="Dossiers en attente"
                                    value={data.resume.nonValidesN1 + data.resume.nonValidesN2}
                                    accent={hasUnvalidated ? 'amber' : 'slate'}
                                />
                            </div>

                            {/* Alertes métier */}
                            <div className="space-y-2.5">
                                {!data.resume.peutTirer && (
                                    <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-3">
                                        <AlertTriangle className="w-4 h-4 shrink-0" />
                                        <span>
                                            <strong>Tirage bloqué :</strong> il faut au moins 1 parrain validé et au moins
                                            autant de filleuls validés ({data.resume.validesN1}) que de parrains validés (
                                            {data.resume.validesN2}).
                                        </span>
                                    </div>
                                )}

                                {hasUnvalidated && (
                                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                            <span>
                                                <strong>Dossiers non validés exclus du tirage :</strong>{' '}
                                                {data.resume.nonValidesN1} Niveau 1 et {data.resume.nonValidesN2} Niveau 2
                                                sont encore « À valider ».
                                            </span>
                                        </div>
                                        <Link
                                            to="/admin/participants"
                                            className="font-bold text-gid-blue underline shrink-0"
                                        >
                                            Valider dans Participants →
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* 2. FILLEULS VALIDÉS SANS PARRAIN (si ajoutés/validés après le tirage) */}
                        {statutKey !== 'non_effectue' && data.filleulsNonAssignes.length > 0 && (
                            <section className="bg-amber-50 border border-amber-300 rounded-2xl p-5 space-y-3">
                                <div className="flex items-center gap-2 text-amber-950 font-bold text-sm">
                                    <UserPlus className="w-4 h-4 text-amber-700" />
                                    {data.filleulsNonAssignes.length} filleul(s) validé(s) sans parrain assigné
                                </div>
                                <p className="text-xs text-amber-900">
                                    Assignez manuellement un parrain à ces filleuls ou relancez le tirage (si non
                                    verrouillé) avant de valider définitivement.
                                </p>
                                <div className="flex flex-wrap gap-2.5 pt-1">
                                    {data.filleulsNonAssignes.map((f) => (
                                        <div
                                            key={f.id}
                                            className="bg-white border border-amber-200 rounded-xl px-3.5 py-2 flex items-center gap-3 shadow-2xs"
                                        >
                                            <span className="text-sm font-semibold text-gid-blue">
                                                {f.nom.toUpperCase()} {f.prenom}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => openAdjustmentModal(f, null, 0)}
                                                className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-gid-blue text-gid-gold hover:bg-gid-blue-light cursor-pointer"
                                            >
                                                Attribuer un parrain
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* 3. LISTE DES BINÔMES (PARRAIN + FILLEULS) */}
                        {statutKey === 'non_effectue' ? (
                            <section className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-3">
                                <div className="w-14 h-14 mx-auto rounded-2xl bg-gid-blue/5 text-gid-blue flex items-center justify-center">
                                    <Shuffle className="w-7 h-7" />
                                </div>
                                <h4 className="text-lg font-bold text-gid-blue">
                                    Aucun tirage n’a encore été généré
                                </h4>
                                <p className="text-sm text-slate-500 max-w-md mx-auto">
                                    Assurez-vous que tous les participants sont marqués <strong>Validé</strong> dans
                                    l’onglet Participants, puis cliquez sur <strong>Lancer le tirage au sort</strong>.
                                </p>
                            </section>
                        ) : (
                            <section className="space-y-4">
                                {/* Barre de recherche rapide dans les binômes */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="relative flex-1 max-w-md">
                                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                                        <input
                                            type="text"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            placeholder="Rechercher un parrain, un filleul ou une spécialité..."
                                            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:border-gid-blue"
                                        />
                                    </div>
                                    <p className="text-xs font-medium text-slate-500">
                                        {filteredBinomes.length} groupe{filteredBinomes.length > 1 ? 's' : ''} de
                                        parrainage affiché{filteredBinomes.length > 1 ? 's' : ''}
                                    </p>
                                </div>

                                {/* Grille des cartes Parrain -> Filleul(s) */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                    {filteredBinomes.map(({ parrain, filleuls }) => (
                                        <div
                                            key={parrain.id}
                                            className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
                                        >
                                            {/* En-tête Parrain (Niveau 2) */}
                                            <div className="bg-gid-blue text-white px-5 py-4 border-b-2 border-gid-gold flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-3.5 min-w-0">
                                                    {parrain.photo_url ? (
                                                        <img
                                                            src={getPhotoUrl(parrain.photo_url)}
                                                            alt={`${parrain.prenom} ${parrain.nom}`}
                                                            className="w-12 h-12 rounded-full object-cover border-2 border-gid-gold shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="w-12 h-12 rounded-full bg-white/10 border border-gid-gold text-gid-gold flex items-center justify-center shrink-0">
                                                            <User className="w-6 h-6" />
                                                        </div>
                                                    )}
                                                    <div className="min-w-0">
                                                        <p className="text-[10px] uppercase tracking-widest text-gid-gold font-bold">
                                                            Parrain • Niveau 2
                                                        </p>
                                                        <p className="font-bold text-base truncate">
                                                            {parrain.nom.toUpperCase()} {parrain.prenom}
                                                        </p>
                                                        <p className="text-xs text-slate-300 truncate">
                                                            {parrain.specialite || 'Spécialité non renseignée'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-gid-gold text-gid-blue shrink-0">
                                                    {filleuls.length} filleul{filleuls.length > 1 ? 's' : ''}
                                                </span>
                                            </div>

                                            {/* Liste des Filleuls (Niveau 1 — aucune spécialité affichée) */}
                                            <div className="p-4 space-y-2.5 flex-1">
                                                {filleuls.length === 0 ? (
                                                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                                                        <AlertTriangle className="w-4 h-4 shrink-0" />
                                                        <span>Aucun filleul assigné à ce parrain (règle non respectée).</span>
                                                    </div>
                                                ) : (
                                                    filleuls.map((filleul) => (
                                                        <div
                                                            key={filleul.id}
                                                            className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
                                                        >
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                {filleul.photo_url ? (
                                                                    <img
                                                                        src={getPhotoUrl(filleul.photo_url)}
                                                                        alt={`${filleul.prenom} ${filleul.nom}`}
                                                                        className="w-10 h-10 rounded-full object-cover border border-slate-300 shrink-0"
                                                                    />
                                                                ) : (
                                                                    <div className="w-10 h-10 rounded-full bg-white border border-slate-300 text-slate-400 flex items-center justify-center shrink-0">
                                                                        <User className="w-5 h-5" />
                                                                    </div>
                                                                )}
                                                                <div className="min-w-0">
                                                                    <p className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                                                                        Filleul • Niveau 1
                                                                    </p>
                                                                    <p className="text-sm font-semibold text-gid-blue truncate">
                                                                        {filleul.nom.toUpperCase()} {filleul.prenom}
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openAdjustmentModal(filleul, parrain, filleuls.length)
                                                                }
                                                                title="Modifier cette attribution"
                                                                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-gid-blue hover:text-white border border-slate-300 text-xs font-semibold text-gid-blue flex items-center gap-1.5 transition cursor-pointer shrink-0"
                                                            >
                                                                <ArrowLeftRight className="w-3.5 h-3.5" />
                                                                Ajuster
                                                            </button>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>
                )
            )}

            {/* MODALE DE CORRECTION MANUELLE (ÉCHANGER / DÉPLACER) */}
            {modalTarget && data && (
                <div className="fixed inset-0 z-50 bg-gid-blue/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
                        <div className="bg-gid-blue text-white px-6 py-4 flex items-center justify-between border-b-2 border-gid-gold">
                            <h3 className="font-bold text-base">
                                Ajuster le parrainage de {modalTarget.filleul.prenom} {modalTarget.filleul.nom}
                            </h3>
                            <button
                                type="button"
                                onClick={closeAdjustmentModal}
                                className="text-slate-300 hover:text-white cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveAdjustment} className="p-6 space-y-5">
                            {modalError && (
                                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
                                    {modalError}
                                </div>
                            )}

                            {/* Contexte actuel */}
                            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                                {modalTarget.currentParrain ? (
                                    <>
                                        Parrain actuel :{' '}
                                        <strong className="text-gid-blue">
                                            {modalTarget.currentParrain.nom.toUpperCase()}{' '}
                                            {modalTarget.currentParrain.prenom}
                                        </strong>{' '}
                                        ({modalTarget.currentCount} filleul{modalTarget.currentCount > 1 ? 's' : ''})
                                    </>
                                ) : (
                                    <span>Ce filleul n’a actuellement aucun parrain assigné.</span>
                                )}
                            </div>

                            {/* Sélecteur de mode (uniquement si le filleul a déjà un parrain) */}
                            {modalTarget.currentParrain && (
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setModalMode('echanger')}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold border transition cursor-pointer ${modalMode === 'echanger'
                                            ? 'bg-gid-blue text-gid-gold border-gid-blue'
                                            : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                                            }`}
                                    >
                                        Échanger avec un filleul
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!canMoveCurrentTarget}
                                        onClick={() => setModalMode('deplacer')}
                                        className={`py-2 px-3 rounded-lg text-xs font-bold border transition ${!canMoveCurrentTarget
                                            ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                            : modalMode === 'deplacer'
                                                ? 'bg-gid-blue text-gid-gold border-gid-blue cursor-pointer'
                                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 cursor-pointer'
                                            }`}
                                    >
                                        Déplacer seul
                                    </button>
                                </div>
                            )}

                            {modalTarget.currentParrain && !canMoveCurrentTarget && (
                                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                                    Le déplacement simple est désactivé car le parrain actuel n’a qu’un seul filleul
                                    (chaque parrain doit en garder au moins un). L’échange préserve cet équilibre.
                                </p>
                            )}

                            {/* Champ de sélection selon le mode */}
                            {modalMode === 'echanger' ? (
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1.5">
                                        Choisir le filleul avec lequel échanger de parrain
                                    </label>
                                    <select
                                        required
                                        value={selectedOtherFilleulId}
                                        onChange={(e) => setSelectedOtherFilleulId(e.target.value)}
                                        className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-gid-blue"
                                    >
                                        <option value="">— Sélectionner un filleul —</option>
                                        {swappableFilleuls.map((f) => (
                                            <option key={f.id} value={f.id}>
                                                {f.nom.toUpperCase()} {f.prenom} (parrain : {f.parrainNom})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1.5">
                                        Choisir le nouveau parrain (Niveau 2 validé)
                                    </label>
                                    <select
                                        required
                                        value={selectedParrainId}
                                        onChange={(e) => setSelectedParrainId(e.target.value)}
                                        className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-gid-blue"
                                    >
                                        <option value="">— Sélectionner un parrain —</option>
                                        {data.binomes
                                            .filter((b) => b.parrain.id !== modalTarget.currentParrain?.id)
                                            .map((b) => (
                                                <option key={b.parrain.id} value={b.parrain.id}>
                                                    {b.parrain.nom.toUpperCase()} {b.parrain.prenom} ({b.filleuls.length}{' '}
                                                    filleul{b.filleuls.length > 1 ? 's' : ''})
                                                </option>
                                            ))}
                                    </select>
                                </div>
                            )}

                            <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={closeAdjustmentModal}
                                    className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingAdjustment}
                                    className="px-5 py-2 rounded-lg bg-gid-blue hover:bg-gid-blue-light text-white text-xs font-bold border-b-2 border-gid-gold disabled:opacity-50 cursor-pointer"
                                >
                                    {savingAdjustment ? 'Enregistrement...' : 'Appliquer la correction'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}

function MiniCounter({ icon: Icon, label, value, accent }) {
    const styles = {
        blue: 'bg-gid-blue/5 border-gid-blue/15 text-gid-blue',
        gold: 'bg-amber-50/70 border-gid-gold/50 text-gid-blue',
        emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
        amber: 'bg-amber-50 border-amber-300 text-amber-900',
        slate: 'bg-slate-50 border-slate-200 text-slate-600',
    };

    return (
        <div className={`rounded-xl border p-3.5 flex items-center justify-between ${styles[accent]}`}>
            <div>
                <p className="text-[11px] font-semibold opacity-80">{label}</p>
                <p className="text-xl font-bold mt-0.5">{value}</p>
            </div>
            <Icon className="w-5 h-5 opacity-70 shrink-0" />
        </div>
    );
}