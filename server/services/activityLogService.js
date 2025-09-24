const { ActivityLog } = require('../models');

const createActivityLog = async (logData) => {
  try {
    const {
      userId,
      action,
      resourceType,
      resourceId,
      resourceName,
      details,
      ipAddress,
      userAgent,
      sessionId,
      status = 'success',
      errorMessage,
      duration,
      severity = 'low',
      isSuspicious = false,
      location,
      deviceInfo
    } = logData;

    const log = await ActivityLog.create({
      userId,
      action,
      resourceType,
      resourceId,
      resourceName,
      details,
      ipAddress,
      userAgent,
      sessionId,
      status,
      errorMessage,
      duration,
      severity,
      isSuspicious,
      location,
      deviceInfo,
      timestamp: new Date()
    });

    return log;
  } catch (error) {
    console.error('Error creating activity log:', error);
    // Don't throw error to avoid breaking the main functionality
    return null;
  }
};

const getActivityLogs = async (filters = {}, page = 1, limit = 50) => {
  try {
    const offset = (page - 1) * limit;
    const whereClause = {};

    if (filters.userId) whereClause.userId = filters.userId;
    if (filters.action) whereClause.action = filters.action;
    if (filters.resourceType) whereClause.resourceType = filters.resourceType;
    if (filters.status) whereClause.status = filters.status;
    if (filters.severity) whereClause.severity = filters.severity;
    if (filters.isSuspicious !== undefined) whereClause.isSuspicious = filters.isSuspicious;

    if (filters.startDate && filters.endDate) {
      whereClause.timestamp = {
        [require('sequelize').Op.between]: [filters.startDate, filters.endDate]
      };
    }

    const { count, rows } = await ActivityLog.findAndCountAll({
      where: whereClause,
      include: [
        {
          model: require('../models').User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email', 'role']
        }
      ],
      order: [['timestamp', 'DESC']],
      limit,
      offset
    });

    return {
      logs: rows,
      total: count,
      page,
      totalPages: Math.ceil(count / limit)
    };
  } catch (error) {
    console.error('Error fetching activity logs:', error);
    throw error;
  }
};

const getSuspiciousActivities = async (days = 7) => {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const suspiciousLogs = await ActivityLog.findAll({
      where: {
        isSuspicious: true,
        timestamp: {
          [require('sequelize').Op.gte]: startDate
        }
      },
      include: [
        {
          model: require('../models').User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email', 'role']
        }
      ],
      order: [['timestamp', 'DESC']]
    });

    return suspiciousLogs;
  } catch (error) {
    console.error('Error fetching suspicious activities:', error);
    throw error;
  }
};

const getActivityStats = async (days = 30) => {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const stats = await ActivityLog.findAll({
      where: {
        timestamp: {
          [require('sequelize').Op.gte]: startDate
        }
      },
      attributes: [
        'action',
        'status',
        'severity',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      group: ['action', 'status', 'severity'],
      raw: true
    });

    return stats;
  } catch (error) {
    console.error('Error fetching activity stats:', error);
    throw error;
  }
};

const cleanupOldLogs = async (daysToKeep = 90) => {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const deletedCount = await ActivityLog.destroy({
      where: {
        timestamp: {
          [require('sequelize').Op.lt]: cutoffDate
        },
        severity: {
          [require('sequelize').Op.ne]: 'critical'
        }
      }
    });

    return deletedCount;
  } catch (error) {
    console.error('Error cleaning up old logs:', error);
    throw error;
  }
};

module.exports = {
  createActivityLog,
  getActivityLogs,
  getSuspiciousActivities,
  getActivityStats,
  cleanupOldLogs
}; 