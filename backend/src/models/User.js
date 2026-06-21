import mongoose from 'mongoose';

const providerSchema = new mongoose.Schema({
  name: { type: String, required: true, enum: ['google', 'github', 'facebook', 'line'] },
  provider_id: { type: String, required: true },
  display_name: String,
  given_name: String,
  family_name: String,
  email: String,
  email_verified: Boolean,
  avatar_url: String,
  username: String,
  locale: String,
  bio: String,
  website: String,
  location: String,
  phone: String,
  access_token: String,
  refresh_token: String,
  token_expires_at: Date,
  scopes: [String],
  raw: mongoose.Schema.Types.Mixed,
  linked_at: { type: Date, default: Date.now },
  last_used_at: Date,
}, { _id: false });

const userSchema = new mongoose.Schema({
  email: { type: String, sparse: true, unique: true, lowercase: true, trim: true },
  email_verified: { type: Boolean, default: false },
  phone: { type: String, sparse: true, unique: true, trim: true },
  phone_verified: { type: Boolean, default: false },
  password_hash: String,

  display_name: String,
  avatar_url: String,
  locale: String,

  providers: [providerSchema],

  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  is_active: { type: Boolean, default: true },
  last_login_at: Date,
  last_login_provider: String,
  login_count: { type: Number, default: 0 },
}, { timestamps: true });

userSchema.index({ 'providers.name': 1, 'providers.provider_id': 1 }, { unique: true, sparse: true });
userSchema.index({ role: 1 });

userSchema.methods.toPublic = function () {
  return {
    id: this._id,
    email: this.email,
    email_verified: this.email_verified,
    phone: this.phone,
    phone_verified: this.phone_verified,
    display_name: this.display_name,
    avatar_url: this.avatar_url,
    locale: this.locale,
    role: this.role,
    providers: this.providers.map(p => ({
      name: p.name,
      display_name: p.display_name,
      email: p.email,
      avatar_url: p.avatar_url,
      linked_at: p.linked_at,
    })),
    last_login_at: this.last_login_at,
    created_at: this.createdAt,
  };
};

export default mongoose.model('User', userSchema, 'users');
