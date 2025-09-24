const User = require('./User');
const Appointment = require('./Appointment');
const MedicalRecord = require('./MedicalRecord');
const Disease = require('./Disease');
const Vitals = require('./Vitals');
const ActivityLog = require('./ActivityLog');

// User associations
User.hasMany(Appointment, { as: 'patientAppointments', foreignKey: 'patientId' });
User.hasMany(Appointment, { as: 'doctorAppointments', foreignKey: 'doctorId' });
User.hasMany(MedicalRecord, { as: 'patientRecords', foreignKey: 'patientId' });
User.hasMany(MedicalRecord, { as: 'uploadedRecords', foreignKey: 'uploadedBy' });
User.hasMany(Vitals, { as: 'patientVitals', foreignKey: 'patientId' });
User.hasMany(ActivityLog, { as: 'userLogs', foreignKey: 'userId' });

// Appointment associations
Appointment.belongsTo(User, { as: 'patient', foreignKey: 'patientId' });
Appointment.belongsTo(User, { as: 'doctor', foreignKey: 'doctorId' });

// MedicalRecord associations
MedicalRecord.belongsTo(User, { as: 'patient', foreignKey: 'patientId' });
MedicalRecord.belongsTo(User, { as: 'uploader', foreignKey: 'uploadedBy' });
MedicalRecord.belongsTo(Disease, { as: 'disease', foreignKey: 'diseaseId' });

// Vitals associations
Vitals.belongsTo(User, { as: 'patient', foreignKey: 'patientId' });

// ActivityLog associations
ActivityLog.belongsTo(User, { as: 'user', foreignKey: 'userId' });

module.exports = {
  User,
  Appointment,
  MedicalRecord,
  Disease,
  Vitals,
  ActivityLog
}; 