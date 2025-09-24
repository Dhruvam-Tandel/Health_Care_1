const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { sequelize } = require('./config/database');
// Import models to ensure they are registered with Sequelize
require('./models');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const appointmentRoutes = require('./routes/appointments');
const medicalRecordRoutes = require('./routes/medicalRecords');
const diseaseRoutes = require('./routes/diseases');
const vitalsRoutes = require('./routes/vitals');
const logRoutes = require('./routes/logs');

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize Firebase Admin if env present
require('./config/firebaseAdmin').initializeFirebaseAdmin();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://your-domain.com'] 
    : ['http://localhost:3000'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Smart Health Manager API is running',
    timestamp: new Date().toISOString()
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/medical-records', medicalRecordRoutes);
app.use('/api/diseases', diseaseRoutes);
app.use('/api/vitals', vitalsRoutes);
app.use('/api/logs', logRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Database connection and server start
const startServer = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established successfully.');
    
    // Ensure new columns exist (safe auto-migration for dev/demo)
    try {
      const qi = sequelize.getQueryInterface();
      const table = await qi.describeTable('MedicalRecord');
      if (!table['disease_id']) {
        await qi.addColumn('MedicalRecord', 'disease_id', {
          type: require('sequelize').DataTypes.UUID,
          allowNull: true
        });
        console.log('🧩 Added column MedicalRecord.disease_id');
      }
    } catch (e) {
      console.warn('Schema check/add column skipped or failed:', e.message);
    }

    // Sync database (in development)
    if (process.env.NODE_ENV === 'development') {
      // Optional strategy: safe | alter | force
      const strategy = (process.env.DB_SYNC || 'safe').toLowerCase();
      if (strategy === 'force') {
        await sequelize.sync({ force: true });
      } else if (strategy === 'alter') {
        // Clean up any leftover backup tables from previous failed alter operations (SQLite)
        const backupTables = ['User_backup','Appointment_backup','MedicalRecord_backup','Vitals_backup','Disease_backup','ActivityLog_backup'];
        for (const table of backupTables) {
          try { await sequelize.query(`DROP TABLE IF EXISTS \`${table}\`;`); } catch (e) {}
        }
        await sequelize.sync({ alter: true });
      } else {
        await sequelize.sync();
      }
      console.log('✅ Database synchronized.');
    }
    
    app.listen(PORT, () => {
      console.log(`🚀 Smart Health Manager server running on port ${PORT}`);
      console.log(`📊 Environment: ${process.env.NODE_ENV}`);
      console.log(`🔗 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('❌ Unable to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app; 