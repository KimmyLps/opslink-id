import mongoose from 'mongoose';

const authorizationCodeSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true },
  client_id: { type: String, required: true },
  user_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  redirect_uri: { type: String, required: true },
  scopes: [String],
  code_challenge: String,
  code_challenge_method: { type: String, enum: ['S256', 'plain'] },
  expires_at: { type: Date, required: true },
  used: { type: Boolean, default: false },
}, { timestamps: true });

authorizationCodeSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('AuthorizationCode', authorizationCodeSchema, 'authorization_codes');
