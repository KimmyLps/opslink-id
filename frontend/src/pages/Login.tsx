import { useState } from 'react';
import { useNavigate, Navigate, useSearchParams } from 'react-router-dom';
import { Button, Form, Input, Alert, Divider } from 'antd';
import { MailOutlined, LockOutlined, UserOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useAuth } from '../hooks/useAuth';
import authApi from '../api/auth';

const PROVIDERS = [
  { name: 'google',   label: 'Google',   bg: '#fff',     color: '#3c4043', border: '#e0e0e0',
    icon: <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg> },
  { name: 'github',   label: 'GitHub',   bg: '#f6f8fa',  color: '#24292e', border: '#d0d7de',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="#24292e"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg> },
  { name: 'facebook', label: 'Facebook', bg: '#1877F2',  color: '#fff',    border: 'transparent',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg> },
  { name: 'line',     label: 'LINE',     bg: '#06C755',  color: '#fff',    border: 'transparent',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg> },
];

export default function LoginPage() {
  const { user, saveToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('return_to');
  const [mode, setMode] = useState<'social' | 'email'>('social');
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(values: { email: string; password: string; displayName?: string }) {
    setError('');
    setLoading(true);
    try {
      const data = await (isRegister
        ? authApi.register(values.email, values.password, values.displayName)
        : authApi.login(values.email, values.password));
      saveToken(data.accessToken);
      if (returnTo) { window.location.href = returnTo; } else { navigate('/dashboard'); }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    // ── full-page: soft warm-gray, no grid
    <div className="min-h-screen flex items-center justify-center bg-[#f4f4f2] px-6">

      {/* ── single wide card, horizontal split ── */}
      <div className="flex w-full max-w-[820px] rounded-3xl overflow-hidden shadow-xl animate-in">

        {/* LEFT — dark brand panel (narrow) */}
        <div className="w-[280px] shrink-0 bg-[#111210] flex flex-col justify-between p-9">
          {/* wordmark */}
          <div>
            <div className="mb-10">
              <img src="/steplink_id_logo2.png" alt="StepLink ID" className="h-12 w-auto" style={{ filter: 'brightness(0) invert(1)' }} />
            </div>

            <p className="text-white/90 text-[22px] font-bold leading-snug tracking-tight mb-3">
              One login.<br />Every app.
            </p>
            <p className="text-white/35 text-[13px] leading-relaxed">
              รวม OAuth ทุก provider ไว้ในที่เดียว พร้อมระบบ account linking อัตโนมัติ
            </p>
          </div>

          {/* bottom stats */}
          <div className="flex flex-col gap-3 mt-8">
            {[
              { n: '4', label: 'Providers' },
              { n: 'PKCE', label: 'OAuth 2.0' },
              { n: 'Auto', label: 'Account linking' },
            ].map(s => (
              <div key={s.label} className="flex items-center justify-between py-2.5 border-b border-white/8 last:border-0">
                <span className="text-white/35 text-xs">{s.label}</span>
                <span className="text-white/80 text-xs font-semibold">{s.n}</span>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT — form panel (white) */}
        <div className="flex-1 bg-white flex flex-col justify-center px-10 py-10">
          <div className="flex items-center gap-3 mb-7">
            <img src="/steplink_id_ico2.png" alt="" className="w-10 h-10 rounded-xl shadow-sm" />
            <div>
              <h2 className="text-[#111210] text-xl font-bold tracking-tight leading-tight">
                {isRegister ? 'สร้างบัญชีใหม่' : 'ยินดีต้อนรับกลับ'}
              </h2>
              <p className="text-gray-400 text-sm">
                {isRegister ? 'กรอกข้อมูลเพื่อเริ่มใช้งาน' : 'เข้าสู่ระบบเพื่อดำเนินการต่อ'}
              </p>
            </div>
          </div>

          {/* mode toggle */}
          <div className="flex gap-1 p-1 bg-gray-100 rounded-xl mb-6 self-start">
            {(['social', 'email'] as const).map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer border-none ${
                  mode === m ? 'bg-white text-gray-800 shadow-sm' : 'bg-transparent text-gray-400'
                }`}
              >
                {m === 'social' ? 'Social' : 'Email'}
              </button>
            ))}
          </div>

          {/* Social buttons — 2×2 grid */}
          {mode === 'social' && (
            <div className="grid grid-cols-2 gap-2.5">
              {PROVIDERS.map(p => (
                <a
                  key={p.name}
                  href={`/auth/${p.name}${returnTo ? `?return_to=${encodeURIComponent(returnTo)}` : ''}`}
                  className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all hover:shadow-md hover:-translate-y-0.5 duration-150"
                  style={{ background: p.bg, color: p.color, border: `1px solid ${p.border}` }}
                >
                  {p.icon}
                  {p.label}
                </a>
              ))}
            </div>
          )}

          {/* Email form */}
          {mode === 'email' && (
            <Form form={form} layout="vertical" onFinish={handleSubmit} requiredMark={false}>
              {isRegister && (
                <Form.Item name="displayName" label={<span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">ชื่อที่แสดง</span>}>
                  <Input prefix={<UserOutlined className="text-gray-300" />} placeholder="ชื่อของคุณ" size="large" className="rounded-xl!" />
                </Form.Item>
              )}
              <Form.Item name="email" label={<span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">อีเมล</span>} rules={[{ required: true, type: 'email' }]}>
                <Input prefix={<MailOutlined className="text-gray-300" />} placeholder="you@example.com" size="large" className="rounded-xl!" />
              </Form.Item>
              <Form.Item name="password" label={<span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">รหัสผ่าน</span>} rules={[{ required: true, min: 6 }]}>
                <Input.Password prefix={<LockOutlined className="text-gray-300" />} placeholder="••••••••" size="large" className="rounded-xl!" />
              </Form.Item>
              {error && <Alert message={error} type="error" showIcon className="mb-4 rounded-xl!" />}
              <Button
                type="primary" htmlType="submit" size="large" block loading={loading}
                icon={<ArrowRightOutlined />}
                className="rounded-xl! !h-11 !font-semibold"
              >
                {isRegister ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
              </Button>
            </Form>
          )}

          <Divider className="!my-6" />

          <p className="text-center text-sm text-gray-400">
            {isRegister ? 'มีบัญชีแล้ว? ' : 'ยังไม่มีบัญชี? '}
            <button
              type="button"
              onClick={() => { setIsRegister(r => !r); setError(''); form.resetFields(); setMode('email'); }}
              className="font-semibold cursor-pointer bg-transparent border-none text-sm text-[#0d9488] hover:text-[#0f766e]"
            >
              {isRegister ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
