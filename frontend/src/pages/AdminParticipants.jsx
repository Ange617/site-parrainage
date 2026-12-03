import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Plus,
    Search,
    Edit2,
    Trash2,
    CheckCircle2,
    Clock,
    AlertTriangle,
    Camera,
    Calendar,
    Award,
    X,
    Upload,
    User,
    RotateCcw,
} from 'lucide-react';
import AdminLayout from '../components/AdminLayout';

const API_URL = 'http://localhost:5000';

const EMPTY_FORM = {
    nom: '',
    prenom: '',
    date_naissance: '',
    niveau: '1',
    specialite: '',
    email: '',
    telephone: '',
    presentation: '',
    est_valide: false,
};

// Convertit YYYY-MM-DD en DD/MM/YYYY sans risque de décalage de fuseau horaire
function formatDateFR(isoDate) {
    if (!isoDate) return null;
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function AdminParticipants() {
    const navigate = useNavigate();
    const token = localStorage.getItem('gid_admin_token');

    // Données API
    const [participants, setParticipants] = useState([]);
    const [specialites, setSpecialites] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [feedback, setFeedback] = useState('');

    // Filtres combinables
    const [search, setSearch] = useState('');
    const [niveauFilter, setNiveauFilter] = useState('');
    const [specialiteFilter, setSpecialiteFilter] = useState('');
    const [etatFilter, setEtatFilter] = useState('');

    // État de la modale Ajout / Modification
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [formData, setFormData] = useState(EMPTY_FORM);
    const [photoFile, setPhotoFile] = useState(null);
    const [photoPreview, setPhotoPreview] = useState(null);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');

    const getPhotoUrl = (filename) => {
        if (!filename) return null;
        return `${API_URL}/api/photos/${encodeURIComponent(filename)}?token=${encodeURIComponent(token || '')}`;
    };

    const handleUnauthorized = useCallback(() => {
        localStorage.removeItem('gid_admin_token');
        localStorage.removeItem('gid_admin_user');
        navigate('/admin/login');
    }, [navigate]);

    // Chargement de la liste filtrée
    const fetchParticipants = useCallback(async () => {
        setLoading(true);
        setError('');

        const params = new URLSearchParams();
        if (search.trim()) params.append('search', search.trim());
        if (niveauFilter) params.append('niveau', niveauFilter);
        if (specialiteFilter) params.append('specialite', specialiteFilter);
        if (etatFilter) params.append('etat', etatFilter);

        try {
            const response = await fetch(`${API_URL}/api/admin/participants?${params.toString()}`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Erreur lors du chargement des participants.');
            }

            setParticipants(data.participants);
            setSpecialites(data.specialites);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [search, niveauFilter, specialiteFilter, etatFilter, token, handleUnauthorized]);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchParticipants();
        }, 250); // Petit délai pour éviter une requête à chaque lettre tapée
        return () => clearTimeout(timer);
    }, [fetchParticipants]);

    // Ouverture modale en mode Création
    const openCreateModal = () => {
        setEditingId(null);
        setFormData(EMPTY_FORM);
        setPhotoFile(null);
        setPhotoPreview(null);
        setFormError('');
        setIsModalOpen(true);
    };

    // Ouverture modale en mode Modification
    const openEditModal = (participant) => {
        setEditingId(participant.id);
        setFormData({
            nom: participant.nom || '',
            prenom: participant.prenom || '',
            date_naissance: participant.date_naissance || '',
            niveau: String(participant.niveau),
            specialite: participant.niveau === 2 ? participant.specialite || '' : '',
            email: participant.email || '',
            telephone: participant.telephone || '',
            presentation: participant.presentation || '',
            est_valide: Boolean(participant.est_valide),
        });
        setPhotoFile(null);
        setPhotoPreview(participant.photo_url ? getPhotoUrl(participant.photo_url) : null);
        setFormError('');
        setIsModalOpen(true);
    };

    const closeModal = () => {
        if (photoFile && photoPreview) {
            URL.revokeObjectURL(photoPreview);
        }
        setIsModalOpen(false);
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData((prev) => {
            const next = { ...prev, [name]: type === 'checkbox' ? checked : value };
            // Si l'admin repasse un étudiant au Niveau 1, on vide sa spécialité (règle métier)
            if (name === 'niveau' && value === '1') {
                next.specialite = '';
            }
            return next;
        });
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (photoFile && photoPreview) {
            URL.revokeObjectURL(photoPreview);
        }
        setPhotoFile(file);
        setPhotoPreview(URL.createObjectURL(file));
    };

    // Enregistrement (POST ou PUT avec FormData)
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setFormError('');

        const payload = new FormData();
        payload.append('nom', formData.nom);
        payload.append('prenom', formData.prenom);
        payload.append('date_naissance', formData.date_naissance);
        payload.append('niveau', formData.niveau);
        if (formData.niveau === '2') {
            payload.append('specialite', formData.specialite);
        }
        payload.append('email', formData.email);
        payload.append('telephone', formData.telephone);
        payload.append('presentation', formData.presentation);
        payload.append('est_valide', String(formData.est_valide));
        if (photoFile) {
            payload.append('photo', photoFile);
        }

        const url = editingId
            ? `${API_URL}/api/admin/participants/${editingId}`
            : `${API_URL}/api/admin/participants`;
        const method = editingId ? 'PUT' : 'POST';

        try {
            const response = await fetch(url, {
                method,
                headers: { Authorization: `Bearer ${token}` },
                body: payload,
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Impossible d’enregistrer le participant.');
            }

            closeModal();
            setFeedback(data.message);
            setTimeout(() => setFeedback(''), 4000);
            fetchParticipants();
        } catch (err) {
            setFormError(err.message);
        } finally {
            setSaving(false);
        }
    };

    // Bascule rapide de validation
    const handleToggleValidation = async (id) => {
        try {
            const response = await fetch(`${API_URL}/api/admin/participants/${id}/valider`, {
                method: 'PATCH',
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message);
            }

            setParticipants((prev) =>
                prev.map((p) => (p.id === id ? { ...p, est_valide: data.participant.est_valide } : p))
            );
        } catch (err) {
            setError(err.message);
        }
    };

    // Suppression d'un participant
    const handleDelete = async (participant) => {
        const confirmed = window.confirm(
            `Supprimer définitivement ${participant.prenom} ${participant.nom} ?`
        );
        if (!confirmed) return;

        try {
            const response = await fetch(`${API_URL}/api/admin/participants/${participant.id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Suppression impossible.');
            }

            setFeedback(data.message);
            setTimeout(() => setFeedback(''), 4000);
            fetchParticipants();
        } catch (err) {
            setError(err.message);
        }
    };

    const resetFilters = () => {
        setSearch('');
        setNiveauFilter('');
        setSpecialiteFilter('');
        setEtatFilter('');
    };

    const hasActiveFilters = search || niveauFilter || specialiteFilter || etatFilter;

    return (
        <AdminLayout
            title="Gestion des participants"
            subtitle="Consultez, vérifiez et mettez à jour les profils de Niveau 1 (filleuls) et Niveau 2 (parrains)"
        >
            {/* Barre d'actions et filtres */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 mb-6 shadow-xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Champ de recherche */}
                    <div className="relative flex-1 max-w-md">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Rechercher par nom, prénom ou e-mail..."
                            className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue focus:ring-1 focus:ring-gid-blue"
                        />
                    </div>

                    <button
                        onClick={openCreateModal}
                        className="px-4 py-2.5 bg-gid-blue hover:bg-gid-blue-light text-white text-sm font-semibold rounded-lg border-b-2 border-gid-gold shadow-xs transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <Plus className="w-4 h-4 text-gid-gold" />
                        Ajouter un participant
                    </button>
                </div>

                {/* Filtres combinables */}
                <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                    <select
                        value={niveauFilter}
                        onChange={(e) => setNiveauFilter(e.target.value)}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-gid-blue focus:outline-none focus:border-gid-blue"
                    >
                        <option value="">Tous les niveaux</option>
                        <option value="1">Niveau 1 (Filleuls)</option>
                        <option value="2">Niveau 2 (Parrains)</option>
                    </select>

                    <select
                        value={specialiteFilter}
                        onChange={(e) => setSpecialiteFilter(e.target.value)}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-gid-blue focus:outline-none focus:border-gid-blue"
                    >
                        <option value="">Toutes les spécialités</option>
                        {specialites.map((spec) => (
                            <option key={spec} value={spec}>
                                {spec}
                            </option>
                        ))}
                    </select>

                    <select
                        value={etatFilter}
                        onChange={(e) => setEtatFilter(e.target.value)}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-gid-blue focus:outline-none focus:border-gid-blue"
                    >
                        <option value="">Tous les états de dossier</option>
                        <option value="incomplet">Dossiers incomplets (anomalies)</option>
                        <option value="valide">Dossiers validés</option>
                        <option value="non_valide">En attente de validation</option>
                    </select>

                    {hasActiveFilters && (
                        <button
                            onClick={resetFilters}
                            className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-gid-blue flex items-center gap-1 cursor-pointer"
                        >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Réinitialiser
                        </button>
                    )}

                    <span className="ml-auto text-xs text-slate-500 font-medium">
                        {participants.length} participant{participants.length > 1 ? 's' : ''} affiché
                        {participants.length > 1 ? 's' : ''}
                    </span>
                </div>
            </div>

            {/* Messages de retour */}
            {feedback && (
                <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{feedback}</span>
                </div>
            )}

            {error && (
                <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Tableau des participants */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                                <th className="py-3.5 px-4">Participant</th>
                                <th className="py-3.5 px-4">Niveau & Spécialité</th>
                                <th className="py-3.5 px-4">Date de naissance</th>
                                <th className="py-3.5 px-4">Qualité du dossier</th>
                                <th className="py-3.5 px-4">Validation</th>
                                <th className="py-3.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="py-12 text-center text-slate-400">
                                        Chargement des participants...
                                    </td>
                                </tr>
                            ) : participants.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-12 text-center text-slate-500">
                                        Aucun participant trouvé. Cliquez sur <strong>Ajouter un participant</strong>{' '}
                                        pour créer le premier profil.
                                    </td>
                                </tr>
                            ) : (
                                participants.map((p) => {
                                    const missingPhoto = !p.photo_url;
                                    const missingBirthDate = !p.date_naissance;
                                    const missingSpecialite = p.niveau === 2 && !p.specialite;
                                    const hasIssues = missingPhoto || missingBirthDate || missingSpecialite;

                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/70 transition">
                                            {/* Photo + Nom + Coordonnées */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    {p.photo_url ? (
                                                        <img
                                                            src={getPhotoUrl(p.photo_url)}
                                                            alt={`${p.prenom} ${p.nom}`}
                                                            className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-full bg-slate-100 border border-dashed border-amber-400 text-slate-400 flex items-center justify-center shrink-0">
                                                            <User className="w-5 h-5" />
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-semibold text-gid-blue">
                                                            {p.nom.toUpperCase()} {p.prenom}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {p.email || p.telephone || 'Coordonnées non renseignées'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Niveau & Spécialité (jamais affichée pour Niveau 1) */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex flex-col items-start gap-1">
                                                    <span
                                                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${p.niveau === 2
                                                                ? 'bg-gid-blue text-gid-gold'
                                                                : 'bg-gid-gold/20 text-gid-blue border border-gid-gold/50'
                                                            }`}
                                                    >
                                                        Niveau {p.niveau} • {p.niveau === 2 ? 'Parrain' : 'Filleul'}
                                                    </span>
                                                    {p.niveau === 2 && (
                                                        <span className="text-xs text-slate-600">
                                                            {p.specialite || (
                                                                <span className="text-amber-700 italic">Spécialité manquante</span>
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Date de naissance */}
                                            <td className="py-3.5 px-4 text-xs text-slate-700">
                                                {p.date_naissance ? (
                                                    formatDateFR(p.date_naissance)
                                                ) : (
                                                    <span className="text-amber-700 font-medium italic">Non renseignée</span>
                                                )}
                                            </td>

                                            {/* Pastilles de contrôle qualité */}
                                            <td className="py-3.5 px-4">
                                                {!hasIssues ? (
                                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        Complet
                                                    </span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {missingPhoto && (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md">
                                                                <Camera className="w-3 h-3" />
                                                                Photo
                                                            </span>
                                                        )}
                                                        {missingBirthDate && (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md">
                                                                <Calendar className="w-3 h-3" />
                                                                Naissance
                                                            </span>
                                                        )}
                                                        {missingSpecialite && (
                                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md">
                                                                <Award className="w-3 h-3" />
                                                                Spécialité
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Bouton bascule validation */}
                                            <td className="py-3.5 px-4">
                                                <button
                                                    onClick={() => handleToggleValidation(p.id)}
                                                    title="Cliquer pour changer l’état de validation"
                                                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border transition cursor-pointer ${p.est_valide
                                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                                                        }`}
                                                >
                                                    {p.est_valide ? (
                                                        <>
                                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                                            Validé
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Clock className="w-3.5 h-3.5" />
                                                            À valider
                                                        </>
                                                    )}
                                                </button>
                                            </td>

                                            {/* Actions Modifier / Supprimer */}
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="inline-flex items-center gap-1">
                                                    <button
                                                        onClick={() => openEditModal(p)}
                                                        title="Modifier"
                                                        className="p-2 rounded-lg text-slate-500 hover:text-gid-blue hover:bg-gid-blue/5 transition cursor-pointer"
                                                    >
                                                        <Edit2 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(p)}
                                                        title="Supprimer"
                                                        className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODALE D'AJOUT / MODIFICATION */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-gid-blue/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                        {/* En-tête modale */}
                        <div className="bg-gid-blue text-white px-6 py-4 flex items-center justify-between border-b-2 border-gid-gold">
                            <h3 className="font-bold text-lg">
                                {editingId ? 'Modifier le participant' : 'Ajouter un participant'}
                            </h3>
                            <button
                                onClick={closeModal}
                                className="text-slate-300 hover:text-white cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Formulaire */}
                        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
                            {formError && (
                                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                                    {formError}
                                </div>
                            )}

                            {/* Zone photo avec aperçu */}
                            <div className="flex items-center gap-5 p-4 rounded-xl bg-slate-50 border border-slate-200">
                                {photoPreview ? (
                                    <img
                                        src={photoPreview}
                                        alt="Aperçu"
                                        className="w-16 h-16 rounded-full object-cover border-2 border-gid-gold shrink-0"
                                    />
                                ) : (
                                    <div className="w-16 h-16 rounded-full bg-white border-2 border-dashed border-slate-300 text-slate-400 flex items-center justify-center shrink-0">
                                        <Camera className="w-6 h-6" />
                                    </div>
                                )}
                                <div className="flex-1">
                                    <label className="block text-sm font-semibold text-gid-blue">
                                        Photo de profil
                                    </label>
                                    <p className="text-xs text-slate-500 mb-2">
                                        Formats JPG, PNG ou WebP (3 Mo max). Stockée localement et protégée avant la
                                        cérémonie.
                                    </p>
                                    <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-semibold text-gid-blue cursor-pointer transition">
                                        <Upload className="w-3.5 h-3.5" />
                                        {photoPreview ? 'Changer la photo' : 'Choisir une image'}
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/png,image/webp"
                                            onChange={handlePhotoChange}
                                            className="hidden"
                                        />
                                    </label>
                                </div>
                            </div>

                            {/* Nom & Prénom */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Nom <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="nom"
                                        required
                                        value={formData.nom}
                                        onChange={handleInputChange}
                                        className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Prénom <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="prenom"
                                        required
                                        value={formData.prenom}
                                        onChange={handleInputChange}
                                        className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                    />
                                </div>
                            </div>

                            {/* Niveau & Date de naissance */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Niveau académique <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        name="niveau"
                                        value={formData.niveau}
                                        onChange={handleInputChange}
                                        className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:border-gid-blue"
                                    >
                                        <option value="1">Niveau 1 — Filleul</option>
                                        <option value="2">Niveau 2 — Parrain</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Date de naissance{' '}
                                        <span className="text-slate-400 font-normal">(visible en public après cérémonie)</span>
                                    </label>
                                    <input
                                        type="date"
                                        name="date_naissance"
                                        value={formData.date_naissance}
                                        onChange={handleInputChange}
                                        className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                    />
                                </div>
                            </div>

                            {/* Spécialité : affichée EXCLUSIVEMENT pour le Niveau 2 */}
                            {formData.niveau === '2' && (
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Spécialité (Niveau 2 uniquement)
                                    </label>
                                    <input
                                        type="text"
                                        name="specialite"
                                        list="specialites-suggestions"
                                        value={formData.specialite}
                                        onChange={handleInputChange}
                                        placeholder="Ex. Génie Logiciel, Data & BI, Réseaux..."
                                        className="w-full px-3.5 py-2 border border-gid-gold rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                    />
                                    <datalist id="specialites-suggestions">
                                        {specialites.map((spec) => (
                                            <option key={spec} value={spec} />
                                        ))}
                                    </datalist>
                                </div>
                            )}

                            {/* Coordonnées privées */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Adresse e-mail <span className="text-slate-400 font-normal">(privé)</span>
                                    </label>
                                    <input
                                        type="email"
                                        name="email"
                                        value={formData.email}
                                        onChange={handleInputChange}
                                        placeholder="etudiant@exemple.cm"
                                        className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gid-blue mb-1">
                                        Téléphone <span className="text-slate-400 font-normal">(privé)</span>
                                    </label>
                                    <input
                                        type="text"
                                        name="telephone"
                                        value={formData.telephone}
                                        onChange={handleInputChange}
                                        placeholder="6XX XX XX XX"
                                        className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                    />
                                </div>
                            </div>

                            {/* Présentation */}
                            <div>
                                <label className="block text-xs font-semibold text-gid-blue mb-1">
                                    Présentation / Centres d’intérêt
                                </label>
                                <textarea
                                    name="presentation"
                                    rows="3"
                                    value={formData.presentation}
                                    onChange={handleInputChange}
                                    placeholder="Quelques mots sur le parcours, la disponibilité ou les centres d’intérêt..."
                                    className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue"
                                />
                            </div>

                            {/* Validation */}
                            <label className="flex items-center gap-2.5 text-sm text-gid-blue font-medium cursor-pointer">
                                <input
                                    type="checkbox"
                                    name="est_valide"
                                    checked={formData.est_valide}
                                    onChange={handleInputChange}
                                    className="w-4 h-4 accent-gid-blue rounded"
                                />
                                Marquer ce dossier comme vérifié et prêt pour le tirage au sort
                            </label>

                            {/* Boutons pied de modale */}
                            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                    Annuler
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-5 py-2 rounded-lg bg-gid-blue hover:bg-gid-blue-light text-white text-sm font-semibold border-b-2 border-gid-gold disabled:opacity-60 cursor-pointer"
                                >
                                    {saving
                                        ? 'Enregistrement...'
                                        : editingId
                                            ? 'Enregistrer les modifications'
                                            : 'Ajouter le participant'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}