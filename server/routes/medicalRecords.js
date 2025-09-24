const express = require('express');
const multer = require('multer');
const { body, validationResult, query } = require('express-validator');
const { MedicalRecord, User } = require('../models');
const { authenticateToken, authorizeRoles, authorizeResourceAccess } = require('../middleware/auth');
const { createActivityLog } = require('../services/activityLogService');
const { 
  uploadFile, 
  getSignedDownloadUrl, 
  deleteFile, 
  validateFileType, 
  validateFileSize 
} = require('../services/s3Service');

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    // Allow override via env (in MB), default 20MB
    fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB || '20', 10)) * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    if (!validateFileType(file.mimetype)) {
      return cb(new Error('Invalid file type'), false);
    }
    // Do not check size here; multer handles it via limits.fileSize
    cb(null, true);
  }
});

// Get all medical records (filtered by role)
router.get('/', authenticateToken, [
  query('patientId').optional().isUUID(),
  query('recordType').optional().isIn([
    'lab_report', 'imaging_report', 'prescription', 'discharge_summary',
    'consultation_note', 'vaccination_record', 'medical_certificate', 'other'
  ]),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { patientId, recordType, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {};

    // Role-based filtering
    if (req.user.role === 'patient') {
      whereClause.patientId = req.user.id;
    } else if (req.user.role === 'doctor') {
      // Doctors can only see records of their patients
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
          return res.status(403).json({ error: 'Not authorized to access this patient\'s records' });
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

    if (recordType) {
      whereClause.recordType = recordType;
    }

    const { count, rows } = await MedicalRecord.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: User,
          as: 'patient',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: User,
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName', 'email', 'role']
        },
        {
          model: require('../models').Disease,
          as: 'disease',
          attributes: ['id', 'name', 'category']
        }
      ],
      order: [['uploadedAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    // Log record access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'medical_record',
      details: { filters: req.query },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      records: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Medical records fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch medical records' });
  }
});

// Get diseases used in a patient's records (for auto-suggest)
router.get('/patient/:patientId/diseases', authenticateToken, authorizeRoles('admin', 'doctor'), async (req, res) => {
  try {
    const { patientId } = req.params;
    if (!patientId) return res.status(400).json({ error: 'patientId is required' });

    // If doctor, ensure they are assigned to this patient
    if (req.user.role === 'doctor') {
      const appointment = await require('../models').Appointment.findOne({
        where: { patientId, doctorId: req.user.id, status: ['confirmed', 'completed'] }
      });
      if (!appointment) return res.status(403).json({ error: 'Not authorized for this patient' });
    }

    // Find distinct diseases from medical records for the patient
    const records = await MedicalRecord.findAll({
      where: { patientId },
      include: [
        { model: require('../models').Disease, as: 'disease', attributes: ['id', 'name'] }
      ],
      attributes: ['id', 'recordType', 'diseaseId'],
      order: [['uploadedAt', 'DESC']]
    });

    const seen = new Map();
    for (const r of records) {
      const key = r.disease ? r.disease.name : (r.recordType || 'general');
      if (!seen.has(key)) {
        seen.set(key, { id: r.disease?.id || null, name: r.disease?.name || key });
      }
    }

    res.json({ diseases: Array.from(seen.values()) });
  } catch (error) {
    console.error('Patient diseases fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch patient diseases' });
  }
});

// Get single medical record
router.get('/:id', authenticateToken, authorizeResourceAccess('medical_record'), async (req, res) => {
  try {
    const record = await MedicalRecord.findByPk(req.params.id, {
      include: [
        {
          model: User,
          as: 'patient',
          attributes: ['id', 'firstName', 'lastName', 'email']
        },
        {
          model: User,
          as: 'uploader',
          attributes: ['id', 'firstName', 'lastName', 'email', 'role']
        }
      ]
    });

    if (!record) {
      return res.status(404).json({ error: 'Medical record not found' });
    }

    // Generate signed download URL
    const downloadUrl = await getSignedDownloadUrl(record.s3Key);

    // Update access count and last accessed
    await record.update({
      accessCount: record.accessCount + 1,
      lastAccessed: new Date()
    });

    // Log record access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'medical_record',
      resourceId: record.id,
      resourceName: record.originalName,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      record: {
        ...record.toJSON(),
        downloadUrl
      }
    });
  } catch (error) {
    console.error('Medical record fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch medical record' });
  }
});

// Upload medical record (admin/staff only)
// Wrap multer to surface readable errors to client
const handleUpload = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: `File too large. Max ${(parseInt(process.env.MAX_FILE_SIZE_MB || '20', 10))}MB` });
      }
      return res.status(400).json({ error: err.message || 'Upload failed' });
    }
    next();
  });
};

router.post('/upload', authenticateToken, authorizeRoles('admin'), handleUpload, [
  body('patientId').isUUID(),
  body('recordType').isIn([
    'lab_report', 'imaging_report', 'prescription', 'discharge_summary',
    'consultation_note', 'vaccination_record', 'medical_certificate', 'other'
  ]),
  body('description').optional().isLength({ max: 1000 }),
  body('diseaseId').optional().isUUID(),
  body('tags').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { patientId, recordType, description, tags, diseaseId } = req.body;

    // Check if patient exists
    const patient = await User.findByPk(patientId);
    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ error: 'Patient not found' });
    }

    // Lookup patient/disease names for folder structure
    let patientName = '';
    try {
      const p = await User.findByPk(patientId, { attributes: ['firstName','lastName','email'] });
      if (p) patientName = `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.email;
    } catch (e) {}
    let diseaseName = '';
    if (diseaseId) {
      try {
        const disease = await require('../models').Disease.findByPk(diseaseId);
        diseaseName = disease?.name || '';
      } catch (e) {}
    }

    // Upload file to S3 under patient/disease folders
    const uploadResult = await uploadFile(req.file, patientId, recordType, {
      patientName,
      diseaseName
    });

    // Create medical record in database
    const record = await MedicalRecord.create({
      patientId,
      uploadedBy: req.user.id,
      fileName: uploadResult.fileName,
      originalName: uploadResult.originalName,
      fileType: uploadResult.fileType,
      fileSize: uploadResult.fileSize,
      s3Key: uploadResult.s3Key,
      s3Url: uploadResult.s3Url,
      recordType,
      description,
      tags,
      diseaseId
    });

    // Log record upload
    await createActivityLog({
      userId: req.user.id,
      action: 'upload',
      resourceType: 'medical_record',
      resourceId: record.id,
      resourceName: record.originalName,
      details: { recordType, fileSize: record.fileSize },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.status(201).json({
      message: 'Medical record uploaded successfully',
      record
    });
  } catch (error) {
    console.error('Medical record upload error:', error);
    res.status(500).json({ error: 'Failed to upload medical record' });
  }
});

// Update medical record metadata (admin only)
router.put('/:id', authenticateToken, authorizeRoles('admin'), [
  body('description').optional().isLength({ max: 1000 }),
  body('tags').optional().isArray(),
  body('isPublic').optional().isBoolean(),
  body('isArchived').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const record = await MedicalRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Medical record not found' });
    }

    // Update record
    await record.update(req.body);

    // Log record update
    await createActivityLog({
      userId: req.user.id,
      action: 'update',
      resourceType: 'medical_record',
      resourceId: record.id,
      resourceName: record.originalName,
      details: { updatedFields: Object.keys(req.body) },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Medical record updated successfully',
      record
    });
  } catch (error) {
    console.error('Medical record update error:', error);
    res.status(500).json({ error: 'Failed to update medical record' });
  }
});

// Delete medical record (admin only)
router.delete('/:id', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const record = await MedicalRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Medical record not found' });
    }

    // Delete from S3
    await deleteFile(record.s3Key);

    // Delete from database
    await record.destroy();

    // Log record deletion
    await createActivityLog({
      userId: req.user.id,
      action: 'delete',
      resourceType: 'medical_record',
      resourceId: record.id,
      resourceName: record.originalName,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      message: 'Medical record deleted successfully'
    });
  } catch (error) {
    console.error('Medical record deletion error:', error);
    res.status(500).json({ error: 'Failed to delete medical record' });
  }
});

// Get download URL for medical record
router.get('/:id/download', authenticateToken, authorizeResourceAccess('medical_record'), async (req, res) => {
  try {
    const record = await MedicalRecord.findByPk(req.params.id);
    if (!record) {
      return res.status(404).json({ error: 'Medical record not found' });
    }

    // Generate signed download URL
    const downloadUrl = await getSignedDownloadUrl(record.s3Key, 3600); // 1 hour expiry

    // Update access count and last accessed
    await record.update({
      accessCount: record.accessCount + 1,
      lastAccessed: new Date()
    });

    // Log download
    await createActivityLog({
      userId: req.user.id,
      action: 'download',
      resourceType: 'medical_record',
      resourceId: record.id,
      resourceName: record.originalName,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      downloadUrl,
      expiresIn: 3600
    });
  } catch (error) {
    console.error('Download URL generation error:', error);
    res.status(500).json({ error: 'Failed to generate download URL' });
  }
});

// Get medical record statistics
router.get('/stats/overview', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    const stats = await MedicalRecord.findAll({
      attributes: [
        'recordType',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count'],
        [require('sequelize').fn('SUM', require('sequelize').col('fileSize')), 'totalSize']
      ],
      group: ['recordType'],
      raw: true
    });

    const totalRecords = stats.reduce((sum, stat) => sum + parseInt(stat.count), 0);
    const totalSize = stats.reduce((sum, stat) => sum + parseInt(stat.totalSize || 0), 0);

    res.json({
      totalRecords,
      totalSize,
      byType: stats.reduce((acc, stat) => {
        acc[stat.recordType] = {
          count: parseInt(stat.count),
          size: parseInt(stat.totalSize || 0)
        };
        return acc;
      }, {})
    });
  } catch (error) {
    console.error('Medical record stats error:', error);
    res.status(500).json({ error: 'Failed to fetch medical record statistics' });
  }
});

module.exports = router; 