const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Disease = sequelize.define('Disease', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true
  },
  scientificName: {
    type: DataTypes.STRING,
    allowNull: true
  },
  category: {
    type: DataTypes.ENUM(
      'cardiovascular',
      'respiratory',
      'gastrointestinal',
      'neurological',
      'endocrine',
      'dermatological',
      'orthopedic',
      'infectious',
      'mental_health',
      'cancer',
      'autoimmune',
      'other'
    ),
    allowNull: false
  },
  riskLevel: {
    type: DataTypes.ENUM('mild', 'moderate', 'severe'),
    allowNull: false,
    defaultValue: 'moderate'
  },
  symptoms: {
    type: DataTypes.JSON, // Array of symptoms
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  causes: {
    type: DataTypes.JSON, // Array of causes
    allowNull: true
  },
  riskFactors: {
    type: DataTypes.JSON, // Array of risk factors
    allowNull: true
  },
  homeCareTips: {
    type: DataTypes.JSON, // Array of home care tips
    allowNull: true
  },
  whenToConsultDoctor: {
    type: DataTypes.JSON, // Array of warning signs
    allowNull: true
  },
  treatmentOptions: {
    type: DataTypes.JSON, // Array of treatment options
    allowNull: true
  },
  preventionTips: {
    type: DataTypes.JSON, // Array of prevention tips
    allowNull: true
  },
  emergencySymptoms: {
    type: DataTypes.JSON, // Array of emergency symptoms
    allowNull: true
  },
  relatedDiseases: {
    type: DataTypes.JSON, // Array of related disease IDs
    allowNull: true
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  searchKeywords: {
    type: DataTypes.JSON, // Array of search keywords
    allowNull: true
  },
  assessmentQuestions: {
    type: DataTypes.JSON, // Array of assessment questions with scoring
    allowNull: true
  },
  riskThresholds: {
    type: DataTypes.JSON, // Risk scoring thresholds
    allowNull: true
  },
  lastUpdated: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
});

module.exports = Disease; 