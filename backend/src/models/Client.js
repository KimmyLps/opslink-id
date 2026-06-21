import mongoose from 'mongoose';

const clientSchema = new mongoose.Schema({
  client_id: { type: String, required: true, unique: true },
  client_secret: { type: String, required: true },
  name: { type: String, required: true },
  description: String,
  logo_url: String,

  redirect_uris: [{ type: String, required: true }],
  allowed_scopes: { type: [String], default: ['openid', 'profile', 'email'] },
  grant_types: { type: [String], default: ['authorization_code', 'refresh_token'] },
  token_expiry: {
    access_token: { type: Number, default: 900 },
    refresh_token: { type: Number, default: 604800 },
  },

  owner_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  is_active: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.model('Client', clientSchema, 'clients');
