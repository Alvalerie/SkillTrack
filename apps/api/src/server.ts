import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';

import authRoutes from './routes/auth.routes';
import courseRoutes from './routes/course.routes';
import enrollmentRoutes from './routes/enrollment.routes';
import categoryRoutes from './routes/category.routes';

const app = express();
const PORT = Number(process.env.PORT) || 4000;

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

// ==========================================
// CROSS-ORIGIN RESOURCE SHARING
// ==========================================

app.use(
  cors({
    origin: [
      'http://localhost:5173',
      'http://localhost:5174',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5174',
    ],
  }),
);

// ==========================================
// PARSE JSON REQUEST BODIES
// ==========================================

app.use(express.json({ limit: '1mb' }));

// ==========================================
// API HEALTH CHECK
// ==========================================

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'SkillTrack API is running!',
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// API ROUTES
// ==========================================

// Authentication routes
app.use('/api/auth', authRoutes);

// Course management routes
app.use('/api/courses', courseRoutes);

// Enrollment management routes
app.use('/api/enrollments', enrollmentRoutes);

// Category management routes
app.use('/api/categories', categoryRoutes);

// ==========================================
// HANDLE UNKNOWN ENDPOINTS
// ==========================================

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'API endpoint not found',
  });
});

// ==========================================
// START THE SERVER
// ==========================================

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SkillTrack API running at http://localhost:${PORT}`);
});