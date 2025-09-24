const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const MedicalRecord = sequelize.define('MedicalRecord', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  patientId: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'User',
      key: 'id'
    }
  },
  uploadedBy: {
    type: DataTypes.UUID,
    allowNull: false,
    references: {
      model: 'User',
      key: 'id'
    }
  },
  fileName: {
    type: DataTypes.STRING,
    allowNull: false
  },
  originalName: {
    type: DataTypes.STRING,
    allowNull: false
  },
  fileType: {
    type: DataTypes.STRING,
    allowNull: false
  },
  fileSize: {
    type: DataTypes.INTEGER, // in bytes
    allowNull: false
  },
  s3Key: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  s3Url: {
    type: DataTypes.STRING,
    allowNull: true
  },
  recordType: {
    type: DataTypes.ENUM(
      'lab_report',
      'imaging_report',
      'prescription',
      'discharge_summary',
      'consultation_note',
      'vaccination_record',
      'medical_certificate',
      'other'
    ),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  tags: {
    type: DataTypes.JSON,
    allowNull: true
  },
  diseaseId: {
    type: DataTypes.UUID,
    allowNull: true,
    references: { model: 'Disease', key: 'id' }
  },
  isPublic: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  isArchived: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  uploadedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  lastAccessed: {
    type: DataTypes.DATE,
    allowNull: true
  },
  accessCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
});

module.exports = MedicalRecord; 