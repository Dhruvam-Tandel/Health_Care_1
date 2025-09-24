const bcrypt = require('bcryptjs');
require('./models'); // Ensure all models are registered
const { User } = require('./models');
const { sequelize } = require('./config/database');

const createDemoUsers = async () => {
  try {
    // Sync database first
    await sequelize.sync({ alter: true });
    console.log('✅ Database synchronized.');

    // Check if demo users already exist
    const existingUsers = await User.findAll({
      where: {
        email: ['patient@demo.com', 'doctor@demo.com', 'admin@demo.com']
      }
    });

    if (existingUsers.length > 0) {
      console.log('✅ Demo users already exist.');
      return;
    }

    // Hash password
    const hashedPassword = await bcrypt.hash('password123', 10);

    // Create demo users
    const demoUsers = [
      {
        email: 'patient@demo.com',
        password: hashedPassword,
        firstName: 'John',
        lastName: 'Patient',
        role: 'patient',
        phone: '+1234567890',
        isActive: true
      },
      {
        email: 'doctor@demo.com',
        password: hashedPassword,
        firstName: 'Dr. Sarah',
        lastName: 'Doctor',
        role: 'doctor',
        phone: '+1234567891',
        specialization: 'Cardiology',
        licenseNumber: 'MD123456',
        experience: 10,
        isActive: true
      },
      {
        email: 'admin@demo.com',
        password: hashedPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: 'admin',
        phone: '+1234567892',
        isActive: true
      }
    ];

    // Insert demo users
    for (const userData of demoUsers) {
      await User.create(userData);
      console.log(`✅ Created user: ${userData.email}`);
    }

    console.log('✅ All demo users created successfully!');
    console.log('\nDemo Credentials:');
    console.log('Patient: patient@demo.com / password123');
    console.log('Doctor: doctor@demo.com / password123');
    console.log('Admin: admin@demo.com / password123');

  } catch (error) {
    console.error('❌ Error creating demo users:', error);
  } finally {
    await sequelize.close();
  }
};

createDemoUsers(); 