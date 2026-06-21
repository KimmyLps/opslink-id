import { useState } from 'react';
import { Button, Tag, Avatar, Tooltip, message } from 'antd';
import { LogoutOutlined, SettingOutlined, LinkOutlined, DisconnectOutlined } from '@ant-design/icons';
import { useAuth } from '../hooks/useAuth';
import authApi from '../api/auth';
import type { ProviderInfo } from '../types';

const PROVIDERS: Record<string, { label: string; color: string; icon: JSX.Element }> = {
  google: {
    label: 'Google', color: '#EA4335',
    icon: <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>,
  },
  github: {
    label: 'GitHub', color: '#24292e',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="#24292e"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>,
  },
  facebook: {
    label: 'Facebook', color: '#1877F2',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="#1877F2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>,
  },
  line: {
    label: 'LINE', color: '#06C755',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="#06C755"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>,
  },
};

export default function DashboardPage() {
  const { user, setUser, logout } = useAuth();
  const [unlinking, setUnlinking] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [messageApi, contextHolder] = message.useMessage();

  if (!user) return null;
  const linkedNames = user.providers.map((p: ProviderInfo) => p.name);

  async function handleSyncProvider(provider: string) {
    setSyncing(true);
    try {
      const data = await authApi.syncProvider(provider);
      setUser(data.user);
      messageApi.success(`ใช้ข้อมูลจาก ${PROVIDERS[provider]?.label} แล้ว`);
    } catch (err: any) {
      messageApi.error(err.response?.data?.error || 'Failed to sync');
    } finally {
      setSyncing(false);
    }
  }

  async function handleConnect(provider: string) {
    setConnecting(provider);
    try {
      await authApi.linkInit(provider);
      window.location.href = `/auth/${provider}`;
    } catch (err: any) {
      messageApi.error(err.response?.data?.error || 'Failed to initiate connection');
      setConnecting(null);
    }
  }

  async function handleUnlink(provider: string) {
    setUnlinking(provider);
    try {
      const data = await authApi.unlinkProvider(provider);
      setUser(data.user);
      messageApi.success(`${PROVIDERS[provider]?.label} unlinked`);
    } catch (err: any) {
      messageApi.error(err.response?.data?.error || 'Failed to unlink');
    } finally {
      setUnlinking(null);
    }
  }

  const initials = (user.display_name || user.email || '?')[0].toUpperCase();

  return (
    <div className="min-h-screen bg-gray-50">
      {contextHolder}

      {/* Topbar */}
      <header className="bg-white border-b border-gray-100 px-8 h-14 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <img src="/steplink_id_ico2.png" alt="" className="w-7 h-7 rounded-lg" />
          <span className="font-extrabold text-[15px] tracking-tight text-[#111210]">StepLink ID</span>
        </div>
        <div className="flex items-center gap-2">
          {user.role === 'admin' && (
            <a href="/admin">
              <Button icon={<SettingOutlined />} size="small">Admin Panel</Button>
            </a>
          )}
          <Button icon={<LogoutOutlined />} size="small" onClick={logout}>Sign out</Button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-10 animate-in">
        {/* Profile card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-7 mb-5">
          <div className="flex items-center gap-5">
            <div className="relative">
              {user.avatar_url
                ? <img src={user.avatar_url} alt="" className="w-16 h-16 rounded-full object-cover ring-2 ring-gray-100" />
                : <Avatar size={64} style={{ background: '#0d9488' }} className="text-2xl! font-bold">{initials}</Avatar>
              }
              <span className="absolute bottom-0 right-0 w-4 h-4 bg-green-400 border-2 border-white rounded-full" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h1 className="text-lg font-bold tracking-tight">{user.display_name || 'No name set'}</h1>
                <Tag color={user.role === 'admin' ? 'success' : 'default'} className="m-0! capitalize">{user.role}</Tag>
              </div>
              <p className="text-gray-500 text-sm">{user.email || user.phone || 'No email'}</p>
              {user.last_login_at && (
                <p className="text-gray-400 text-xs mt-1">
                  Last sign in · {new Date(user.last_login_at).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
              )}
            </div>
          </div>

          {/* Profile source selector */}
          {user.providers.length > 0 && (
            <div className="mt-5 pt-5 border-t border-gray-100">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                ใช้ข้อมูลโปรไฟล์จาก
              </p>
              <div className="flex flex-wrap gap-2">
                {user.providers.map((p: ProviderInfo) => {
                  const meta = PROVIDERS[p.name];
                  return (
                    <Tooltip key={p.name} title={`ใช้ชื่อและรูปจาก ${meta?.label}`}>
                      <button
                        onClick={() => handleSyncProvider(p.name)}
                        disabled={syncing}
                        className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-white hover:border-gray-300 hover:shadow-sm transition-all cursor-pointer text-sm font-medium text-gray-700 disabled:opacity-50"
                      >
                        <span className="w-4 h-4 shrink-0">{meta?.icon}</span>
                        {p.display_name || meta?.label}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Connected accounts */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="mb-5">
            <h2 className="font-bold text-[15px]">Connected accounts</h2>
            <p className="text-gray-400 text-sm mt-0.5">Manage social accounts linked to your identity.</p>
          </div>
          <div className="flex flex-col gap-3">
            {Object.entries(PROVIDERS).map(([key, p]) => {
              const linked = linkedNames.includes(key as ProviderInfo['name']);
              const info = user.providers.find((x: ProviderInfo) => x.name === key);
              return (
                <div key={key} className={`flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all ${linked ? 'border-gray-100 bg-white' : 'border-dashed border-gray-200 bg-gray-50'}`}>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${p.color}18` }}>
                    {p.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm">{p.label}</p>
                    {linked && info && (
                      <p className="text-xs text-gray-400 truncate mt-0.5">{info.display_name || info.email || 'Connected'}</p>
                    )}
                  </div>
                  {linked ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <Tag color="success" className="m-0!">Connected</Tag>
                      <Tooltip title="Unlink this account">
                        <Button
                          danger size="small" icon={<DisconnectOutlined />}
                          loading={unlinking === key}
                          onClick={() => handleUnlink(key)}
                        >Unlink</Button>
                      </Tooltip>
                    </div>
                  ) : (
                    <Button
                      size="small" icon={<LinkOutlined />}
                      loading={connecting === key}
                      onClick={() => handleConnect(key)}
                    >Connect</Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
