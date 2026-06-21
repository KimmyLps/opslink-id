import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import User from '../models/User.js';
import Client from '../models/Client.js';
import authenticate from '../middleware/authenticate.js';
import requireAdmin from '../middleware/requireAdmin.js';

const router = Router();
router.use(authenticate, requireAdmin);

// ── Users ─────────────────────────────────────────────────────────────────────
router.get('/users', async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const filter = search
      ? { $or: [{ email: new RegExp(search, 'i') }, { display_name: new RegExp(search, 'i') }] }
      : {};
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-password_hash -providers.access_token -providers.refresh_token -providers.raw')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(Number(limit)),
      User.countDocuments(filter),
    ]);
    res.json({ users, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select('-password_hash');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: user.toPublic() });
  } catch (err) { next(err); }
});

router.patch('/users/:id/active', async (req, res, next) => {
  try {
    const { is_active } = req.body;
    const user = await User.findByIdAndUpdate(req.params.id, { is_active }, { new: true }).select('-password_hash');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: user.toPublic() });
  } catch (err) { next(err); }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) return res.status(400).json({ error: 'Cannot delete your own account' });
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ── Clients ───────────────────────────────────────────────────────────────────
router.get('/clients', async (req, res, next) => {
  try {
    const clients = await Client.find()
      .populate('owner_id', 'display_name email')
      .sort({ createdAt: -1 });
    res.json({ clients: clients.map(c => ({ ...c.toObject(), client_secret: undefined })) });
  } catch (err) { next(err); }
});

router.post('/clients', async (req, res, next) => {
  try {
    const { name, description, logo_url, redirect_uris, allowed_scopes, token_expiry } = req.body;
    if (!name || !redirect_uris?.length) return res.status(400).json({ error: 'name and redirect_uris required' });
    const rawSecret = crypto.randomBytes(32).toString('hex');
    const client_id = uuidv4();
    const client_secret = await bcrypt.hash(rawSecret, 10);
    const client = await Client.create({
      client_id,
      client_secret,
      name,
      description,
      logo_url,
      redirect_uris,
      allowed_scopes: allowed_scopes || ['openid', 'profile', 'email'],
      token_expiry: token_expiry || {},
      owner_id: req.user._id,
    });
    res.status(201).json({ client: { ...client.toObject(), client_secret: undefined }, rawSecret });
  } catch (err) { next(err); }
});

router.put('/clients/:id', async (req, res, next) => {
  try {
    const { name, description, logo_url, redirect_uris, allowed_scopes, token_expiry, is_active } = req.body;
    const client = await Client.findByIdAndUpdate(
      req.params.id,
      { name, description, logo_url, redirect_uris, allowed_scopes, token_expiry, is_active },
      { new: true }
    );
    if (!client) return res.status(404).json({ error: 'Client not found' });
    res.json({ client: { ...client.toObject(), client_secret: undefined } });
  } catch (err) { next(err); }
});

router.post('/clients/:id/rotate-secret', async (req, res, next) => {
  try {
    const rawSecret = crypto.randomBytes(32).toString('hex');
    const client_secret = await bcrypt.hash(rawSecret, 10);
    const client = await Client.findByIdAndUpdate(req.params.id, { client_secret }, { new: true });
    if (!client) return res.status(404).json({ error: 'Client not found' });
    res.json({ rawSecret });
  } catch (err) { next(err); }
});

router.delete('/clients/:id', async (req, res, next) => {
  try {
    const client = await Client.findByIdAndDelete(req.params.id);
    if (!client) return res.status(404).json({ error: 'Client not found' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
