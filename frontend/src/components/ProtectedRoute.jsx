import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children }) {
    const token = localStorage.getItem('gid_admin_token');

    if (!token) {
        return <Navigate to="/admin/login" replace />;
    }

    return children;
}