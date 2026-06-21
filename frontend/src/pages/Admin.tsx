import { useState, useEffect } from 'react';
import {
  Table, Button, Tag, Avatar, Input, Tabs, Card, Statistic, Form,
  Alert, Popconfirm, Space, Badge, message, Tooltip,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  UserOutlined, AppstoreOutlined, LogoutOutlined,
  CrownOutlined, StopOutlined, DeleteOutlined, ReloadOutlined, PlusOutlined,
} from '@ant-design/icons';
import { useAuth } from '../hooks/useAuth';
import { adminApi } from '../api/admin';
import type { AdminUser, Client } from '../types';

const PROVIDER_COLORS: Record<string, string> = {
  google: '#EA4335', github: '#24292e', facebook: '#1877F2', line: '#06C755',
};

export default function AdminPage() {
  const { logout } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [createdSecret, setCreatedSecret] = useState<{ client_id: string; secret: string } | null>(null);
  const [rotatedSecret, setRotatedSecret] = useState<string | null>(null);
  const [form] = Form.useForm();
  const [messageApi, contextHolder] = message.useMessage();

  useEffect(() => { fetchUsers(); }, [search]);

  async function fetchUsers() {
    setLoadingUsers(true);
    const data = await adminApi.getUsers({ search }).catch(() => ({ users: [] as AdminUser[], total: 0 }));
    setUsers(data.users);
    setLoadingUsers(false);
  }
  async function fetchClients() {
    const data = await adminApi.getClients().catch(() => ({ clients: [] as Client[] }));
    setClients(data.clients);
  }
  async function toggleRole(u: AdminUser) {
    const data = await adminApi.updateRole(u._id, u.role === 'admin' ? 'user' : 'admin');
    setUsers(prev => prev.map(x => x._id === u._id ? { ...x, ...data.user } : x));
    messageApi.success('Role updated');
  }
  async function toggleActive(u: AdminUser) {
    const data = await adminApi.toggleActive(u._id, !u.is_active);
    setUsers(prev => prev.map(x => x._id === u._id ? { ...x, ...data.user } : x));
    messageApi.success(data.user.is_active ? 'User activated' : 'User banned');
  }
  async function deleteUser(id: string) {
    await adminApi.deleteUser(id);
    setUsers(prev => prev.filter(x => x._id !== id));
    messageApi.success('User deleted');
  }
  async function createClient(values: { name: string; description?: string; redirect_uris: string }) {
    const uris = values.redirect_uris.split(',').map(s => s.trim()).filter(Boolean);
    const data = await adminApi.createClient({ name: values.name, description: values.description, redirect_uris: uris });
    setCreatedSecret({ client_id: data.client.client_id, secret: data.rawSecret });
    form.resetFields();
    fetchClients();
  }
  async function rotateSecret(id: string) {
    const data = await adminApi.rotateSecret(id);
    setRotatedSecret(data.rawSecret);
    messageApi.success('Secret rotated');
  }
  async function deleteClient(id: string) {
    await adminApi.deleteClient(id);
    setClients(prev => prev.filter(x => x._id !== id));
    messageApi.success('Client deleted');
  }

  const userColumns: ColumnsType<AdminUser> = [
    {
      title: 'User', key: 'user', render: (_, u) => (
        <div className="flex items-center gap-3">
          {u.avatarUrl
            ? <img src={u.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
            : <Avatar style={{ background: '#0d9488' }} className="text-sm! shrink-0">{(u.display_name || u.email || '?')[0].toUpperCase()}</Avatar>
          }
          <div>
            <p className="font-semibold text-sm leading-tight">{u.display_name || '—'}</p>
            <p className="text-gray-400 text-xs">{u.email || '—'}</p>
          </div>
        </div>
      ),
    },
    {
      title: 'Providers', key: 'providers', render: (_, u) => (
        <div className="flex gap-1">
          {u.providers?.map(p => (
            <Tooltip key={p.name} title={p.name}>
              <span className="w-5 h-5 rounded-full inline-block" style={{ background: PROVIDER_COLORS[p.name] || '#ccc' }} />
            </Tooltip>
          ))}
        </div>
      ),
    },
    {
      title: 'Role', key: 'role', render: (_, u) => (
        <Tag color={u.role === 'admin' ? 'purple' : 'default'} className="capitalize">{u.role}</Tag>
      ),
    },
    {
      title: 'Status', key: 'status', render: (_, u) => (
        <Badge status={u.is_active ? 'success' : 'error'} text={u.is_active ? 'Active' : 'Banned'} />
      ),
    },
    { title: 'Logins', dataIndex: 'loginCount', key: 'loginCount', render: v => <span className="tabular-nums text-sm">{v}</span> },
    {
      title: '', key: 'actions', render: (_, u) => (
        <Space size="small">
          <Popconfirm title={`${u.role === 'admin' ? 'Demote to user' : 'Promote to admin'}?`} onConfirm={() => toggleRole(u)}>
            <Button size="small" icon={<CrownOutlined />}>{u.role === 'admin' ? 'Demote' : 'Promote'}</Button>
          </Popconfirm>
          <Popconfirm title={u.is_active ? 'Ban this user?' : 'Unban this user?'} onConfirm={() => toggleActive(u)}>
            <Button size="small" icon={<StopOutlined />}>{u.is_active ? 'Ban' : 'Unban'}</Button>
          </Popconfirm>
          <Popconfirm title="Delete permanently?" onConfirm={() => deleteUser(u._id)} okType="danger">
            <Button size="small" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {contextHolder}

      {/* Topbar */}
      <header className="bg-white border-b border-gray-100 px-8 h-14 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <img src="/steplink_id_ico2.png" alt="" className="w-7 h-7 rounded-lg" />
          <span className="font-extrabold text-[15px] tracking-tight text-[#111210]">StepLink ID</span>
          <span className="text-gray-300 mx-1">›</span>
          <span className="text-sm font-semibold text-gray-400">Admin</span>
        </div>
        <Space>
          <a href="/dashboard"><Button size="small" icon={<UserOutlined />}>My Account</Button></a>
          <Button size="small" icon={<LogoutOutlined />} onClick={logout}>Sign out</Button>
        </Space>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 animate-in">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <Card className="rounded-2xl! !border-gray-100 !shadow-sm">
            <Statistic title="Total Users" value={users.length} prefix={<UserOutlined className="text-indigo-500" />} />
          </Card>
          <Card className="rounded-2xl! !border-gray-100 !shadow-sm">
            <Statistic title="Active Users" value={users.filter(u => u.is_active).length} prefix={<span className="text-green-500">✓</span>} valueStyle={{ color: '#10b981' }} />
          </Card>
          <Card className="rounded-2xl! !border-gray-100 !shadow-sm">
            <Statistic title="Client Apps" value={clients.length} prefix={<AppstoreOutlined className="text-amber-500" />} />
          </Card>
        </div>

        <Tabs
          defaultActiveKey="users"
          onChange={k => k === 'clients' && fetchClients()}
          items={[
            {
              key: 'users',
              label: <span><UserOutlined /> Users</span>,
              children: (
                <div className="animate-in">
                  <Input.Search
                    placeholder="Search by email or name…"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    className="mb-4 max-w-sm!"
                    allowClear
                  />
                  <Card className="rounded-2xl! !border-gray-100 !shadow-sm !p-0 overflow-hidden">
                    <Table
                      dataSource={users}
                      columns={userColumns}
                      rowKey="_id"
                      loading={loadingUsers}
                      pagination={{ pageSize: 15, showSizeChanger: false }}
                      size="middle"
                    />
                  </Card>
                </div>
              ),
            },
            {
              key: 'clients',
              label: <span><AppstoreOutlined /> Client Apps</span>,
              children: (
                <div className="animate-in">
                  {createdSecret && (
                    <Alert
                      className="mb-4 rounded-xl!"
                      type="success"
                      closable
                      onClose={() => setCreatedSecret(null)}
                      message="Client created — save these credentials now"
                      description={
                        <div className="mt-1 space-y-1 font-mono text-xs">
                          <div><strong>Client ID:</strong> {createdSecret.client_id}</div>
                          <div><strong>Client Secret:</strong> {createdSecret.secret}</div>
                        </div>
                      }
                    />
                  )}
                  {rotatedSecret && (
                    <Alert
                      className="mb-4 rounded-xl!"
                      type="warning"
                      closable
                      onClose={() => setRotatedSecret(null)}
                      message="New client secret — save now, will not be shown again"
                      description={<code className="text-xs mt-1 block">{rotatedSecret}</code>}
                    />
                  )}

                  {/* Create form */}
                  <Card className="rounded-2xl! !border-gray-100 !shadow-sm mb-5" title={<span className="font-bold">Register new client app</span>}>
                    <Form form={form} layout="vertical" onFinish={createClient} requiredMark={false}>
                      <div className="grid grid-cols-2 gap-x-5">
                        <Form.Item name="name" label="App name" rules={[{ required: true }]}>
                          <Input placeholder="My App" />
                        </Form.Item>
                        <Form.Item name="description" label="Description">
                          <Input placeholder="Optional" />
                        </Form.Item>
                        <Form.Item name="redirect_uris" label="Redirect URIs (comma-separated)" className="col-span-2" rules={[{ required: true }]}>
                          <Input placeholder="https://myapp.com/callback, http://localhost:3001/callback" />
                        </Form.Item>
                      </div>
                      <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>Register client</Button>
                    </Form>
                  </Card>

                  {/* Client list */}
                  <div className="flex flex-col gap-3">
                    {clients.length === 0
                      ? <Card className="rounded-2xl! !border-gray-100 !shadow-sm !text-center !text-gray-400 !py-8">No clients registered yet</Card>
                      : clients.map(c => (
                        <Card key={c._id} className="rounded-2xl! !border-gray-100 !shadow-sm">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-bold text-[15px]">{c.name}</span>
                                <Tag color={c.is_active ? 'success' : 'error'}>{c.is_active ? 'Active' : 'Inactive'}</Tag>
                              </div>
                              {c.description && <p className="text-sm text-gray-400 mb-1">{c.description}</p>}
                              <code className="text-xs text-gray-400 block">{c.client_id}</code>
                              <p className="text-xs text-gray-400 mt-0.5">↪ {c.redirect_uris.join('  ·  ')}</p>
                            </div>
                            <Space>
                              <Popconfirm title="Rotate secret? Old one stops working." onConfirm={() => rotateSecret(c._id)}>
                                <Button size="small" icon={<ReloadOutlined />}>Rotate secret</Button>
                              </Popconfirm>
                              <Popconfirm title="Delete this client?" onConfirm={() => deleteClient(c._id)} okType="danger">
                                <Button size="small" danger icon={<DeleteOutlined />}>Delete</Button>
                              </Popconfirm>
                            </Space>
                          </div>
                        </Card>
                      ))
                    }
                  </div>
                </div>
              ),
            },
          ]}
        />
      </main>
    </div>
  );
}
