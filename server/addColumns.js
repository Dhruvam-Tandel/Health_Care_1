const { sequelize } = require('./config/database');

const addColumns = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established.');

    // Add the new columns to the Disease table
    await sequelize.query('ALTER TABLE Disease ADD COLUMN assessment_questions TEXT;');
    console.log('✅ Added assessment_questions column');
    
    await sequelize.query('ALTER TABLE Disease ADD COLUMN risk_thresholds TEXT;');
    console.log('✅ Added risk_thresholds column');

    console.log('✅ All columns added successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error adding columns:', error);
    process.exit(1);
  }
};

addColumns();

