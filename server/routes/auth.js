const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { body, validationResult } = require('express-validator');
const { User } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { createActivityLog } = require('../services/activityLogService');

const router = express.Router();

// Firebase registration finalization: set role and profile after Firebase sign-up
router.post('/register-firebase', authenticateToken, [
  body('role').optional().isIn(['patient', 'doctor', 'admin']).withMessage('Invalid role'),
  body('firstName').optional().isLength({ min: 2, max: 50 }),
  body('lastName').optional().isLength({ min: 2, max: 50 }),
  body('specialization').optional().isLength({ max: 100 }),
  body('licenseNumber').optional().isLength({ max: 50 }),
  body('department').optional().isLength({ max: 100 }),
  body('employeeId').optional().isLength({ max: 100 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if user already exists by email
    let user = await User.findOne({ where: { email: req.user.email } });
    
    if (!user) {
      // Create new user if they don't exist
      const userData = {
        email: req.user.email,
        password: 'firebase_user_' + Math.random().toString(36).substr(2, 9), // Generate random password
        firstName: req.body.firstName || req.user.firstName || 'User',
        lastName: req.body.lastName || req.user.lastName || 'Firebase',
        role: req.body.role || 'patient',
        phone: req.body.phone,
        dateOfBirth: req.body.dateOfBirth,
        gender: req.body.gender,
        specialization: req.body.role === 'doctor' ? req.body.specialization : undefined,
        licenseNumber: req.body.role === 'doctor' ? req.body.licenseNumber : undefined,
        department: req.body.role === 'admin' ? req.body.department : undefined,
        employeeId: req.body.role === 'admin' ? req.body.employeeId : undefined,
        isActive: true
      };

      user = await User.create(userData);
    } else {
      // Update existing user with new information
      const updates = {};
      const allowed = ['role','firstName','lastName','phone','dateOfBirth','gender','address','specialization','licenseNumber','experience','department','employeeId','bloodGroup','allergies','medicalHistory'];
      for (const key of allowed) {
        if (req.body[key] !== undefined) updates[key] = req.body[key];
      }

      await user.update(updates);
    }

    await createActivityLog({
      userId: user.id,
      action: 'update',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      details: { via: 'register-firebase', updatedFields: Object.keys(req.body) },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ message: 'Firebase registration completed', user: user.getPublicProfile() });
  } catch (error) {
    console.error('Firebase register finalize error:', error);
    res.status(500).json({ error: 'Failed to complete Firebase registration' });
  }
});

// Register new user (role-aware)
router.post('/register', [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('firstName').isLength({ min: 2, max: 50 }).withMessage('First name 2-50 chars'),
  body('lastName').isLength({ min: 2, max: 50 }).withMessage('Last name 2-50 chars'),
  body('role').isIn(['patient', 'doctor', 'admin']).withMessage('Invalid role'),
  body('phone').optional().matches(/^\+?[0-9\-\s]{10,15}$/).withMessage('Invalid phone number'),
  body('dateOfBirth').optional().isISO8601().toDate(),
  body('gender').optional().isIn(['male', 'female', 'other']),
  // Doctor-only fields
  body('specialization').if(body('role').equals('doctor')).notEmpty().withMessage('Specialization required for doctors'),
  body('licenseNumber').if(body('role').equals('doctor')).notEmpty().withMessage('License number required for doctors'),
  // Staff (admin) fields
  body('department').if(body('role').equals('admin')).notEmpty().withMessage('Department required for staff'),
  body('employeeId').if(body('role').equals('admin')).notEmpty().withMessage('Employee ID required for staff')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      email,
      password,
      firstName,
      lastName,
      role,
      phone,
      dateOfBirth,
      gender,
      address,
      emergencyContact,
      specialization,
      licenseNumber,
      experience,
      department,
      employeeId,
      bloodGroup,
      allergies,
      medicalHistory
    } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Create user
    const user = await User.create({
      email,
      password,
      firstName,
      lastName,
      role,
      phone,
      dateOfBirth,
      gender,
      address,
      emergencyContact,
      specialization,
      licenseNumber,
      experience,
      department,
      employeeId,
      bloodGroup,
      allergies,
      medicalHistory
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    // Log registration
    await createActivityLog({
      userId: user.id,
      action: 'create',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      details: { role: user.role },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: user.getPublicProfile(),
      redirect: getRoleBasedRedirect(user.role)
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Helper function to get role-based redirect URL
const getRoleBasedRedirect = (role) => {
  switch (role) {
    case 'doctor':
      return '/dashboard'
    case 'admin':
      return '/dashboard'
    case 'patient':
    default:
      return '/dashboard'
  }
}

// Login user
router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Find user
    const user = await User.findOne({ where: { email } });
    if (!user) {
      await createActivityLog({
        userId: null,
        action: 'login',
        resourceType: 'system',
        details: { email, reason: 'User not found' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user is active
    if (!user.isActive) {
      await createActivityLog({
        userId: user.id,
        action: 'login',
        resourceType: 'system',
        details: { reason: 'Account inactive' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });
      return res.status(401).json({ error: 'Account is inactive' });
    }

    // Verify password
    const isValidPassword = await user.comparePassword(password);
    if (!isValidPassword) {
      await createActivityLog({
        userId: user.id,
        action: 'login',
        resourceType: 'system',
        details: { reason: 'Invalid password' },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        status: 'failure'
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    await user.update({ lastLogin: new Date() });

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    // Log successful login
    await createActivityLog({
      userId: user.id,
      action: 'login',
      resourceType: 'system',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Login successful',
      token,
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get current user profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    let user;
    
    // Handle Firebase users
    if (req.user.isFirebaseUser) {
      // For Firebase users, return the user object from middleware
      user = req.user;
    } else {
      // For regular users, fetch from database
      user = await User.findByPk(req.user.id);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
    }

    res.json({
      user: user.getPublicProfile ? user.getPublicProfile() : user
    });
  } catch (error) {
    console.error('Profile fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// Update user profile
router.put('/profile', authenticateToken, [
  body('firstName').optional().isLength({ min: 2, max: 50 }),
  body('lastName').optional().isLength({ min: 2, max: 50 }),
  body('phone').optional().isLength({ min: 10, max: 15 }),
  body('address').optional().isLength({ max: 500 }),
  body('emergencyContact').optional().isObject(),
  body('specialization').optional().isLength({ max: 100 }),
  body('licenseNumber').optional().isLength({ max: 50 }),
  body('experience').optional().isInt({ min: 0 }),
  body('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']),
  body('allergies').optional().isArray(),
  body('medicalHistory').optional().isLength({ max: 2000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update user
    await user.update(req.body);

    // Log profile update
    await createActivityLog({
      userId: user.id,
      action: 'update',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      details: { updatedFields: Object.keys(req.body) },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Profile updated successfully',
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Profile update failed' });
  }
});

// Change password
router.put('/change-password', authenticateToken, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 6 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { currentPassword, newPassword } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const isValidPassword = await user.comparePassword(currentPassword);
    if (!isValidPassword) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Update password
    await user.update({ password: newPassword });

    // Log password change
    await createActivityLog({
      userId: user.id,
      action: 'password_change',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Password change error:', error);
    res.status(500).json({ error: 'Password change failed' });
  }
});

// Logout (client-side token removal)
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // Log logout
    await createActivityLog({
      userId: req.user.id,
      action: 'logout',
      resourceType: 'system',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

// Refresh token
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid user' });
    }

    // Generate new token
    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    res.json({
      token,
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Token refresh failed' });
  }
});

// Delete own account
router.delete('/account', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // If deleting a doctor, handle cascading deletion
    if (user.role === 'doctor') {
      const { Appointment, MedicalRecord, Vitals } = require('../models');
      
      // Update appointments to remove doctor reference
      await Appointment.update(
        { doctorId: null },
        { where: { doctorId: user.id } }
      );

      // Update medical records to remove doctor reference
      await MedicalRecord.update(
        { doctorId: null },
        { where: { doctorId: user.id } }
      );

      // Update vitals to remove doctor reference
      await Vitals.update(
        { doctorId: null },
        { where: { doctorId: user.id } }
      );

      console.log(`Cascading deletion completed for doctor ${user.id}`);
    }

    await user.destroy();

    // Log account deletion
    await createActivityLog({
      userId: user.id,
      action: 'delete',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      details: { 
        deletedUserRole: user.role,
        cascadingDeletion: user.role === 'doctor',
        selfDeletion: true
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Account deleted successfully',
      cascadingDeletion: user.role === 'doctor'
    });
  } catch (error) {
    console.error('Account deletion error:', error);
    res.status(500).json({ error: 'Failed to delete account' });
  }
});

module.exports = router;
