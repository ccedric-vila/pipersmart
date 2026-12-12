const User = require('../models/User');
const jwt = require("jsonwebtoken")

exports.isAuthenticatedUser = async (req, res, next) => {
    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        console.log('❌ No Authorization header or invalid format');
        return res.status(401).json({ message: 'Login first to access this resource' });
    }

    const token = authHeader.split(' ')[1];
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id);
        next();
    } catch (error) {
        console.log('❌ Token verification failed:', error.message);
        return res.status(401).json({ message: 'Invalid token' });
    }
};

exports.optionalAuth = async (req, res, next) => {
    const authHeader = req.header('Authorization');
    if (!authHeader) return next();
    if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Invalid authorization header' });
    }

    try {
        const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        req.user = await User.findById(decoded.id);
        if (!req.user) return res.status(401).json({ message: 'Invalid token' });
        return next();
    } catch (error) {
        console.log('❌ Optional token verification failed:', error.message);
        return res.status(401).json({ message: 'Invalid token' });
    }
};

// Admin middleware
exports.isAdmin = async (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ message: 'Access denied. Admin rights required.' });
    }
};

exports.isFarmerOrAdmin = (req, res, next) => {
    if (req.user && ['farmer', 'admin', 'user'].includes(req.user.role)) {
        return next();
    }
    return res.status(403).json({ message: 'Farmer access is required to use pepper analysis.' });
};