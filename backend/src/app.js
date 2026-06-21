import 'dotenv/config';
import express from 'express';
import session from 'express-session';
import passport from 'passport';
import cors from 'cors';
import helmet from 'helmet';

import connectDatabase from './config/database.js';
import './config/passport.js';

import authRoutes from './routes/auth.js';
import oauthServerRoutes from './routes/oauthServer.js';
import adminRoutes from './routes/admin.js';

const app = express();

app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { secure: process.env.NODE_ENV === 'production', httpOnly: true, maxAge: 10 * 60 * 1000 },
}));

app.use(passport.initialize());
app.use(passport.session());

app.use('/auth', authRoutes);
app.use('/oauth', oauthServerRoutes);
app.use('/admin', adminRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 4000;
connectDatabase()
  .then(() => app.listen(PORT, () => console.log(`StepLink ID backend running on port ${PORT}`)))
  .catch(err => { console.error('MongoDB connection failed:', err); process.exit(1); });
