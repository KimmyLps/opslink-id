export interface ProviderInfo {
  name: 'google' | 'github' | 'facebook' | 'line';
  display_name?: string;
  email?: string;
  avatar_url?: string;
  linked_at: string;
}

export interface User {
  id: string;
  email?: string;
  email_verified: boolean;
  phone?: string;
  phone_verified: boolean;
  display_name?: string;
  avatar_url?: string;
  locale?: string;
  role: 'user' | 'admin';
  providers: ProviderInfo[];
  last_login_at?: string;
  created_at: string;
}

export interface Client {
  _id: string;
  client_id: string;
  name: string;
  description?: string;
  logo_url?: string;
  redirect_uris: string[];
  allowed_scopes: string[];
  is_active: boolean;
  owner_id?: { display_name?: string; email?: string };
  createdAt: string;
}

export interface AdminUser extends User {
  _id: string;
  is_active: boolean;
  login_count: number;
}
