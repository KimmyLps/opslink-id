import mongoose from 'mongoose';

const refreshTokenSchema = new mongoose.Schema({
  token: { type: String, required: true, unique: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  client_id: { type: String, default: null },
  scopes: [String],
  is_revoked: { type: Boolean, default: false },
  expires_at: { type: Date, required: true },
  last_used_at: Date,
}, { timestamps: true });

refreshTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });
refreshTokenSchema.index({ user_id: 1 });

export default mongoose.model('RefreshToken', refreshTokenSchema, 'refresh_tokens');
