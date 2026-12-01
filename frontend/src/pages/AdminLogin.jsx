import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, Mail, Eye, EyeOff, ArrowLeft } from 'lucide-react';

export default function AdminLogin() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await fetch('http://localhost:5000/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Échec de la connexion.');
            }

            // Stockage du jeton JWT et des informations de session
            localStorage.setItem('gid_admin_token', data.token);
            localStorage.setItem('gid_admin_user', JSON.stringify(data.admin));

            navigate('/admin/dashboard');
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
            {/* Bandeau supérieur bleu profond et or */}
            <header className="bg-gid-blue text-white border-b-4 border-gid-gold px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gid-gold text-gid-blue font-bold flex items-center justify-center">
                        GID
                    </div>
                    <div>
                        <h1 className="font-bold text-lg tracking-wide">GID-CONNECT</h1>
                        <p className="text-xs text-gid-gold italic">
                            L’excellence commence par une connexion.
                        </p>
                    </div>
                </div>

                <a
                    href="/"
                    className="text-sm text-slate-200 hover:text-gid-gold flex items-center gap-1 transition"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Espace public
                </a>
            </header>

            {/* Carte centrale de connexion */}
            <main className="flex-1 flex items-center justify-center px-4 py-12">
                <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
                    <div className="bg-gid-blue px-6 py-6 text-center border-b-2 border-gid-gold">
                        <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-gid-gold/20 border border-gid-gold flex items-center justify-center">
                            <ShieldCheck className="w-6 h-6 text-gid-gold" />
                        </div>
                        <h2 className="text-xl font-bold text-white">Espace Administration</h2>
                        <p className="text-xs text-slate-300 mt-1">
                            Parrainage Académique 2026–2027 • Filière GID
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="p-6 space-y-5">
                        {error && (
                            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm text-center">
                                {error}
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-semibold text-gid-blue mb-1.5">
                                Adresse e-mail
                            </label>
                            <div className="relative">
                                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="admin@gid-connect.cm"
                                    className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue focus:ring-1 focus:ring-gid-blue"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gid-blue mb-1.5">
                                Mot de passe
                            </label>
                            <div className="relative">
                                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••••••"
                                    className="w-full pl-10 pr-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-gid-blue focus:ring-1 focus:ring-gid-blue"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-3 text-slate-400 hover:text-gid-blue"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-2.5 px-4 bg-gid-blue hover:bg-gid-blue-light text-white font-semibold rounded-lg shadow transition flex items-center justify-center gap-2 border-b-2 border-gid-gold disabled:opacity-60 cursor-pointer"
                        >
                            {loading ? 'Vérification...' : 'Se connecter'}
                        </button>
                    </form>
                </div>
            </main>

            {/* Pied de page Université de Douala */}
            <footer className="bg-gid-blue text-slate-300 text-xs text-center py-3 border-t-2 border-gid-gold">
                Université de Douala • Faculté des Sciences • Génie Informatique Décisionnel
            </footer>
        </div>
    );
}