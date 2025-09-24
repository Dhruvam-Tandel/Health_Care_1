const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const ActivityLog = sequelize.define('ActivityLog', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: true, // Allow null for system logs
    references: {
      model: 'User',
      key: 'id'
    }
  },
  action: {
    type: DataTypes.ENUM(
      'login',
      'logout',
      'create',
      'read',
      'update',
      'delete',
      'upload',
      'download',
      'export',
      'import',
      'approve',
      'reject',
      'assign',
      'schedule',
      'cancel',
      'access_denied',
      'password_change',
      'profile_update',
      'appointment_request',
      'medical_record_access',
      'vitals_entry',
      'disease_search',
      'admin_action'
    ),
    allowNull: false
  },
  resourceType: {
    type: DataTypes.ENUM(
      'user',
      'appointment',
      'medical_record',
      'disease',
      'vitals',
      'activity_log',
      'system'
    ),
    allowNull: false
  },
  resourceId: {
    type: DataTypes.UUID,
    allowNull: true
  },
  resourceName: {
    type: DataTypes.STRING,
    allowNull: true
  },
  details: {
    type: DataTypes.JSON,
    allowNull: true
  },
  ipAddress: {
    type: DataTypes.STRING,
    allowNull: true
  },
  userAgent: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  sessionId: {
    type: DataTypes.STRING,
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM('success', 'failure', 'pending'),
    defaultValue: 'success'
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  duration: {
    type: DataTypes.INTEGER, // in milliseconds
    allowNull: true
  },
  severity: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'critical'),
    defaultValue: 'low'
  },
  isSuspicious: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  location: {
    type: DataTypes.STRING,
    allowNull: true
  },
  deviceInfo: {
    type: DataTypes.JSON,
    allowNull: true
  }
});

module.exports = ActivityLog; 