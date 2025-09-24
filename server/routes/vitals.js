const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { Vitals, User } = require('../models');
const { authenticateToken, authorizeRoles, authorizeResourceAccess } = require('../middleware/auth');
const { createActivityLog } = require('../services/activityLogService');

const router = express.Router();

// Get vitals for patient (filtered by role)
router.get('/', authenticateToken, [
  query('patientId').optional().isUUID(),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  query('vitalType').optional().isIn([
    'blood_pressure', 'blood_sugar', 'weight', 'height', 'bmi',
    'temperature', 'heart_rate', 'oxygen_saturation', 'respiratory_rate', 'pain_level'
  ]),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patientId, startDate, endDate, vitalType, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      whereClause.patientId = req.user.id;
    } else if (req.user.role === 'doctor') {
      if (patientId) {
        // Check if doctor is assigned to this patient
        const appointment = await require('../models').Appointment.findOne({
          where: {
            patientId,
            doctorId: req.user.id,
            status: ['confirmed', 'completed']
          }
        });
        if (!appointment) {
          return res.status(403).json({ error: 'Not authorized to access this patient\'s vitals' });
        }
        whereClause.patientId = patientId;
      } else {
        // Get all patients assigned to this doctor
        const appointments = await require('../models').Appointment.findAll({
          where: {
            doctorId: req.user.id,
            status: ['confirmed', 'completed']
          },
          attributes: ['patientId']
        });
        const patientIds = appointments.map(apt => apt.patientId);
        whereClause.patientId = {
          [require('sequelize').Op.in]: patientIds
        };
      }
    } else if (req.user.role === 'admin') {
      if (patientId) {
        whereClause.patientId = patientId;
      }
    }

    // Date filtering
    if (startDate || endDate) {
      whereClause.recordedAt = {};
      if (startDate) {
        whereClause.recordedAt[require('sequelize').Op.gte] = new Date(startDate);
      }
      if (endDate) {
        whereClause.recordedAt[require('sequelize').Op.lte] = new Date(endDate);
      }
    }

    // Vital type filtering
    if (vitalType) {
      switch (vitalType) {
        case 'blood_pressure':
          whereClause.systolicBP = { [require('sequelize').Op.ne]: null };
          break;
        case 'blood_sugar':
          whereClause.bloodSugar = { [require('sequelize').Op.ne]: null };
          break;
        case 'weight':
          whereClause.weight = { [require('sequelize').Op.ne]: null };
          break;
        case 'height':
          whereClause.height = { [require('sequelize').Op.ne]: null };
          break;
        case 'bmi':
          whereClause.bmi = { [require('sequelize').Op.ne]: null };
          break;
        case 'temperature':
          whereClause.temperature = { [require('sequelize').Op.ne]: null };
          break;
        case 'heart_rate':
          whereClause.heartRate = { [require('sequelize').Op.ne]: null };
          break;
        case 'oxygen_saturation':
          whereClause.oxygenSaturation = { [require('sequelize').Op.ne]: null };
          break;
        case 'respiratory_rate':
          whereClause.respiratoryRate = { [require('sequelize').Op.ne]: null };
          break;
        case 'pain_level':
          whereClause.painLevel = { [require('sequelize').Op.ne]: null };
          break;
      }
    }

    const { count, rows } = await Vitals.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'patient',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ],
      order: [['recordedAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    // Log vitals access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'vitals',
      details: { filters: req.query },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      vitals: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Vitals fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch vitals' });
  }
});

// Get single vital entry
router.get('/:id', authenticateToken, authorizeResourceAccess('vital'), async (req, res) => {
  try {
    const vital = await Vitals.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'patient',
          attributes: ['id', 'firstName', 'lastName', 'email']
        }
      ]
    });

    if (!vital) {
      return res.status(404).json({ error: 'Vital entry not found' });
    }

    // Log vital access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'vitals',
      resourceId: vital.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ vital });
  } catch (error) {
    console.error('Vital fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch vital entry' });
  }
});

// Add new vital entry (patients only)
router.post('/', authenticateToken, authorizeRoles('patient'), [
  body('systolicBP').optional().isInt({ min: 70, max: 200 }),
  body('diastolicBP').optional().isInt({ min: 40, max: 130 }),
  body('bloodSugar').optional().isFloat({ min: 20, max: 600 }),
  body('bloodSugarType').optional().isIn(['fasting', 'post_meal', 'random']),
  body('weight').optional().isFloat({ min: 1, max: 300 }),
  body('height').optional().isFloat({ min: 50, max: 250 }),
  body('temperature').optional().isFloat({ min: 30, max: 45 }),
  body('heartRate').optional().isInt({ min: 40, max: 200 }),
  body('oxygenSaturation').optional().isInt({ min: 70, max: 100 }),
  body('respiratoryRate').optional().isInt({ min: 8, max: 40 }),
  body('painLevel').optional().isInt({ min: 0, max: 10 }),
  body('additionalVitals').optional().isObject(),
  body('notes').optional().isLength({ max: 500 }),
  body('measurementSource').optional().isIn(['self', 'doctor', 'nurse', 'device', 'lab']),
  body('deviceUsed').optional().isLength({ max: 100 }),
  body('recordedAt').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Check if at least one vital is provided
    const vitalFields = [
      'systolicBP', 'diastolicBP', 'bloodSugar', 'weight', 'height',
      'temperature', 'heartRate', 'oxygenSaturation', 'respiratoryRate', 'painLevel'
    ];
    
    const hasVitalData = vitalFields.some(field => req.body[field] !== undefined);
    if (!hasVitalData && !req.body.additionalVitals) {
      return res.status(400).json({ error: 'At least one vital measurement is required' });
    }

    const vitalData = {
      patientId: req.user.id,
      ...req.body,
      recordedAt: req.body.recordedAt || new Date()
    };

    const vital = await Vitals.create(vitalData);

    // Log vital entry
    await createActivityLog({
      userId: req.user.id,
      action: 'create',
      resourceType: 'vitals',
      resourceId: vital.id,
      details: { 
        vitalTypes: Object.keys(req.body).filter(key => vitalFields.includes(key)),
        hasAlert: vital.isAlert
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.status(201).json({
      message: 'Vital entry added successfully',
      vital
    });
  } catch (error) {
    console.error('Vital creation error:', error);
    res.status(500).json({ error: 'Failed to add vital entry' });
  }
});

// Add new vital entry (admin/doctor on behalf of patient)
router.post('/admin', authenticateToken, authorizeRoles('admin', 'doctor'), [
  body('patientId').isUUID(),
  body('systolicBP').optional().isInt({ min: 70, max: 200 }),
  body('diastolicBP').optional().isInt({ min: 40, max: 130 }),
  body('bloodSugar').optional().isFloat({ min: 20, max: 600 }),
  body('bloodSugarType').optional().isIn(['fasting', 'post_meal', 'random']),
  body('weight').optional().isFloat({ min: 1, max: 300 }),
  body('height').optional().isFloat({ min: 50, max: 250 }),
  body('temperature').optional().isFloat({ min: 30, max: 45 }),
  body('heartRate').optional().isInt({ min: 40, max: 200 }),
  body('oxygenSaturation').optional().isInt({ min: 70, max: 100 }),
  body('respiratoryRate').optional().isInt({ min: 8, max: 40 }),
  body('painLevel').optional().isInt({ min: 0, max: 10 }),
  body('additionalVitals').optional().isObject(),
  body('notes').optional().isLength({ max: 500 }),
  body('measurementSource').optional().isIn(['self', 'doctor', 'nurse', 'device', 'lab']),
  body('deviceUsed').optional().isLength({ max: 100 }),
  body('recordedAt').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patientId } = req.body;

    // If doctor, ensure they are assigned to the patient
    if (req.user.role === 'doctor') {
      const appointment = await require('../models').Appointment.findOne({
        where: { patientId, doctorId: req.user.id, status: ['confirmed', 'completed'] }
      });
      if (!appointment) {
        return res.status(403).json({ error: 'Not authorized to add vitals for this patient' });
      }
    }

    // Check if at least one vital is provided
    const vitalFields = [
      'systolicBP', 'diastolicBP', 'bloodSugar', 'weight', 'height',
      'temperature', 'heartRate', 'oxygenSaturation', 'respiratoryRate', 'painLevel'
    ];
    const hasVitalData = vitalFields.some(field => req.body[field] !== undefined);
    if (!hasVitalData && !req.body.additionalVitals) {
      return res.status(400).json({ error: 'At least one vital measurement is required' });
    }

    const vitalData = {
      patientId,
      ...req.body,
      recordedAt: req.body.recordedAt || new Date(),
      measurementSource: req.body.measurementSource || 'doctor'
    };

    const vital = await Vitals.create(vitalData);

    await createActivityLog({
      userId: req.user.id,
      action: 'create',
      resourceType: 'vitals',
      resourceId: vital.id,
      details: {
        addedFor: patientId,
        vitalTypes: Object.keys(req.body).filter(key => vitalFields.includes(key))
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.status(201).json({ message: 'Vital entry added successfully', vital });
  } catch (error) {
    console.error('Admin vital creation error:', error);
    res.status(500).json({ error: 'Failed to add vital entry' });
  }
});

// Update vital entry
router.put('/:id', authenticateToken, authorizeResourceAccess('vital'), [
  body('systolicBP').optional().isInt({ min: 70, max: 200 }),
  body('diastolicBP').optional().isInt({ min: 40, max: 130 }),
  body('bloodSugar').optional().isFloat({ min: 20, max: 600 }),
  body('bloodSugarType').optional().isIn(['fasting', 'post_meal', 'random']),
  body('weight').optional().isFloat({ min: 1, max: 300 }),
  body('height').optional().isFloat({ min: 50, max: 250 }),
  body('temperature').optional().isFloat({ min: 30, max: 45 }),
  body('heartRate').optional().isInt({ min: 40, max: 200 }),
  body('oxygenSaturation').optional().isInt({ min: 70, max: 100 }),
  body('respiratoryRate').optional().isInt({ min: 8, max: 40 }),
  body('painLevel').optional().isInt({ min: 0, max: 10 }),
  body('additionalVitals').optional().isObject(),
  body('notes').optional().isLength({ max: 500 }),
  body('measurementSource').optional().isIn(['self', 'doctor', 'nurse', 'device', 'lab']),
  body('deviceUsed').optional().isLength({ max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const vital = await Vitals.findByPk(req.params.id);
    if (!vital) {
      return res.status(404).json({ error: 'Vital entry not found' });
    }

    // Update vital
    await vital.update(req.body);

    // Log vital update
    await createActivityLog({
      userId: req.user.id,
      action: 'update',
      resourceType: 'vitals',
      resourceId: vital.id,
      details: { updatedFields: Object.keys(req.body) },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Vital entry updated successfully',
      vital
    });
  } catch (error) {
    console.error('Vital update error:', error);
    res.status(500).json({ error: 'Failed to update vital entry' });
  }
});

// Delete vital entry
router.delete('/:id', authenticateToken, authorizeResourceAccess('vital'), async (req, res) => {
  try {
    const vital = await Vitals.findByPk(req.params.id);
    if (!vital) {
      return res.status(404).json({ error: 'Vital entry not found' });
    }

    await vital.destroy();

    // Log vital deletion
    await createActivityLog({
      userId: req.user.id,
      action: 'delete',
      resourceType: 'vitals',
      resourceId: vital.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Vital entry deleted successfully'
    });
  } catch (error) {
    console.error('Vital deletion error:', error);
    res.status(500).json({ error: 'Failed to delete vital entry' });
  }
});

// Get vitals statistics
router.get('/stats/overview', authenticateToken, [
  query('patientId').optional().isUUID(),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601()
], async (req, res) => {
  try {
    const { patientId, startDate, endDate } = req.query;
    const whereClause = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      whereClause.patientId = req.user.id;
    } else if (req.user.role === 'doctor' && patientId) {
      // Check if doctor is assigned to this patient
      const appointment = await require('../models').Appointment.findOne({
        where: {
          patientId,
          doctorId: req.user.id,
          status: ['confirmed', 'completed']
        }
      });
      if (!appointment) {
        return res.status(403).json({ error: 'Not authorized to access this patient\'s vitals' });
      }
      whereClause.patientId = patientId;
    } else if (req.user.role === 'admin' && patientId) {
      whereClause.patientId = patientId;
    }

    // Date filtering
    if (startDate || endDate) {
      whereClause.recordedAt = {};
      if (startDate) {
        whereClause.recordedAt[require('sequelize').Op.gte] = new Date(startDate);
      }
      if (endDate) {
        whereClause.recordedAt[require('sequelize').Op.lte] = new Date(endDate);
      }
    }

    const vitals = await Vitals.findAll({
      where: whereClause,
      order: [['recordedAt', 'ASC']]
    });

    // Calculate statistics
    const stats = {
      totalEntries: vitals.length,
      alerts: vitals.filter(v => v.isAlert).length,
      byStatus: {
        normal: vitals.filter(v => v.status === 'normal').length,
        warning: vitals.filter(v => v.status === 'warning').length,
        critical: vitals.filter(v => v.status === 'critical').length
      },
      latestValues: {},
      trends: {}
    };

    if (vitals.length > 0) {
      const latest = vitals[0];
      stats.latestValues = {
        bloodPressure: latest.systolicBP && latest.diastolicBP ? 
          `${latest.systolicBP}/${latest.diastolicBP}` : null,
        bloodSugar: latest.bloodSugar,
        weight: latest.weight,
        bmi: latest.bmi,
        temperature: latest.temperature,
        heartRate: latest.heartRate,
        oxygenSaturation: latest.oxygenSaturation
      };

      // Calculate trends (last 7 entries)
      const recentVitals = vitals.slice(0, 7);
      if (recentVitals.length > 1) {
        const first = recentVitals[recentVitals.length - 1];
        const last = recentVitals[0];
        
        stats.trends = {
          weight: last.weight && first.weight ? 
            ((last.weight - first.weight) / first.weight * 100).toFixed(2) : null,
          bloodSugar: last.bloodSugar && first.bloodSugar ? 
            ((last.bloodSugar - first.bloodSugar) / first.bloodSugar * 100).toFixed(2) : null
        };
      }
    }

    res.json(stats);
  } catch (error) {
    console.error('Vitals stats error:', error);
    res.status(500).json({ error: 'Failed to fetch vitals statistics' });
  }
});

// Get vitals for chart visualization
router.get('/chart/data', authenticateToken, [
  query('patientId').optional().isUUID(),
  query('vitalType').isIn([
    'blood_pressure', 'blood_sugar', 'weight', 'bmi',
    'temperature', 'heart_rate', 'oxygen_saturation'
  ]),
  query('days').optional().isInt({ min: 1, max: 365 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patientId, vitalType, days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const whereClause = {
      recordedAt: {
        [require('sequelize').Op.gte]: startDate
      }
    };

    // Role-based filtering
    if (req.user.role === 'patient') {
      whereClause.patientId = req.user.id;
    } else if (req.user.role === 'doctor' && patientId) {
      whereClause.patientId = patientId;
    } else if (req.user.role === 'admin' && patientId) {
      whereClause.patientId = patientId;
    }

    // Add vital type filter
    switch (vitalType) {
      case 'blood_pressure':
        whereClause.systolicBP = { [require('sequelize').Op.ne]: null };
        break;
      case 'blood_sugar':
        whereClause.bloodSugar = { [require('sequelize').Op.ne]: null };
        break;
      case 'weight':
        whereClause.weight = { [require('sequelize').Op.ne]: null };
        break;
      case 'bmi':
        whereClause.bmi = { [require('sequelize').Op.ne]: null };
        break;
      case 'temperature':
        whereClause.temperature = { [require('sequelize').Op.ne]: null };
        break;
      case 'heart_rate':
        whereClause.heartRate = { [require('sequelize').Op.ne]: null };
        break;
      case 'oxygen_saturation':
        whereClause.oxygenSaturation = { [require('sequelize').Op.ne]: null };
        break;
    }

    const vitals = await Vitals.findAll({
      where: whereClause,
      attributes: ['recordedAt', vitalType === 'blood_pressure' ? ['systolicBP', 'systolic'] : vitalType === 'blood_sugar' ? 'bloodSugar' : vitalType === 'weight' ? 'weight' : vitalType === 'bmi' ? 'bmi' : vitalType === 'temperature' ? 'temperature' : vitalType === 'heart_rate' ? 'heartRate' : 'oxygenSaturation'],
      order: [['recordedAt', 'ASC']]
    });

    // Format data for charts
    const chartData = vitals.map(vital => ({
      date: vital.recordedAt,
      value: vitalType === 'blood_pressure' ? vital.systolicBP : vital[vitalType]
    }));

    res.json({
      vitalType,
      data: chartData,
      period: `${days} days`
    });
  } catch (error) {
    console.error('Chart data fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch chart data' });
  }
});

module.exports = router; 