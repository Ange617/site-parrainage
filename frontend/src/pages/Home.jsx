import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Home as HomeIcon,
    ShieldCheck,
    Lock,
    Unlock,
    Handshake,
    Star,
    Users,
    GraduationCap,
    Sparkles,
    Image as ImageIcon,
} from 'lucide-react';

export default function Home() {
    const [status, setStatus] = useState({
        edition: '2026-2027',
        resultats_publies: false,
    });
    const [loadingStatus, setLoadingStatus] = useState(true);

    // Bascule automatique sur un visuel de remplacement si l'image locale n'est pas encore déposée
    const [missingImages, setMissingImages] = useState({
        logoGid: false,
        heroCampus: false,
        logoUd: false,
    });

    useEffect(() => {
        const fetchPublicStatus = async () => {
            try {
                const response = await fetch('http://localhost:5000/api/public/statut');
                if (response.ok) {
                    const data = await response.json();
                    setStatus(data);
                }
            } catch (error) {
                console.error('Impossible de joindre le serveur :', error);
            } finally {
                setLoadingStatus(false);
            }
        };

        fetchPublicStatus();
    }, []);

    const markImageMissing = (key) => {
        setMissingImages((prev) => ({ ...prev, [key]: true }));
    };

    return (
        <div className="min-h-screen bg-white text-gid-blue flex flex-col">
            {/* 1. EN-TÊTE BLANC */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between gap-4">
                    {/* Logo GID-CONNECT */}
                    <Link to="/" className="flex items-center gap-3">
                        {!missingImages.logoGid ? (
                            <img
                                src="/images/logo-gid.png"
                                alt="Logo GID-CONNECT"
                                onError={() => markImageMissing('logoGid')}
                                className="h-11 w-auto object-contain"
                            />
                        ) : (
                            <div className="h-11 px-3 rounded-xl bg-gid-blue text-gid-gold border-2 border-gid-gold flex items-center gap-1.5 font-extrabold tracking-tight shadow-xs">
                                <GraduationCap className="w-5 h-5" />
                                <span>GID</span>
                            </div>
                        )}
                        <div className="leading-tight">
                            <p className="font-extrabold text-xl tracking-tight text-gid-blue">
                                GID-<span className="text-gid-blue-light">CONNECT</span>
                            </p>
                            <p className="text-[11px] italic text-slate-500">
                                L’excellence commence par une connexion.
                            </p>
                        </div>
                    </Link>

                    {/* Navigation centrale épurée (sans page "À propos" séparée) */}
                    <nav className="hidden md:flex items-center gap-8">
                        <Link
                            to="/"
                            className="flex items-center gap-2 text-sm font-semibold text-gid-blue pb-1 border-b-2 border-gid-gold"
                        >
                            <HomeIcon className="w-4 h-4" />
                            Accueil
                        </Link>
                    </nav>

                    {/* Bouton Administration doré */}
                    <Link
                        to="/admin/login"
                        className="px-4 py-2 rounded-full bg-gid-gold hover:bg-gid-gold-hover text-gid-blue font-semibold text-sm flex items-center gap-2 shadow-xs transition"
                    >
                        <ShieldCheck className="w-4 h-4" />
                        Administration
                    </Link>
                </div>
            </header>

            {/* 2. BANNIÈRE HÉROÏQUE (HERO) */}
            <section className="relative bg-gradient-to-br from-slate-100 via-blue-50/70 to-slate-100 overflow-hidden">
                <div className="max-w-7xl mx-auto px-6 pt-12 pb-24 md:pt-16 md:pb-28 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center relative z-10">
                    {/* Colonne gauche : Titre & Slogan */}
                    <div className="lg:col-span-6 text-center lg:text-left">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-amber-300 via-gid-gold to-amber-400 text-gid-blue text-xs font-extrabold tracking-widest uppercase shadow-xs mb-5">
                            <Sparkles className="w-3.5 h-3.5" />
                            Cérémonie de parrainage
                        </div>

                        <h1 className="text-5xl md:text-6xl font-extrabold text-gid-blue tracking-tight leading-none">
                            Parrainage
                        </h1>
                        <p className="text-4xl md:text-5xl font-extrabold text-gid-gold mt-2 tracking-wide">
                            {status.edition.replace('-', ' – ')}
                        </p>

                        <p className="mt-5 text-xl md:text-2xl font-serif italic text-gid-blue/90">
                            L’excellence commence par une connexion.
                        </p>
                    </div>

                    {/* Colonne droite : Emplacement visuel étudiants & campus */}
                    <div className="lg:col-span-6 flex justify-center lg:justify-end">
                        {!missingImages.heroCampus ? (
                            <div className="w-full max-w-xl rounded-2xl overflow-hidden shadow-xl border-4 border-white">
                                <img
                                    src="/images/hero-etudiants.jpeg"
                                    alt="Étudiants GID devant le campus universitaire"
                                    onError={() => markImageMissing('heroCampus')}
                                    className="w-full h-72 md:h-80 object-cover"
                                />
                            </div>
                        ) : (
                            <div className="w-full max-w-xl h-72 md:h-80 rounded-2xl bg-gradient-to-br from-gid-blue to-gid-blue-light border-2 border-dashed border-gid-gold/80 shadow-lg flex flex-col items-center justify-center text-center p-6 text-white">
                                <div className="w-14 h-14 rounded-full bg-gid-gold/20 border border-gid-gold flex items-center justify-center mb-3">
                                    <ImageIcon className="w-7 h-7 text-gid-gold" />
                                </div>
                                <p className="font-semibold text-base text-white">
                                    Emplacement visuel — Étudiants & Campus
                                </p>
                                <p className="text-xs text-slate-300 mt-1.5 max-w-xs">
                                    Dépose ton image dans{' '}
                                    <code className="text-gid-gold bg-white/10 px-1.5 py-0.5 rounded">
                                        frontend/public/images/hero-campus.jpg
                                    </code>{' '}
                                    pour l’afficher automatiquement ici.
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Vague décorative bleu profond et or */}
                <div className="absolute bottom-0 left-0 right-0 leading-none pointer-events-none">
                    <svg
                        viewBox="0 0 1440 110"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-full h-16 md:h-24"
                        preserveAspectRatio="none"
                    >
                        <path
                            d="M0,38 C320,105 980,95 1440,8 L1440,110 L0,110 Z"
                            fill="#d4af37"
                        />
                        <path
                            d="M0,52 C360,115 1020,100 1440,22 L1440,110 L0,110 Z"
                            fill="#0b2545"
                        />
                        <path
                            d="M0,85 C420,118 1060,108 1440,68 L1440,110 L0,110 Z"
                            fill="#ffffff"
                        />
                    </svg>
                </div>
            </section>

            {/* 3. CORPS DE PAGE : PRÉSENTATION + STATUT DE CONFIDENTIALITÉ */}
            <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 space-y-12">
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                    {/* Présentation officielle (gauche) */}
                    <div className="lg:col-span-6 border-l-4 border-gid-gold pl-5 space-y-3">
                        <p className="text-lg font-bold text-gid-blue leading-snug">
                            GID-CONNECT est la plateforme officielle de présentation des parrains et filleuls du
                            Génie Informatique Décisionnel.
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                            Un moment unique pour créer des liens, partager des valeurs et bâtir ensemble une
                            grande famille académique entre les promotions de Niveau 1 et de Niveau 2.
                        </p>
                    </div>

                    {/* Carte dynamique Verrouillé / Publié (droite) */}
                    <div className="lg:col-span-6">
                        {loadingStatus ? (
                            <div className="h-32 rounded-2xl bg-slate-100 animate-pulse" />
                        ) : !status.resultats_publies ? (
                            <div className="bg-blue-50/80 border border-blue-100 rounded-2xl p-6 flex items-center gap-5 shadow-xs">
                                <div className="w-16 h-16 rounded-2xl bg-gid-blue/10 text-gid-blue flex items-center justify-center shrink-0">
                                    <Lock className="w-9 h-9" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-gid-blue">
                                        Les profils sont momentanément verrouillés.
                                    </h2>
                                    <p className="text-sm text-slate-600 mt-1">
                                        Ils seront accessibles après la révélation officielle des parrainages lors de
                                        la cérémonie.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                        <Unlock className="w-7 h-7" />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-bold text-emerald-950">
                                            Les parrainages sont officiellement publiés !
                                        </h2>
                                        <p className="text-sm text-emerald-800 mt-0.5">
                                            Consultez les profils des parrains et filleuls de l’édition {status.edition}.
                                        </p>
                                    </div>
                                </div>
                                <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-gid-blue text-gid-gold self-start sm:self-center">
                                    Portail actif (Étape 8)
                                </span>
                            </div>
                        )}
                    </div>
                </section>

                {/* 4. BANDEAU DES VALEURS + SIGNATURE DORÉE */}
                <section className="pt-6 border-t border-slate-100 flex flex-col lg:flex-row items-center justify-between gap-8">
                    <div className="flex flex-wrap items-center justify-center lg:justify-start gap-6 md:gap-8">
                        <ValueBadge icon={Handshake} label="Créer des liens" />
                        <div className="hidden sm:block h-8 w-px bg-slate-200" />
                        <ValueBadge icon={Star} label="Valoriser l’excellence" />
                        <div className="hidden sm:block h-8 w-px bg-slate-200" />
                        <ValueBadge icon={Users} label="Construire ensemble" />
                    </div>

                    <p className="text-2xl font-serif italic font-bold text-gid-gold tracking-wide select-none">
                        GID-CONNECT
                    </p>
                </section>
            </main>

            {/* 5. PIED DE PAGE BLEU PROFOND ET OR */}
            <footer className="relative bg-gid-blue text-white mt-6">
                <div className="h-1.5 w-full bg-gradient-to-r from-gid-gold via-amber-300 to-gid-gold" />

                <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
                    {/* Blason + Université de Douala */}
                    <div className="flex items-center gap-3.5">
                        {!missingImages.logoUd ? (
                            <img
                                src="/images/logo-ud.jpeg"
                                alt="Blason Université de Douala"
                                onError={() => markImageMissing('logoUd')}
                                className="w-12 h-12 rounded-full object-contain bg-white p-0.5 border border-gid-gold"
                            />
                        ) : (
                            <div className="w-12 h-12 rounded-full bg-white/10 border border-gid-gold text-gid-gold flex items-center justify-center font-bold text-xs shrink-0">
                                UD
                            </div>
                        )}
                        <div className="text-sm leading-snug">
                            <p className="font-bold text-white">Université de Douala</p>
                            <p className="text-slate-300 text-xs">Faculté des Sciences</p>
                        </div>
                    </div>

                    <div className="hidden md:block h-8 w-px bg-gid-gold/40" />

                    {/* Filière */}
                    <p className="text-sm font-semibold tracking-wide text-slate-100">
                        Génie Informatique Décisionnel
                    </p>

                    <div className="hidden md:block h-8 w-px bg-gid-gold/40" />

                    {/* Signature de clôture */}
                    <p className="text-sm font-serif italic text-gid-gold">
                        Plus qu’un parrainage, une communauté...
                    </p>
                </div>
            </footer>
        </div>
    );
}

function ValueBadge({ icon: Icon, label }) {
    return (
        <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-white border-2 border-gid-gold text-gid-blue flex items-center justify-center shadow-xs">
                <Icon className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-gid-blue">{label}</span>
        </div>
    );
}