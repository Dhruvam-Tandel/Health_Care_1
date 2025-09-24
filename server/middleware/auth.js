const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { createActivityLog } = require('../services/activityLogService');
const { verifyFirebaseIdToken } = require('../config/firebaseAdmin');

const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      await createActivityLog({
        userId: null,
        action: 'access_denied',
        resourceType: 'system',
        details: { reason: 'No token provided' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });
      return res.status(401).json({ error: 'Access token required' });
    }

    let user = null;
    let decoded = null;

    // Try Firebase ID token first
    try {
      const firebaseDecoded = await verifyFirebaseIdToken(token);
      if (firebaseDecoded && firebaseDecoded.uid) {
        decoded = { firebaseUid: firebaseDecoded.uid, email: firebaseDecoded.email };
        // Find user by email
        user = await User.findOne({ where: { email: firebaseDecoded.email } });
        if (!user) {
          // For Firebase users, we'll allow them to proceed with limited access
          // They can complete their profile later
          user = {
            id: firebaseDecoded.uid,
            email: firebaseDecoded.email,
            role: 'patient', // Default role
            firstName: firebaseDecoded.name ? firebaseDecoded.name.split(' ')[0] : 'User',
            lastName: firebaseDecoded.name ? firebaseDecoded.name.split(' ').slice(1).join(' ') || 'Firebase' : 'Firebase',
            isActive: true,
            isFirebaseUser: true // Flag to identify Firebase users
          };
        } else {
          // Mark existing user as Firebase user
          user.isFirebaseUser = true;
        }
      }
    } catch (firebaseError) {
      // Firebase verification failed, try local JWT
      try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
        user = await User.findByPk(decoded.userId);
      } catch (jwtError) {
        console.error('Both Firebase and JWT verification failed:', { firebaseError, jwtError });
        await createActivityLog({
          userId: null,
          action: 'access_denied',
          resourceType: 'system',
          details: { 
            reason: 'Token verification failed',
            firebaseError: firebaseError.message,
            jwtError: jwtError.message
          },
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          status: 'failure'
        });
        return res.status(403).json({ error: 'Invalid token' });
      }
    }

    if (!user || (!user.isActive && !user.isFirebaseUser)) {
      await createActivityLog({
        userId: decoded?.userId || decoded?.firebaseUid,
        action: 'access_denied',
        resourceType: 'system',
        details: { reason: 'Invalid or inactive user' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });
      return res.status(401).json({ error: 'Invalid or inactive user' });
    }

    req.user = user;
    
    // Log successful authentication
    await createActivityLog({
      userId: user.id,
      action: 'login',
      resourceType: 'system',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    next();
  } catch (error) {
    console.error('Authentication error:', error);
    
    await createActivityLog({
      userId: null,
      action: 'access_denied',
      resourceType: 'system',
      details: { reason: 'Authentication failed', error: error.message },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'failure'
    });

    return res.status(403).json({ error: 'Authentication failed' });
  }
};

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      createActivityLog({
        userId: req.user.id,
        action: 'access_denied',
        resourceType: 'system',
        details: { 
          reason: 'Insufficient permissions',
          requiredRoles: roles,
          userRole: req.user.role
        },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });
      
      return res.status(403).json({ 
        error: 'Insufficient permissions',
        requiredRoles: roles,
        userRole: req.user.role
      });
    }

    next();
  };
};

const authorizeResourceAccess = (resourceType, resourceIdField = 'id') => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      const resourceId = req.params[resourceIdField] || req.body[resourceIdField];
      
      if (!resourceId) {
        return res.status(400).json({ error: 'Resource ID required' });
      }

      // Admin can access all resources
      if (req.user.role === 'admin') {
        return next();
      }

      // For patient resources, check if the user is the patient or their doctor
      if (resourceType === 'patient') {
        if (req.user.role === 'patient' && req.user.id === resourceId) {
          return next();
        }
        
        if (req.user.role === 'doctor') {
          // Check if doctor is assigned to this patient
          const appointment = await require('../models').Appointment.findOne({
            where: {
              patientId: resourceId,
              doctorId: req.user.id,
              status: ['confirmed', 'completed']
            }
          });
          
          if (appointment) {
            return next();
          }
        }
      }

      // For appointment resources
      if (resourceType === 'appointment') {
        const appointment = await require('../models').Appointment.findByPk(resourceId);
        
        if (!appointment) {
          return res.status(404).json({ error: 'Appointment not found' });
        }

        if (req.user.role === 'patient' && appointment.patientId === req.user.id) {
          return next();
        }
        
        if (req.user.role === 'doctor' && appointment.doctorId === req.user.id) {
          return next();
        }
        
        if (req.user.role === 'admin') {
          return next();
        }
      }

      // For medical record resources
      if (resourceType === 'medical_record') {
        const record = await require('../models').MedicalRecord.findByPk(resourceId);
        
        if (!record) {
          return res.status(404).json({ error: 'Medical record not found' });
        }

        if (req.user.role === 'patient' && record.patientId === req.user.id) {
          return next();
        }
        
        if (req.user.role === 'doctor') {
          // Check if doctor is assigned to this patient
          const appointment = await require('../models').Appointment.findOne({
            where: {
              patientId: record.patientId,
              doctorId: req.user.id,
              status: ['confirmed', 'completed']
            }
          });
          
          if (appointment) {
            return next();
          }
        }
        
        if (req.user.role === 'admin') {
          return next();
        }
      }

      await createActivityLog({
        userId: req.user.id,
        action: 'access_denied',
        resourceType: resourceType,
        resourceId: resourceId,
        details: { reason: 'Resource access denied' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });

      return res.status(403).json({ error: 'Access denied to this resource' });
    } catch (error) {
      console.error('Resource authorization error:', error);
      return res.status(500).json({ error: 'Authorization check failed' });
    }
  };
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  authorizeResourceAccess
}; 