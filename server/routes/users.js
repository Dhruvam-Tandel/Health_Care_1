const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { User } = require('../models');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { createActivityLog } = require('../services/activityLogService');

const router = express.Router();

// Get all users (admin only)
router.get('/', authenticateToken, authorizeRoles('admin'), [
  query('role').optional().isIn(['patient', 'doctor', 'admin']),
  query('isActive').optional().isBoolean(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { role, isActive, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {};

    if (role) {
      whereClause.role = role;
    }

    if (isActive !== undefined) {
      whereClause.isActive = isActive;
    }

    const { count, rows } = await User.findAndCountAll({
      where: whereClause,
      attributes: { exclude: ['password'] },
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    // Log user list access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'user',
      details: { filters: req.query },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      users: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get single user
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    // Check if user is accessing their own profile or is admin
    if (req.user.role !== 'admin' && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Not authorized to access this user profile' });
    }

    const user = await User.findByPk(req.params.id, {
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Log user access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ user });
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Update user (admin or self)
router.put('/:id', authenticateToken, [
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
  body('medicalHistory').optional().isLength({ max: 2000 }),
  body('isActive').optional().isBoolean(),
  body('role').optional().isIn(['patient', 'doctor', 'admin'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if user is updating their own profile or is admin
    if (req.user.role !== 'admin' && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Not authorized to update this user profile' });
    }

    // Only admin can change role and isActive
    if (req.user.role !== 'admin') {
      delete req.body.role;
      delete req.body.isActive;
    }

    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update user
    await user.update(req.body);

    // Log user update
    await createActivityLog({
      userId: req.user.id,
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
      message: 'User updated successfully',
      user: user.getPublicProfile()
    });
  } catch (error) {
    console.error('User update error:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user (admin only or self-deletion)
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Check if user is deleting themselves or is admin
    if (req.user.id !== req.params.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this user' });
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

    // Log user deletion
    await createActivityLog({
      userId: req.user.id,
      action: 'delete',
      resourceType: 'user',
      resourceId: user.id,
      resourceName: user.getFullName(),
      details: { 
        deletedUserRole: user.role,
        cascadingDeletion: user.role === 'doctor' 
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'User deleted successfully',
      cascadingDeletion: user.role === 'doctor'
    });
  } catch (error) {
    console.error('User deletion error:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Get doctors list (for appointment booking)
router.get('/doctors/list', authenticateToken, [
  query('specialization').optional().isLength({ max: 100 }),
  query('isActive').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { specialization, isActive = true } = req.query;
    const whereClause = {
      role: 'doctor',
      isActive: isActive === 'true' || isActive === true
    };

    if (specialization) {
      whereClause.specialization = {
        [require('sequelize').Op.like]: `%${specialization}%`
      };
    }

    const doctors = await User.findAll({
      where: whereClause,
      attributes: ['id', 'firstName', 'lastName', 'email', 'specialization', 'experience', 'phone'],
      order: [['firstName', 'ASC']]
    });

    // Filter out any doctors that might have been soft-deleted or are inactive
    const activeDoctors = doctors.filter(doctor => doctor.isActive !== false);

    // Log doctor list access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'user',
      details: { 
        action: 'fetch_doctors',
        filters: req.query,
        count: activeDoctors.length 
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ doctors: activeDoctors });
  } catch (error) {
    console.error('Doctors list fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch doctors list' });
  }
});

// Get patients list (for doctors and admin)
router.get('/patients/list', authenticateToken, authorizeRoles('doctor', 'admin'), [
  query('isActive').optional().isBoolean(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { isActive = true, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {
      role: 'patient',
      isActive: isActive === 'true' || isActive === true
    };

    // If doctor, only show their patients
    if (req.user.role === 'doctor') {
      const appointments = await require('../models').Appointment.findAll({
        where: {
          doctorId: req.user.id,
          status: ['confirmed', 'completed']
        },
        attributes: ['patientId']
      });
      const patientIds = appointments.map(apt => apt.patientId);
      whereClause.id = {
        [require('sequelize').Op.in]: patientIds
      };
    }

    const { count, rows } = await User.findAndCountAll({
      where: whereClause,
      attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'dateOfBirth', 'gender', 'bloodGroup'],
      order: [['firstName', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    res.json({
      patients: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Patients list fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch patients list' });
  }
});

// Get user statistics (admin only)
router.get('/stats/overview', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const stats = await User.findAll({
      attributes: [
        'role',
        'isActive',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      group: ['role', 'isActive'],
      raw: true
    });

    const totalUsers = stats.reduce((sum, stat) => sum + parseInt(stat.count), 0);
    const byRole = stats.reduce((acc, stat) => {
      if (!acc[stat.role]) {
        acc[stat.role] = { active: 0, inactive: 0 };
      }
      if (stat.isActive) {
        acc[stat.role].active = parseInt(stat.count);
      } else {
        acc[stat.role].inactive = parseInt(stat.count);
      }
      return acc;
    }, {});

    res.json({
      totalUsers,
      byRole,
      activeUsers: stats.filter(s => s.isActive).reduce((sum, stat) => sum + parseInt(stat.count), 0),
      inactiveUsers: stats.filter(s => !s.isActive).reduce((sum, stat) => sum + parseInt(stat.count), 0)
    });
  } catch (error) {
    console.error('User stats error:', error);
    res.status(500).json({ error: 'Failed to fetch user statistics' });
  }
});

module.exports = router; 