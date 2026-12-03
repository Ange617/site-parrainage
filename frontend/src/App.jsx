import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import AdminParticipants from './pages/AdminParticipants';
import AdminImport from './pages/AdminImport';
import AdminTirage from './pages/AdminTirage';
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Interface visiteur publique */}
        <Route path="/" element={<Home />} />

        {/* Espace administration */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/participants"
          element={
            <ProtectedRoute>
              <AdminParticipants />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/import"
          element={
            <ProtectedRoute>
              <AdminImport />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/tirage"
          element={
            <ProtectedRoute>
              <AdminTirage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}