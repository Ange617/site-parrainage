import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    Users,
    Upload,
    Shuffle,
    Sparkles,
    LogOut,
    ShieldCheck,
} from 'lucide-react';

const navItems = [
    { label: 'Tableau de bord', path: '/admin/dashboard', icon: LayoutDashboard, ready: true },
    { label: 'Participants', path: '/admin/participants', icon: Users, ready: false },
    { label: 'Import CSV', path: '/admin/import', icon: Upload, ready: false },
    { label: 'Tirage & Binômes', path: '/admin/tirage', icon: Shuffle, ready: false },
    { label: 'Mode Cérémonie', path: '/ceremonie', icon: Sparkles, ready: false },
];

export default function AdminLayout({ title, subtitle, children }) {
    const location = useLocation();
    const navigate = useNavigate();
    const admin = JSON.parse(localStorage.getItem('gid_admin_user') || '{}');

    const handleLogout = () => {
        localStorage.removeItem('gid_admin_token');
        localStorage.removeItem('gid_admin_user');
        navigate('/admin/login');
    };

    return (
        <div className="min-h-screen bg-slate-50 flex">
            {/* Barre latérale fixe */}
            <aside className="w-64 bg-gid-blue text-white flex flex-col justify-between border-r-4 border-gid-gold shrink-0">
                <div>
                    {/* Identité GID-CONNECT */}
                    <div className="px-5 py-6 border-b border-white/10">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gid-gold text-gid-blue font-bold flex items-center justify-center shrink-0">
                                GID
                            </div>
                            <div>
                                <h1 className="font-bold text-base tracking-wide">GID-CONNECT</h1>
                                <p className="text-[11px] text-gid-gold">Édition 2026–2027</p>
                            </div>
                        </div>
                        <p className="text-[11px] text-slate-300 italic mt-3">
                            « L’excellence commence par une connexion. »
                        </p>
                    </div>

                    {/* Menu de navigation */}
                    <nav className="p-3 space-y-1">
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = location.pathname === item.path;

                            if (!item.ready) {
                                return (
                                    <div
                                        key={item.path}
                                        title="Disponible aux prochaines étapes"
                                        className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-slate-400 cursor-not-allowed"
                                    >
                                        <span className="flex items-center gap-3">
                                            <Icon className="w-4 h-4" />
                                            {item.label}
                                        </span>
                                        <span className="text-[10px] uppercase tracking-wider bg-white/10 px-1.5 py-0.5 rounded">
                                            Bientôt
                                        </span>
                                    </div>
                                );
                            }

                            return (
                                <Link
                                    key={item.path}
                                    to={item.path}
                                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${isActive
                                            ? 'bg-gid-gold text-gid-blue shadow-sm'
                                            : 'text-slate-200 hover:bg-gid-blue-light'
                                        }`}
                                >
                                    <Icon className="w-4 h-4" />
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>
                </div>

                {/* Profil connecté + déconnexion */}
                <div className="p-4 border-t border-white/10 space-y-3">
                    <div className="flex items-center gap-2.5 text-xs">
                        <div className="w-8 h-8 rounded-full bg-gid-gold/20 border border-gid-gold flex items-center justify-center text-gid-gold shrink-0">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div className="overflow-hidden">
                            <p className="font-semibold text-white truncate">
                                {admin.nom || 'Administrateur'}
                            </p>
                            <p className="text-slate-300 truncate">{admin.email}</p>
                        </div>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="w-full py-2 px-3 bg-white/10 hover:bg-red-600 text-white text-xs font-medium rounded-lg transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        Se déconnecter
                    </button>
                </div>
            </aside>

            {/* Zone de contenu principale */}
            <div className="flex-1 flex flex-col min-w-0">
                <header className="bg-white border-b border-slate-200 px-8 py-5 flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-bold text-gid-blue">{title}</h2>
                        {subtitle && <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p>}
                    </div>
                    <span className="text-xs font-medium px-3 py-1.5 rounded-full bg-gid-blue/5 text-gid-blue border border-gid-blue/15">
                        Université de Douala • Filière GID
                    </span>
                </header>

                <main className="flex-1 p-8">{children}</main>
            </div>
        </div>
    );
}