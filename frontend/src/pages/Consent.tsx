import { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Button, Card, Alert, Avatar } from 'antd';
import { SafetyOutlined, UserOutlined, MailOutlined, KeyOutlined, WarningOutlined } from '@ant-design/icons';
import axios from 'axios';
import { useAuth } from '../hooks/useAuth';

const SCOPE_META: Record<string, { label: string; icon: JSX.Element }> = {
  openid: { label: 'Verify your identity', icon: <SafetyOutlined className="text-indigo-500" /> },
  profile: { label: 'Access your name and profile picture', icon: <UserOutlined className="text-purple-500" /> },
  email: { label: 'Access your email address', icon: <MailOutlined className="text-blue-500" /> },
};

export default function ConsentPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState<'allow' | 'deny' | null>(null);

  const clientName = params.get('client_name') || 'An app';
  const logo = params.get('logo');
  const scopes = (params.get('scopes') || '').split(' ').filter(Boolean);

  async function respond(allowed: boolean) {
    setLoading(allowed ? 'allow' : 'deny');
    try {
      const token = localStorage.getItem('access_token');
      const res = await axios.post('/oauth/authorize', { allowed }, {
        headers: { Authorization: `Bearer ${token}` },
        withCredentials: true,
      });
      if (res.data.redirectUri) window.location.href = res.data.redirectUri;
      else navigate('/dashboard');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-sm animate-in">
        <Card className="rounded-2xl! !shadow-lg !border-gray-100" styles={{ body: { padding: 36 } }}>
          {/* App + user identity */}
          <div className="flex flex-col items-center mb-7">
            <div className="flex items-center gap-3 mb-5">
              {logo
                ? <img src={logo} alt="" className="w-14 h-14 rounded-2xl border border-gray-100 shadow-sm" />
                : <div className="w-14 h-14 rounded-2xl bg-indigo-50 flex items-center justify-center text-2xl">🔌</div>
              }
              <div className="flex flex-col gap-1 items-center">
                <span className="text-gray-300 text-xl">⇄</span>
              </div>
              <Avatar
                src={user?.avatarUrl}
                size={56}
                className="!bg-gradient-to-br from-indigo-500 to-purple-600 border-2 border-gray-100"
              >
                {(user?.displayName || user?.email || '?')[0].toUpperCase()}
              </Avatar>
            </div>
            <h1 className="text-xl font-bold text-center tracking-tight mb-2">
              {clientName} wants access
            </h1>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-full">
              <span className="text-xs text-gray-500">{user?.email || user?.displayName}</span>
            </div>
          </div>

          {/* Scopes */}
          <p className="text-xs text-gray-400 font-medium mb-3 uppercase tracking-widest">Requesting permissions</p>
          <div className="flex flex-col gap-2 mb-6">
            {scopes.map(s => {
              const meta = SCOPE_META[s] || { label: s, icon: <KeyOutlined /> };
              return (
                <div key={s} className="flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl">
                  <span className="text-base">{meta.icon}</span>
                  <span className="text-sm font-medium">{meta.label}</span>
                </div>
              );
            })}
          </div>

          <Alert
            message="Only allow if you trust this application"
            type="warning"
            icon={<WarningOutlined />}
            showIcon
            className="rounded-xl! mb-5"
          />

          <div className="flex gap-3">
            <Button block size="large" onClick={() => respond(false)} loading={loading === 'deny'} className="rounded-xl!">
              Deny
            </Button>
            <Button block size="large" type="primary" onClick={() => respond(true)} loading={loading === 'allow'} className="rounded-xl!">
              Allow access
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
