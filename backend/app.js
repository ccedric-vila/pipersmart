const express = require('express');
const cors = require('cors');

const app = express();

// ========== DYNAMIC CORS CONFIGURATION ==========
const corsOptions = {
  origin: function (origin, callback) {
    // Development: Allow all origins
    if (process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    
    // Production: Only allow specific origins
    const allowedOrigins = [
      'https://your-production-domain.com', // Your production frontend
      'https://admin.your-domain.com'       // Your admin panel
    ];
    
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn('CORS blocked origin:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  exposedHeaders: ['Content-Length', 'Authorization'],
  maxAge: 86400,
};

app.use(cors(corsOptions));

// ========== BODY PARSING ==========
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ========== ROOT (HEALTH) ==========
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Backend server is running',
    health: '/api/v1/health'
  });
});

// ========== USER ROUTES ==========
const userRoutes = require('./routes/User');
app.use('/api/v1/users', userRoutes);

// ========== PREDICT ROUTES ==========
const predictRoutes = require('./routes/Predict');
app.use('/api/v1/predict', predictRoutes);

// ========== NOTIFICATION ROUTES ==========
const notificationRoutes = require('./routes/Notification');
app.use('/api/v1', notificationRoutes);

// ========== FORUM ROUTES ==========
const forumRoutes = require('./routes/Forum');
app.use('/api/v1/forum', forumRoutes);

// ========== CHAT ROUTES ==========
const chatRoutes = require('./routes/Chat');
app.use('/api/v1/chat', chatRoutes);

const piperbotRoutes = require('./routes/Piperbot');
app.use('/api/v1/piperbot', piperbotRoutes);

// ========== NOTE ROUTES ==========
const noteRoutes = require('./routes/Note');
app.use('/api/v1/notes', noteRoutes);

// ========== MACROMAPPING ROUTES ==========
const macromappingRoutes = require('./routes/Macromapping');
app.use('/api/v1/macromapping', macromappingRoutes);

// ========== RECENT ACTIVITIES ROUTES ==========
const recentActivitiesRoutes = require('./routes/recentActivities');
app.use('/api/v1/activities', recentActivitiesRoutes);

// ========== EXPORT ROUTES ==========
const exportRoutes = require('./routes/Export');
app.use('/api/v1/export', exportRoutes);

// ========== MARKETPLACE ROUTES ==========
const marketplaceRoutes = require('./routes/Marketplace');
app.use('/api/v1/marketplace', marketplaceRoutes);

// ========== HEALTH CHECK ==========
app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Backend server is running!',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    port: process.env.PORT,
    clientOrigin: req.headers.origin || 'No origin (likely mobile app)',
    clientIP: req.ip
  });
});

module.exports = app;
