import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from '../hooks/useAuth';

export default function AuthCallback() {
  const [params] = useSearchParams();
  const { saveToken } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const token = params.get('token');
    const returnTo = params.get('return_to');
    if (token) {
      saveToken(token);
      if (returnTo) { window.location.href = returnTo; }
      else { navigate('/dashboard', { replace: true }); }
    } else {
      navigate('/auth/error', { replace: true });
    }
  }, []);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <Spin size="large" tip="Signing you in…" />
    </div>
  );
}
