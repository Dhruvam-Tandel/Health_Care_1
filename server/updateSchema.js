const { sequelize } = require('./config/database');
const { Disease } = require('./models');

const updateSchema = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established.');

    // Force sync to update schema
    await sequelize.sync({ alter: true });
    console.log('✅ Database schema updated.');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error updating schema:', error);
    process.exit(1);
  }
};

updateSchema();

