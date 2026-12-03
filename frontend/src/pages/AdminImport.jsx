import { useState, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
    Upload,
    FileSpreadsheet,
    CheckCircle2,
    AlertTriangle,
    XCircle,
    Download,
    ArrowRight,
    RotateCcw,
    Lock,
    Unlock,
    Camera,
    Users,
    Info,
    Loader2,
} from 'lucide-react';
import AdminLayout from '../components/AdminLayout';

const API_URL = 'http://localhost:5000';

const MAPPING_LABELS = {
    nom: 'Noms',
    prenom: 'Prénoms',
    niveau: 'Niveau',
    specialite: 'Filière / Spécialité (N2)',
    date_naissance: 'Date de naissance',
    photo_source: 'Photo (Google Drive)',
    email: 'Adresse e-mail',
    telephone: 'Téléphone',
    presentation: 'Présentation',
};

function formatDateFR(isoDate) {
    if (!isoDate) return null;
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function AdminImport() {
    const navigate = useNavigate();
    const fileInputRef = useRef(null);
    const token = localStorage.getItem('gid_admin_token');

    // Machine à états : 'upload' | 'preview' | 'report'
    const [step, setStep] = useState('upload');
    const [isDragging, setIsDragging] = useState(false);
    const [selectedFileName, setSelectedFileName] = useState('');

    // Chargements et erreurs
    const [analyzing, setAnalyzing] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [error, setError] = useState('');

    // Données de l'aperçu
    const [previewData, setPreviewData] = useState(null);
    const [includeIncomplete, setIncludeIncomplete] = useState(true);
    const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'pret' | 'incomplet' | 'erreur'

    // Rapport final après confirmation
    const [report, setReport] = useState(null);

    const handleUnauthorized = () => {
        localStorage.removeItem('gid_admin_token');
        localStorage.removeItem('gid_admin_user');
        navigate('/admin/login');
    };

    // Génère un CSV modèle basé sur les intitulés exacts de ton Google Forms
    const handleDownloadTemplate = () => {
        const headers = [
            'horodateur',
            'noms',
            'prenoms',
            'date de naissance',
            "veuillez importer une photo decente de vous de préférence un portrait clair(pas de filtre, ni de photo generee par l'ia)",
            'commemt te decrirais tu en quelques mots',
            'numero de telephone',
            'adresse email',
            'niveau',
            '( pour les niveaux 2 : quelle est votre filiere)',
        ];

        const sampleRows = [
            [
                '03/12/2026 10:15:00',
                'MBAPPE',
                'Samuel',
                '14/05/2005',
                '',
                'Passionné de données et prêt à accompagner mes filleuls.',
                '699001122',
                'samuel.mbappe@exemple.cm',
                'Niveau 2',
                'Data & BI',
            ],
            [
                '03/12/2026 10:20:00',
                'NGUEMA',
                'Claire',
                '22/09/2007',
                '',
                'Motivé pour découvrir le Génie Informatique Décisionnel.',
                '677889900',
                'claire.nguema@exemple.cm',
                'Niveau 1',
                '',
            ],
        ];

        const escapeCsv = (val) => `"${String(val).replace(/"/g, '""')}"`;
        const csvContent =
            '\uFEFF' +
            [headers, ...sampleRows].map((row) => row.map(escapeCsv).join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'modele-import-gid-connect.csv';
        link.click();
        URL.revokeObjectURL(url);
    };

    // Étape 1 : Envoi du fichier CSV pour analyse sans écriture
    const analyzeFile = async (file) => {
        if (!file) return;
        if (!file.name.toLowerCase().endsWith('.csv')) {
            setError('Veuillez sélectionner un fichier au format .csv (export Google Sheets).');
            return;
        }

        setError('');
        setAnalyzing(true);
        setSelectedFileName(file.name);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch(`${API_URL}/api/admin/import/apercu`, {
                method: 'POST',
                headers: { Authorization: `Bearer ${token}` },
                body: formData,
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Impossible d’analyser le fichier CSV.');
            }

            setPreviewData(data);
            setStatusFilter('all');
            setIncludeIncomplete(true);
            setStep('preview');
        } catch (err) {
            setError(err.message);
        } finally {
            setAnalyzing(false);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0];
        if (file) analyzeFile(file);
        e.target.value = '';
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        const file = e.dataTransfer.files?.[0];
        if (file) analyzeFile(file);
    };

    // Lignes éligibles à l'insertion selon le choix de l'admin
    const rowsToImport = previewData
        ? previewData.rows.filter(
            (row) => row.statut === 'pret' || (includeIncomplete && row.statut === 'incomplet')
        )
        : [];

    // Lignes affichées dans le tableau selon l'onglet filtre actif
    const displayedRows = previewData
        ? previewData.rows.filter((row) =>
            statusFilter === 'all' ? true : row.statut === statusFilter
        )
        : [];

    // Étape 2 -> 3 : Confirmation finale (téléchargement photos Drive + insertion SQL)
    const handleConfirmImport = async () => {
        if (rowsToImport.length === 0) return;

        setError('');
        setConfirming(true);

        try {
            const response = await fetch(`${API_URL}/api/admin/import/confirmer`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    participants: rowsToImport.map((r) => r.data),
                }),
            });

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Échec lors de la confirmation de l’import.');
            }

            setReport(data);
            setStep('report');
        } catch (err) {
            setError(err.message);
        } finally {
            setConfirming(false);
        }
    };

    const resetAll = () => {
        setStep('upload');
        setPreviewData(null);
        setReport(null);
        setSelectedFileName('');
        setError('');
    };

    return (
        <AdminLayout
            title="Importation CSV (Google Forms)"
            subtitle="Analysez les réponses Google Sheets, vérifiez les anomalies et rapatriez automatiquement les photos sur le serveur"
        >
            {/* Indicateur d'étapes */}
            <div className="mb-6 flex items-center gap-3 text-xs font-semibold">
                <StepPill number="1" label="Fichier CSV" active={step === 'upload'} done={step !== 'upload'} />
                <ArrowRight className="w-4 h-4 text-slate-300" />
                <StepPill number="2" label="Aperçu & Contrôle" active={step === 'preview'} done={step === 'report'} />
                <ArrowRight className="w-4 h-4 text-slate-300" />
                <StepPill number="3" label="Rapport d’import" active={step === 'report'} done={false} />
            </div>

            {error && (
                <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* ==================== ÉTAPE 1 : DÉPÔT DU FICHIER ==================== */}
            {step === 'upload' && (
                <div className="space-y-6">
                    {/* Procédure Google Drive recommandée */}
                    <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 flex items-start gap-4">
                        <div className="w-10 h-10 rounded-lg bg-gid-blue text-gid-gold flex items-center justify-center shrink-0">
                            <Unlock className="w-5 h-5" />
                        </div>
                        <div className="text-sm text-gid-blue space-y-1.5">
                            <p className="font-bold">Comment rapatrier automatiquement les photos Google Forms ?</p>
                            <ol className="list-decimal list-inside text-slate-700 space-y-1 text-xs leading-relaxed">
                                <li>
                                    Dans Google Sheets, exportez vos réponses via{' '}
                                    <strong>Fichier → Télécharger → Valeurs séparées par des virgules (.csv)</strong>.
                                </li>
                                <li>
                                    Dans Google Drive, ouvrez le dossier contenant les photos du formulaire et
                                    passez-le temporairement en{' '}
                                    <strong>« Tous les utilisateurs disposant du lien (Lecteur) »</strong>.
                                </li>
                                <li>
                                    Importez le CSV ci-dessous, puis <strong>reverrouillez</strong> le dossier Drive
                                    en accès limité dès que le rapport d’import s’affiche.
                                </li>
                            </ol>
                        </div>
                    </div>

                    {/* Zone de glisser-déposer */}
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        onClick={() => !analyzing && fileInputRef.current?.click()}
                        className={`bg-white rounded-2xl border-2 border-dashed p-12 text-center transition cursor-pointer ${isDragging
                                ? 'border-gid-gold bg-amber-50/40'
                                : 'border-slate-300 hover:border-gid-blue hover:bg-slate-50/60'
                            }`}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleFileChange}
                            className="hidden"
                        />

                        <div className="w-16 h-16 mx-auto rounded-2xl bg-gid-blue/5 text-gid-blue flex items-center justify-center mb-4">
                            {analyzing ? (
                                <Loader2 className="w-8 h-8 animate-spin text-gid-gold" />
                            ) : (
                                <Upload className="w-8 h-8" />
                            )}
                        </div>

                        <h3 className="text-lg font-bold text-gid-blue">
                            {analyzing
                                ? `Analyse de « ${selectedFileName} » en cours...`
                                : 'Glissez votre fichier CSV ici ou cliquez pour le parcourir'}
                        </h3>
                        <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                            Vos colonnes Google Forms sont détectées automatiquement. Aucune donnée n’est écrite
                            en base tant que vous n’avez pas validé l’aperçu.
                        </p>
                    </div>

                    {/* Bouton modèle CSV */}
                    <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-3 text-sm text-slate-600">
                            <FileSpreadsheet className="w-5 h-5 text-gid-gold shrink-0" />
                            <span>Besoin d’un fichier de test compatible avec ton Google Forms ?</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleDownloadTemplate}
                            className="px-4 py-2 rounded-lg border border-gid-blue text-gid-blue hover:bg-gid-blue hover:text-white text-xs font-semibold flex items-center gap-2 transition cursor-pointer shrink-0"
                        >
                            <Download className="w-4 h-4" />
                            Télécharger un modèle CSV
                        </button>
                    </div>
                </div>
            )}

            {/* ==================== ÉTAPE 2 : APERÇU & CONTRÔLE ==================== */}
            {step === 'preview' && previewData && (
                <div className="space-y-6">
                    {/* Compteurs de synthèse */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <SummaryBox label="Lignes analysées" value={previewData.summary.total} tone="blue" />
                        <SummaryBox label="Prêtes (complètes)" value={previewData.summary.prets} tone="emerald" />
                        <SummaryBox
                            label="Incomplètes (avertissements)"
                            value={previewData.summary.incomplets}
                            tone="amber"
                        />
                        <SummaryBox
                            label="Bloquées (erreurs / doublons)"
                            value={previewData.summary.erreurs}
                            tone="red"
                        />
                    </div>

                    {/* Colonnes reconnues */}
                    <div className="bg-white rounded-xl border border-slate-200 p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
                            <Info className="w-4 h-4 text-gid-blue" />
                            Colonnes détectées dans « {selectedFileName} »
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {Object.entries(MAPPING_LABELS).map(([key, label]) => {
                                const detected = Boolean(previewData.mapping[key]);
                                return (
                                    <span
                                        key={key}
                                        title={detected ? `Colonne CSV : ${previewData.mapping[key]}` : 'Non trouvée dans le CSV'}
                                        className={`text-xs px-2.5 py-1 rounded-full border font-medium ${detected
                                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                                            }`}
                                    >
                                        {label}
                                    </span>
                                );
                            })}
                        </div>
                    </div>

                    {/* Barre de contrôle & confirmation */}
                    <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        {/* Onglets de filtre sur l'aperçu */}
                        <div className="flex flex-wrap items-center gap-2">
                            {[
                                { key: 'all', label: `Toutes (${previewData.summary.total})` },
                                { key: 'pret', label: `Prêtes (${previewData.summary.prets})` },
                                { key: 'incomplet', label: `Incomplètes (${previewData.summary.incomplets})` },
                                { key: 'erreur', label: `Bloquées (${previewData.summary.erreurs})` },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    onClick={() => setStatusFilter(tab.key)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${statusFilter === tab.key
                                            ? 'bg-gid-blue text-gid-gold'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Option inclure incomplets + boutons */}
                        <div className="flex flex-wrap items-center gap-4">
                            {previewData.summary.incomplets > 0 && (
                                <label className="flex items-center gap-2 text-xs font-medium text-gid-blue cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={includeIncomplete}
                                        onChange={(e) => setIncludeIncomplete(e.target.checked)}
                                        className="w-4 h-4 accent-gid-blue"
                                    />
                                    Inclure les dossiers incomplets ({previewData.summary.incomplets})
                                </label>
                            )}

                            <button
                                type="button"
                                onClick={resetAll}
                                disabled={confirming}
                                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                            >
                                Changer de fichier
                            </button>

                            <button
                                type="button"
                                onClick={handleConfirmImport}
                                disabled={confirming || rowsToImport.length === 0}
                                className="px-5 py-2.5 rounded-lg bg-gid-blue hover:bg-gid-blue-light text-white text-xs font-bold border-b-2 border-gid-gold flex items-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {confirming ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin text-gid-gold" />
                                        Téléchargement des photos & import...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="w-4 h-4 text-gid-gold" />
                                        Confirmer l’import ({rowsToImport.length})
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {confirming && (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-3">
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            <span>
                                Importation en cours : le serveur télécharge les photos depuis Google Drive et
                                enregistre les participants dans Neon. Merci de patienter quelques secondes sans
                                fermer cette page.
                            </span>
                        </div>
                    )}

                    {/* Tableau détaillé ligne par ligne */}
                    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-sm">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                                        <th className="py-3 px-4">Ligne</th>
                                        <th className="py-3 px-4">Statut</th>
                                        <th className="py-3 px-4">Participant</th>
                                        <th className="py-3 px-4">Niveau & Filière</th>
                                        <th className="py-3 px-4">Naissance</th>
                                        <th className="py-3 px-4">Photo</th>
                                        <th className="py-3 px-4">Anomalies / Remarques</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {displayedRows.map((row) => (
                                        <tr
                                            key={row.lineNumber}
                                            className={
                                                row.statut === 'erreur'
                                                    ? 'bg-red-50/40'
                                                    : row.statut === 'incomplet'
                                                        ? 'bg-amber-50/30'
                                                        : 'hover:bg-slate-50/60'
                                            }
                                        >
                                            <td className="py-3 px-4 text-xs font-mono text-slate-500">
                                                #{row.lineNumber}
                                            </td>
                                            <td className="py-3 px-4">
                                                {row.statut === 'pret' && (
                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        Prêt
                                                    </span>
                                                )}
                                                {row.statut === 'incomplet' && (
                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                                        <AlertTriangle className="w-3.5 h-3.5" />
                                                        Incomplet
                                                    </span>
                                                )}
                                                {row.statut === 'erreur' && (
                                                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700">
                                                        <XCircle className="w-3.5 h-3.5" />
                                                        Bloqué
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4">
                                                <p className="font-semibold text-gid-blue">
                                                    {row.data.nom || '—'} {row.data.prenom || ''}
                                                </p>
                                                <p className="text-xs text-slate-500">{row.data.email || 'Sans e-mail'}</p>
                                            </td>
                                            <td className="py-3 px-4 text-xs">
                                                {row.data.niveau ? (
                                                    <div className="space-y-0.5">
                                                        <span className="font-semibold text-gid-blue">
                                                            Niveau {row.data.niveau}
                                                        </span>
                                                        {row.data.niveau === 2 && (
                                                            <p className="text-slate-600">{row.data.specialite || '—'}</p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-red-600 font-medium">Invalide</span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-xs text-slate-700">
                                                {formatDateFR(row.data.date_naissance) || (
                                                    <span className="text-amber-700 italic">Manquante</span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-xs">
                                                {row.data.photo_source ? (
                                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                                        <Camera className="w-3.5 h-3.5" />
                                                        Lien détecté
                                                    </span>
                                                ) : (
                                                    <span className="text-amber-700 italic">Absente</span>
                                                )}
                                            </td>
                                            <td className="py-3 px-4 text-xs space-y-1">
                                                {row.errors.map((err, i) => (
                                                    <p key={`e-${i}`} className="text-red-700 font-medium">
                                                        • {err}
                                                    </p>
                                                ))}
                                                {row.warnings.map((warn, i) => (
                                                    <p key={`w-${i}`} className="text-amber-800">
                                                        • {warn}
                                                    </p>
                                                ))}
                                                {row.errors.length === 0 && row.warnings.length === 0 && (
                                                    <span className="text-slate-400">Aucune anomalie</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ==================== ÉTAPE 3 : RAPPORT FINAL ==================== */}
            {step === 'report' && report && (
                <div className="space-y-6">
                    <div className="bg-white rounded-2xl border border-emerald-200 p-8 shadow-xs text-center space-y-4">
                        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
                            <CheckCircle2 className="w-9 h-9" />
                        </div>
                        <h3 className="text-2xl font-bold text-gid-blue">{report.message}</h3>
                        <p className="text-sm text-slate-600 max-w-lg mx-auto">
                            Les nouveaux dossiers sont enregistrés avec le statut <strong>« À valider »</strong>{' '}
                            afin que vous puissiez les contrôler avant le tirage au sort.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl mx-auto pt-4">
                            <SummaryBox label="Participants importés" value={report.rapport.importes} tone="emerald" />
                            <SummaryBox
                                label="Photos rapatriées en local"
                                value={report.rapport.photosTelechargees}
                                tone="blue"
                            />
                            <SummaryBox
                                label="Doublons ignorés"
                                value={report.rapport.doublonsIgnores}
                                tone="amber"
                            />
                        </div>

                        <div className="pt-6 flex flex-wrap items-center justify-center gap-3">
                            <Link
                                to="/admin/participants"
                                className="px-5 py-2.5 rounded-lg bg-gid-blue hover:bg-gid-blue-light text-white text-sm font-semibold border-b-2 border-gid-gold flex items-center gap-2 transition"
                            >
                                <Users className="w-4 h-4 text-gid-gold" />
                                Vérifier les participants
                            </Link>
                            <button
                                type="button"
                                onClick={resetAll}
                                className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                                <RotateCcw className="w-4 h-4" />
                                Nouvel import CSV
                            </button>
                        </div>
                    </div>

                    {/* Rappel sécurité : reverrouiller Google Drive */}
                    <div className="p-4 rounded-xl bg-gid-blue text-white flex items-center gap-4 border-l-4 border-gid-gold">
                        <Lock className="w-6 h-6 text-gid-gold shrink-0" />
                        <p className="text-sm">
                            <strong>Pensez à la confidentialité :</strong> les photos téléchargées sont
                            maintenant stockées et protégées sur votre serveur. Vous pouvez dès à présent
                            repasser votre dossier Google Drive en <strong>Accès limité (Privé)</strong>.
                        </p>
                    </div>

                    {/* Détail éventuel des photos ayant échoué */}
                    {report.rapport.alertesPhotos?.length > 0 && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-2">
                            <p className="text-sm font-bold text-amber-900 flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4" />
                                {report.rapport.alertesPhotos.length} photo(s) non récupérée(s) automatiquement
                            </p>
                            <p className="text-xs text-amber-800">
                                Ces étudiants ont bien été importés : vous pouvez ajouter leur photo manuellement
                                depuis l’écran <strong>Participants</strong>.
                            </p>
                            <ul className="pt-2 space-y-1 text-xs text-amber-900 list-disc list-inside">
                                {report.rapport.alertesPhotos.map((item, idx) => (
                                    <li key={idx}>
                                        <strong>{item.participant} :</strong> {item.message}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}
        </AdminLayout>
    );
}

function StepPill({ number, label, active, done }) {
    return (
        <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${active
                    ? 'bg-gid-blue text-gid-gold border-gid-blue'
                    : done
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-white text-slate-400 border-slate-200'
                }`}
        >
            <span className="w-4 h-4 rounded-full bg-current/15 flex items-center justify-center text-[10px]">
                {number}
            </span>
            <span>{label}</span>
        </div>
    );
}

function SummaryBox({ label, value, tone }) {
    const tones = {
        blue: 'bg-white border-slate-200 text-gid-blue',
        emerald: 'bg-emerald-50 border-emerald-200 text-emerald-800',
        amber: 'bg-amber-50 border-amber-200 text-amber-800',
        red: 'bg-red-50 border-red-200 text-red-700',
    };

    return (
        <div className={`rounded-xl border p-4 text-left ${tones[tone]}`}>
            <p className="text-xs font-semibold opacity-80">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
        </div>
    );
}