const express = require('express');
const { query, validationResult } = require('express-validator');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { 
  getActivityLogs, 
  getSuspiciousActivities, 
  getActivityStats, 
  cleanupOldLogs 
} = require('../services/activityLogService');

const router = express.Router();

// Get activity logs (admin only)
router.get('/', authenticateToken, authorizeRoles('admin'), [
  query('userId').optional().isUUID(),
  query('action').optional().isIn([
    'login', 'logout', 'create', 'read', 'update', 'delete', 'upload',
    'download', 'export', 'import', 'approve', 'reject', 'assign',
    'schedule', 'cancel', 'access_denied', 'password_change',
    'profile_update', 'appointment_request', 'medical_record_access',
    'vitals_entry', 'disease_search', 'admin_action'
  ]),
  query('resourceType').optional().isIn([
    'user', 'appointment', 'medical_record', 'disease', 'vitals', 'activity_log', 'system'
  ]),
  query('status').optional().isIn(['success', 'failure', 'pending']),
  query('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const filters = {
      userId: req.query.userId,
      action: req.query.action,
      resourceType: req.query.resourceType,
      status: req.query.status,
      severity: req.query.severity,
      startDate: req.query.startDate,
      endDate: req.query.endDate
    };

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    const result = await getActivityLogs(filters, page, limit);

    res.json(result);
  } catch (error) {
    console.error('Activity logs fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch activity logs' });
  }
});

// Get suspicious activities (admin only)
router.get('/suspicious', authenticateToken, authorizeRoles('admin'), [
  query('days').optional().isInt({ min: 1, max: 30 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const days = parseInt(req.query.days) || 7;
    const suspiciousActivities = await getSuspiciousActivities(days);

    res.json({
      suspiciousActivities,
      period: `${days} days`
    });
  } catch (error) {
    console.error('Suspicious activities fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch suspicious activities' });
  }
});

// Get activity statistics (admin only)
router.get('/stats', authenticateToken, authorizeRoles('admin'), [
  query('days').optional().isInt({ min: 1, max: 365 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const days = parseInt(req.query.days) || 30;
    const stats = await getActivityStats(days);

    // Process statistics
    const processedStats = {
      totalActions: stats.reduce((sum, stat) => sum + parseInt(stat.count), 0),
      byAction: {},
      byStatus: {},
      bySeverity: {}
    };

    stats.forEach(stat => {
      // By action
      if (!processedStats.byAction[stat.action]) {
        processedStats.byAction[stat.action] = 0;
      }
      processedStats.byAction[stat.action] += parseInt(stat.count);

      // By status
      if (!processedStats.byStatus[stat.status]) {
        processedStats.byStatus[stat.status] = 0;
      }
      processedStats.byStatus[stat.status] += parseInt(stat.count);

      // By severity
      if (!processedStats.bySeverity[stat.severity]) {
        processedStats.bySeverity[stat.severity] = 0;
      }
      processedStats.bySeverity[stat.severity] += parseInt(stat.count);
    });

    res.json({
      ...processedStats,
      period: `${days} days`,
      rawStats: stats
    });
  } catch (error) {
    console.error('Activity stats error:', error);
    res.status(500).json({ error: 'Failed to fetch activity statistics' });
  }
});

// Cleanup old logs (admin only)
router.delete('/cleanup', authenticateToken, authorizeRoles('admin'), [
  query('daysToKeep').optional().isInt({ min: 30, max: 365 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const daysToKeep = parseInt(req.query.daysToKeep) || 90;
    const deletedCount = await cleanupOldLogs(daysToKeep);

    res.json({
      message: 'Log cleanup completed successfully',
      deletedCount,
      daysKept: daysToKeep
    });
  } catch (error) {
    console.error('Log cleanup error:', error);
    res.status(500).json({ error: 'Failed to cleanup old logs' });
  }
});

// Get user activity summary (admin only)
router.get('/user/:userId/summary', authenticateToken, authorizeRoles('admin'), [
  query('days').optional().isInt({ min: 1, max: 365 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { userId } = req.params;
    const days = parseInt(req.query.days) || 30;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const filters = {
      userId,
      startDate,
      endDate: new Date()
    };

    const userLogs = await getActivityLogs(filters, 1, 1000);

    // Calculate summary
    const summary = {
      totalActions: userLogs.total,
      period: `${days} days`,
      byAction: {},
      byResourceType: {},
      byStatus: {},
      suspiciousCount: 0,
      lastActivity: null
    };

    userLogs.logs.forEach(log => {
      // By action
      if (!summary.byAction[log.action]) {
        summary.byAction[log.action] = 0;
      }
      summary.byAction[log.action]++;

      // By resource type
      if (!summary.byResourceType[log.resourceType]) {
        summary.byResourceType[log.resourceType] = 0;
      }
      summary.byResourceType[log.resourceType]++;

      // By status
      if (!summary.byStatus[log.status]) {
        summary.byStatus[log.status] = 0;
      }
      summary.byStatus[log.status]++;

      // Suspicious activities
      if (log.isSuspicious) {
        summary.suspiciousCount++;
      }

      // Last activity
      if (!summary.lastActivity || log.timestamp > summary.lastActivity) {
        summary.lastActivity = log.timestamp;
      }
    });

    res.json(summary);
  } catch (error) {
    console.error('User activity summary error:', error);
    res.status(500).json({ error: 'Failed to fetch user activity summary' });
  }
});

// Export logs (admin only)
router.get('/export', authenticateToken, authorizeRoles('admin'), [
  query('startDate').isISO8601(),
  query('endDate').isISO8601(),
  query('format').optional().isIn(['json', 'csv'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { startDate, endDate, format = 'json' } = req.query;
    const filters = { startDate, endDate };

    const logs = await getActivityLogs(filters, 1, 10000); // Get all logs in date range

    if (format === 'csv') {
      // Convert to CSV format
      const csvHeaders = [
        'Timestamp', 'User ID', 'Action', 'Resource Type', 'Resource ID',
        'Status', 'Severity', 'IP Address', 'User Agent'
      ];

      const csvData = logs.logs.map(log => [
        log.timestamp,
        log.userId,
        log.action,
        log.resourceType,
        log.resourceId || '',
        log.status,
        log.severity,
        log.ipAddress || '',
        log.userAgent || ''
      ]);

      const csvContent = [csvHeaders, ...csvData]
        .map(row => row.map(cell => `"${cell}"`).join(','))
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=activity_logs_${startDate}_${endDate}.csv`);
      res.send(csvContent);
    } else {
      // JSON format
      res.json({
        exportInfo: {
          startDate,
          endDate,
          totalRecords: logs.total,
          exportedAt: new Date().toISOString()
        },
        logs: logs.logs
      });
    }
  } catch (error) {
    console.error('Log export error:', error);
    res.status(500).json({ error: 'Failed to export logs' });
  }
});

module.exports = router; 