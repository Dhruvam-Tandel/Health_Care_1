const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Vitals = sequelize.define('Vitals', {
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
  recordedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  // Blood Pressure
  systolicBP: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 70,
      max: 200
    }
  },
  diastolicBP: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 40,
      max: 130
    }
  },
  // Blood Sugar
  bloodSugar: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    validate: {
      min: 20,
      max: 600
    }
  },
  bloodSugarType: {
    type: DataTypes.ENUM('fasting', 'post_meal', 'random'),
    allowNull: true
  },
  // Weight
  weight: {
    type: DataTypes.DECIMAL(5, 2), // in kg
    allowNull: true,
    validate: {
      min: 1,
      max: 300
    }
  },
  // Height
  height: {
    type: DataTypes.DECIMAL(5, 2), // in cm
    allowNull: true,
    validate: {
      min: 50,
      max: 250
    }
  },
  // BMI (calculated)
  bmi: {
    type: DataTypes.DECIMAL(4, 2),
    allowNull: true
  },
  // Temperature
  temperature: {
    type: DataTypes.DECIMAL(4, 2), // in Celsius
    allowNull: true,
    validate: {
      min: 30,
      max: 45
    }
  },
  // Heart Rate
  heartRate: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 40,
      max: 200
    }
  },
  // Oxygen Saturation
  oxygenSaturation: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 70,
      max: 100
    }
  },
  // Respiratory Rate
  respiratoryRate: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 8,
      max: 40
    }
  },
  // Pain Level
  painLevel: {
    type: DataTypes.INTEGER,
    allowNull: true,
    validate: {
      min: 0,
      max: 10
    }
  },
  // Additional vitals as JSON
  additionalVitals: {
    type: DataTypes.JSON,
    allowNull: true
  },
  // Notes
  notes: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  // Source of measurement
  measurementSource: {
    type: DataTypes.ENUM('self', 'doctor', 'nurse', 'device', 'lab'),
    defaultValue: 'self'
  },
  // Device used (if applicable)
  deviceUsed: {
    type: DataTypes.STRING,
    allowNull: true
  },
  // Unit of measurement
  unit: {
    type: DataTypes.STRING,
    allowNull: true
  },
  // Status
  status: {
    type: DataTypes.ENUM('normal', 'warning', 'critical'),
    defaultValue: 'normal'
  },
  // Alert flag
  isAlert: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  // Alert message
  alertMessage: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  hooks: {
    beforeSave: async (vital) => {
      // Calculate BMI if weight and height are provided
      if (vital.weight && vital.height) {
        const heightInMeters = vital.height / 100;
        vital.bmi = (vital.weight / (heightInMeters * heightInMeters)).toFixed(2);
      }
      
      // Set status based on values
      vital.status = 'normal';
      vital.isAlert = false;
      
      // Blood Pressure alerts
      if (vital.systolicBP && vital.diastolicBP) {
        if (vital.systolicBP >= 180 || vital.diastolicBP >= 110) {
          vital.status = 'critical';
          vital.isAlert = true;
          vital.alertMessage = 'High blood pressure detected';
        } else if (vital.systolicBP >= 140 || vital.diastolicBP >= 90) {
          vital.status = 'warning';
        }
      }
      
      // Blood Sugar alerts
      if (vital.bloodSugar) {
        if (vital.bloodSugar > 300 || vital.bloodSugar < 70) {
          vital.status = 'critical';
          vital.isAlert = true;
          vital.alertMessage = 'Abnormal blood sugar levels detected';
        } else if (vital.bloodSugar > 200 || vital.bloodSugar < 80) {
          vital.status = 'warning';
        }
      }
      
      // Heart Rate alerts
      if (vital.heartRate) {
        if (vital.heartRate > 100 || vital.heartRate < 60) {
          vital.status = 'warning';
        }
      }
      
      // Temperature alerts
      if (vital.temperature) {
        if (vital.temperature > 38 || vital.temperature < 35) {
          vital.status = 'warning';
        }
      }
    }
  }
});

module.exports = Vitals; 