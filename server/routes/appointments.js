const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { Appointment, User } = require('../models');
const { authenticateToken, authorizeRoles, authorizeResourceAccess } = require('../middleware/auth');
const { createActivityLog } = require('../services/activityLogService');

const router = express.Router();

// Get all appointments (filtered by role)
router.get('/', authenticateToken, [
  query('status').optional().isIn(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']),
  query('date').optional().isISO8601(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, date, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {};

    // Filter by status
    if (status) {
      whereClause.status = status;
    }

    // Filter by date
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setDate(endDate.getDate() + 1);
      whereClause.appointmentDate = {
        [require('sequelize').Op.between]: [startDate, endDate]
      };
    }

    // Role-based filtering
    if (req.user.role === 'patient') {
      whereClause.patientId = req.user.id;
    } else if (req.user.role === 'doctor') {
      whereClause.doctorId = req.user.id;
    }
    // Admin can see all appointments

    const { count, rows } = await Appointment.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'patient',
          attributes: ['id', 'firstName', 'lastName', 'email', 'phone']
        },
        {
          model: User,
          as: 'doctor',
          attributes: ['id', 'firstName', 'lastName', 'email', 'specialization']
        }
      ],
      order: [['appointmentDate', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    // Log appointment access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'appointment',
      details: { filters: req.query },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      appointments: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Appointment fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch appointments' });
  }
});

// Get single appointment
router.get('/:id', authenticateToken, authorizeResourceAccess('appointment'), async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'patient',
          attributes: ['id', 'firstName', 'lastName', 'email', 'phone', 'dateOfBirth', 'gender']
        },
        {
          model: User,
          as: 'doctor',
          attributes: ['id', 'firstName', 'lastName', 'email', 'specialization']
        }
      ]
    });

    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    // Log appointment access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ appointment });
  } catch (error) {
    console.error('Appointment fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch appointment' });
  }
});

// Create appointment request (patients only)
router.post('/', authenticateToken, authorizeRoles('patient'), [
  body('appointmentDate').isISO8601(),
  body('doctorId').optional().isUUID().withMessage('Valid doctor ID required'),
  body('symptoms').optional().isLength({ max: 1000 }),
  body('appointmentType').optional().isIn(['consultation', 'follow_up', 'emergency', 'routine_checkup']),
  body('duration').optional().isInt({ min: 15, max: 180 }),
  body('isVirtual').optional().isBoolean(),
  body('location').optional().isLength({ max: 200 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      appointmentDate,
      doctorId,
      symptoms,
      appointmentType = 'consultation',
      duration = 30,
      isVirtual = false,
      location
    } = req.body;

    // Check if appointment date is in the future
    const appointmentDateTime = new Date(appointmentDate);
    if (appointmentDateTime <= new Date()) {
      return res.status(400).json({ error: 'Appointment date must be in the future' });
    }

    // If doctorId is provided, verify the doctor exists and is available
    if (doctorId) {
      const doctor = await User.findOne({
        where: {
          id: doctorId,
          role: 'doctor',
          isActive: true
        }
      });

      if (!doctor) {
        return res.status(400).json({ error: 'Selected doctor not found or inactive' });
      }

      // Check if doctor has too many appointments on this date
      const existingAppointments = await Appointment.count({
        where: {
          doctorId,
          appointmentDate: {
            [require('sequelize').Op.between]: [
              new Date(appointmentDate),
              new Date(new Date(appointmentDate).getTime() + 24 * 60 * 60 * 1000)
            ]
          },
          status: ['confirmed', 'pending']
        }
      });

      if (existingAppointments >= 8) {
        return res.status(400).json({ error: 'Selected doctor is fully booked for this date' });
      }
    }

    const appointment = await Appointment.create({
      patientId: req.user.id,
      doctorId: doctorId || null, // Can be null for unassigned appointments
      appointmentDate: appointmentDateTime,
      symptoms,
      appointmentType,
      duration,
      isVirtual,
      location,
      status: doctorId ? 'pending' : 'pending' // Status will be updated when doctor is assigned
    });

    // Log appointment creation
    await createActivityLog({
      userId: req.user.id,
      action: 'create',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      details: { appointmentType, isVirtual, doctorId },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.status(201).json({
      message: 'Appointment request created successfully',
      appointment
    });
  } catch (error) {
    console.error('Appointment creation error:', error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
});

// Admin: create appointment on behalf of patient and assign doctor
router.post('/admin', authenticateToken, authorizeRoles('admin'), [
  body('patientId').isUUID(),
  body('appointmentDate').isISO8601(),
  body('doctorId').optional().isUUID(),
  body('appointmentType').optional().isIn(['consultation', 'follow_up', 'emergency', 'routine_checkup']),
  body('duration').optional().isInt({ min: 15, max: 180 }),
  body('isVirtual').optional().isBoolean(),
  body('location').optional().isLength({ max: 200 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patientId, appointmentDate, doctorId, appointmentType = 'consultation', duration = 30, isVirtual = false, location } = req.body;

    const dateTime = new Date(appointmentDate);
    if (dateTime <= new Date()) {
      return res.status(400).json({ error: 'Appointment date must be in the future' });
    }

    // Validate patient exists
    const patient = await User.findOne({ where: { id: patientId, role: 'patient', isActive: true } });
    if (!patient) {
      return res.status(400).json({ error: 'Patient not found or inactive' });
    }

    if (doctorId) {
      const doctor = await User.findOne({ where: { id: doctorId, role: 'doctor', isActive: true } });
      if (!doctor) {
        return res.status(400).json({ error: 'Doctor not found or inactive' });
      }
      // Check doctor's load for that day
      const existingAppointments = await Appointment.count({
        where: {
          doctorId,
          appointmentDate: {
            [require('sequelize').Op.between]: [
              new Date(dateTime.toISOString().slice(0,10)),
              new Date(new Date(dateTime.toISOString().slice(0,10)).getTime() + 24*60*60*1000)
            ]
          },
          status: ['confirmed', 'pending']
        }
      });
      if (existingAppointments >= 8) {
        return res.status(400).json({ error: 'Selected doctor is fully booked for this date' });
      }
    }

    const appointment = await Appointment.create({
      patientId,
      doctorId: doctorId || null,
      appointmentDate: dateTime,
      appointmentType,
      duration,
      isVirtual,
      location,
      status: doctorId ? 'confirmed' : 'pending'
    });

    await createActivityLog({
      userId: req.user.id,
      action: 'create',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      details: { by: 'admin', patientId, doctorId },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.status(201).json({ message: 'Appointment created', appointment });
  } catch (error) {
    console.error('Admin create appointment error:', error);
    res.status(500).json({ error: 'Failed to create appointment' });
  }
});

// Update appointment (admin/doctor only)
router.put('/:id', authenticateToken, authorizeRoles('admin', 'doctor'), [
  body('status').optional().isIn(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']),
  body('doctorId').optional().isUUID(),
  body('appointmentDate').optional().isISO8601(),
  body('diagnosis').optional().isLength({ max: 2000 }),
  body('prescription').optional().isLength({ max: 2000 }),
  body('notes').optional().isLength({ max: 2000 }),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('meetingLink').optional().isURL()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    // Check if doctor is assigned to this appointment
    if (req.user.role === 'doctor' && appointment.doctorId !== req.user.id) {
      return res.status(403).json({ error: 'Not authorized to update this appointment' });
    }

    // Update appointment
    await appointment.update(req.body);

    // Log appointment update
    await createActivityLog({
      userId: req.user.id,
      action: 'update',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      details: { updatedFields: Object.keys(req.body) },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Appointment updated successfully',
      appointment
    });
  } catch (error) {
    console.error('Appointment update error:', error);
    res.status(500).json({ error: 'Failed to update appointment' });
  }
});

// Cancel appointment
router.put('/:id/cancel', authenticateToken, authorizeResourceAccess('appointment'), async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({ error: 'Appointment is already cancelled' });
    }

    if (appointment.status === 'completed') {
      return res.status(400).json({ error: 'Cannot cancel completed appointment' });
    }

    await appointment.update({ status: 'cancelled' });

    // Log appointment cancellation
    await createActivityLog({
      userId: req.user.id,
      action: 'update',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      details: { action: 'cancelled' },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Appointment cancelled successfully',
      appointment
    });
  } catch (error) {
    console.error('Appointment cancellation error:', error);
    res.status(500).json({ error: 'Failed to cancel appointment' });
  }
});

// Reschedule appointment (patient can reschedule own; doctor/admin can reschedule their own/any)
router.put('/:id/reschedule', authenticateToken, async (req, res) => {
  try {
    const { newDateTime } = req.body;
    if (!newDateTime || isNaN(Date.parse(newDateTime))) {
      return res.status(400).json({ error: 'Valid newDateTime (ISO) is required' });
    }

    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    // Authorization: patient owns it, doctor assigned, or admin
    if (
      req.user.role !== 'admin' &&
      !(
        (req.user.role === 'patient' && appointment.patientId === req.user.id) ||
        (req.user.role === 'doctor' && appointment.doctorId === req.user.id)
      )
    ) {
      return res.status(403).json({ error: 'Not authorized to reschedule this appointment' });
    }

    // Business rules
    if (appointment.status === 'cancelled' || appointment.status === 'completed') {
      return res.status(400).json({ error: 'Cannot reschedule a completed or cancelled appointment' });
    }

    const newDt = new Date(newDateTime);
    if (newDt <= new Date()) {
      return res.status(400).json({ error: 'New time must be in the future' });
    }

    // If doctor assigned, ensure not overbooked for the day
    if (appointment.doctorId) {
      const count = await Appointment.count({
        where: {
          doctorId: appointment.doctorId,
          appointmentDate: {
            [require('sequelize').Op.between]: [
              new Date(newDt.toISOString().slice(0,10)),
              new Date(new Date(newDt.toISOString().slice(0,10)).getTime() + 24 * 60 * 60 * 1000)
            ]
          },
          status: ['confirmed', 'pending']
        }
      });
      if (count >= 8) {
        return res.status(400).json({ error: 'Selected doctor is fully booked for this date' });
      }
    }

    await appointment.update({ appointmentDate: newDt, status: 'pending' });

    await createActivityLog({
      userId: req.user.id,
      action: 'update',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      details: { action: 'reschedule', newDateTime },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ message: 'Appointment rescheduled', appointment });
  } catch (error) {
    console.error('Appointment reschedule error:', error);
    res.status(500).json({ error: 'Failed to reschedule appointment' });
  }
});

// Unassign doctor from appointment (admin only)
router.put('/:id/unassign', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    if (appointment.status === 'completed' || appointment.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot unassign doctor for completed or cancelled appointment' });
    }

    await appointment.update({ doctorId: null, status: 'pending' });

    await createActivityLog({
      userId: req.user.id,
      action: 'update',
      resourceType: 'appointment',
      resourceId: appointment.id,
      resourceName: `Appointment ${appointment.id}`,
      details: { action: 'unassign_doctor' },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Doctor unassigned from appointment',
      appointment
    });
  } catch (error) {
    console.error('Appointment unassign error:', error);
    res.status(500).json({ error: 'Failed to unassign doctor from appointment' });
  }
});

// Delete appointment (admin only)
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const appointment = await Appointment.findByPk(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found' });
    }

    await appointment.destroy();

    await createActivityLog({
      userId: req.user.id,
      action: 'delete',
      resourceType: 'appointment',
      resourceId: req.params.id,
      resourceName: `Appointment ${req.params.id}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ message: 'Appointment deleted successfully' });
  } catch (error) {
    console.error('Appointment deletion error:', error);
    res.status(500).json({ error: 'Failed to delete appointment' });
  }
});

// Get available doctors for appointment
router.get('/doctors/available', authenticateToken, [
  query('specialization').optional().isLength({ max: 100 }),
  query('date').optional().isISO8601()
], async (req, res) => {
  try {
    const { specialization, date } = req.query;
    const whereClause = {
      role: 'doctor',
      isActive: true
    };

    if (specialization) {
      whereClause.specialization = {
        [require('sequelize').Op.like]: `%${specialization}%`
      };
    }

    const doctors = await User.findAll({
      where: whereClause,
      attributes: ['id', 'firstName', 'lastName', 'specialization', 'experience'],
      include: [
        {
          model: Appointment,
          as: 'doctorAppointments',
          where: date ? {
            appointmentDate: {
              [require('sequelize').Op.between]: [
                new Date(date),
                new Date(new Date(date).getTime() + 24 * 60 * 60 * 1000)
              ]
            },
            status: ['confirmed', 'pending']
          } : {},
          required: false
        }
      ]
    });

    // Filter out doctors with too many appointments on the given date
    const availableDoctors = doctors.filter(doctor => {
      if (!date) return true;
      return doctor.doctorAppointments.length < 8; // Max 8 appointments per day
    });

    res.json({ doctors: availableDoctors });
  } catch (error) {
    console.error('Available doctors fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch available doctors' });
  }
});

// Get appointment statistics
router.get('/stats/overview', authenticateToken, authorizeRoles('admin', 'doctor'), async (req, res) => {
  try {
    const whereClause = {};
    
    if (req.user.role === 'doctor') {
      whereClause.doctorId = req.user.id;
    }

    const stats = await Appointment.findAll({
      where: whereClause,
      attributes: [
        'status',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      group: ['status'],
      raw: true
    });

    const totalAppointments = stats.reduce((sum, stat) => sum + parseInt(stat.count), 0);
    const statusStats = stats.reduce((acc, stat) => {
      acc[stat.status] = parseInt(stat.count);
      return acc;
    }, {});

    res.json({
      total: totalAppointments,
      byStatus: statusStats
    });
  } catch (error) {
    console.error('Appointment stats error:', error);
    res.status(500).json({ error: 'Failed to fetch appointment statistics' });
  }
});

module.exports = router; 