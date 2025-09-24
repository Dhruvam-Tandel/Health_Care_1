# Smart HealthVault - Backend Server

A comprehensive cloud-based health record and intelligent patient guidance system built with Node.js, Express.js, and MySQL/PostgreSQL.

## 🏗️ Architecture

- **Framework**: Express.js with RESTful API design
- **Database**: MySQL/PostgreSQL with Sequelize ORM
- **Authentication**: JWT-based authentication
- **File Storage**: AWS S3 for secure medical record storage
- **Security**: Helmet, CORS, Rate limiting, Input validation
- **Logging**: Comprehensive activity logging and audit trails

## 📋 Features

### 🔐 Authentication & Authorization
- JWT-based authentication
- Role-based access control (Patient, Doctor, Admin)
- Password hashing with bcrypt
- Session management

### 👥 User Management
- Multi-role user system
- Patient profiles with medical history
- Doctor profiles with specializations
- Admin user management

### 📅 Appointment System
- Appointment booking and management
- Status tracking (pending, confirmed, completed, cancelled)
- Doctor assignment and scheduling
- Virtual appointment support

### 📁 Medical Records
- Secure file upload to AWS S3
- Multiple file type support (PDF, images, documents)
- Role-based access control
- Signed URL generation for secure downloads

### 🧠 Smart Disease Guidance
- Comprehensive disease database
- Risk level classification (Mild, Moderate, Severe)
- Symptom-based disease recommendations
- Home care tips and emergency guidance

### 📊 Health Vitals Tracking
- Multiple vital signs tracking (BP, Sugar, Weight, etc.)
- Automated alerts for abnormal values
- Trend analysis and visualization support
- BMI calculation

### 📈 Activity Monitoring
- Comprehensive audit trails
- Suspicious activity detection
- Activity statistics and reporting
- Log export functionality

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MySQL or PostgreSQL database
- AWS account (for S3 storage)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd smart-healthvault/server
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```env
   # Server Configuration
   PORT=5000
   NODE_ENV=development
   
   # Database Configuration
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=healthvault_db
   DB_USER=root
   DB_PASSWORD=your_password
   
   # JWT Configuration
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRES_IN=24h
   
   # AWS Configuration
   AWS_ACCESS_KEY_ID=your_aws_access_key
   AWS_SECRET_ACCESS_KEY=your_aws_secret_key
   AWS_REGION=us-east-1
   AWS_S3_BUCKET=healthvault-storage
   ```

4. **Database Setup**
   ```bash
   # Create database
   mysql -u root -p
   CREATE DATABASE healthvault_db;
   
   # Or for PostgreSQL
   createdb healthvault_db
   ```

5. **Start the server**
   ```bash
   npm run dev
   ```

The server will start on `http://localhost:5000`

## 📚 API Documentation

### Authentication Endpoints

#### POST `/api/auth/register`
Register a new user
```json
{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "role": "patient",
  "phone": "1234567890"
}
```

#### POST `/api/auth/login`
Login user
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

#### GET `/api/auth/profile`
Get current user profile

#### PUT `/api/auth/profile`
Update user profile

### Appointment Endpoints

#### GET `/api/appointments`
Get appointments (filtered by role)

#### POST `/api/appointments`
Create appointment request (patients only)

#### PUT `/api/appointments/:id`
Update appointment (admin/doctor only)

#### GET `/api/appointments/doctors/available`
Get available doctors

### Medical Records Endpoints

#### GET `/api/medical-records`
Get medical records (filtered by role)

#### POST `/api/medical-records/upload`
Upload medical record (admin only)

#### GET `/api/medical-records/:id/download`
Get download URL for medical record

### Disease Guidance Endpoints

#### GET `/api/diseases/search`
Search diseases
```
?query=diabetes&category=endocrine&riskLevel=moderate
```

#### POST `/api/diseases/recommendations`
Get disease recommendations based on symptoms
```json
{
  "symptoms": ["fever", "cough", "fatigue"],
  "age": 35,
  "gender": "male"
}
```

#### GET `/api/diseases/emergency/symptoms`
Get emergency symptoms list

### Vitals Tracking Endpoints

#### GET `/api/vitals`
Get vitals (filtered by role)

#### POST `/api/vitals`
Add new vital entry (patients only)
```json
{
  "systolicBP": 120,
  "diastolicBP": 80,
  "bloodSugar": 95,
  "weight": 70.5,
  "notes": "Morning reading"
}
```

#### GET `/api/vitals/chart/data`
Get vitals data for charts
```
?vitalType=blood_pressure&days=30
```

### User Management Endpoints

#### GET `/api/users`
Get all users (admin only)

#### GET `/api/users/doctors/list`
Get doctors list

#### GET `/api/users/patients/list`
Get patients list (doctor/admin only)

### Activity Logs Endpoints

#### GET `/api/logs`
Get activity logs (admin only)

#### GET `/api/logs/suspicious`
Get suspicious activities (admin only)

#### GET `/api/logs/stats`
Get activity statistics (admin only)

## 🔧 Database Models

### User Model
- Multi-role support (patient, doctor, admin)
- Profile information
- Medical history and allergies
- Doctor specializations

### Appointment Model
- Patient and doctor relationships
- Status tracking
- Diagnosis and prescription fields
- Virtual appointment support

### MedicalRecord Model
- File metadata
- S3 integration
- Access tracking
- Record categorization

### Disease Model
- Comprehensive disease information
- Risk level classification
- Symptoms and causes
- Treatment options

### Vitals Model
- Multiple vital signs
- Automated alerts
- Trend analysis support
- BMI calculation

### ActivityLog Model
- Comprehensive audit trails
- Security monitoring
- Performance tracking

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Role-based Access Control**: Granular permissions
- **Input Validation**: Comprehensive request validation
- **Rate Limiting**: Protection against abuse
- **CORS Configuration**: Secure cross-origin requests
- **Helmet Security**: HTTP security headers
- **File Upload Security**: Type and size validation
- **Audit Logging**: Complete activity tracking

## 🚀 Deployment

### AWS Deployment

1. **EC2 Setup**
   ```bash
   # Install Node.js and PM2
   curl -sL https://deb.nodesource.com/setup_16.x | sudo -E bash -
   sudo apt-get install -y nodejs
   sudo npm install -g pm2
   
   # Clone and setup
   git clone <repository-url>
   cd smart-healthvault/server
   npm install
   npm run build
   
   # Start with PM2
   pm2 start index.js --name healthvault-server
   pm2 startup
   pm2 save
   ```

2. **RDS Database**
   - Create MySQL/PostgreSQL RDS instance
   - Configure security groups
   - Update environment variables

3. **S3 Storage**
   - Create S3 bucket for medical records
   - Configure CORS and bucket policies
   - Set up IAM roles and permissions

4. **Load Balancer**
   - Configure Application Load Balancer
   - Set up SSL certificate
   - Configure health checks

### Environment Variables for Production

```env
NODE_ENV=production
PORT=5000

# Database
DB_HOST=your-rds-endpoint
DB_PORT=3306
DB_NAME=healthvault_db
DB_USER=your_db_user
DB_PASSWORD=your_db_password

# JWT
JWT_SECRET=your_very_secure_jwt_secret
JWT_EXPIRES_IN=24h

# AWS
AWS_ACCESS_KEY_ID=your_aws_access_key
AWS_SECRET_ACCESS_KEY=your_aws_secret_key
AWS_REGION=us-east-1
AWS_S3_BUCKET=your-healthvault-storage-bucket

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

## 📊 Monitoring & Logging

### Activity Monitoring
- All user actions are logged
- Suspicious activity detection
- Performance metrics tracking
- Security event monitoring

### Health Checks
- Database connectivity
- AWS S3 connectivity
- Service availability
- Response time monitoring

### Log Management
- Structured logging
- Log rotation
- Error tracking
- Performance monitoring

## 🔧 Development

### Scripts
```bash
npm run dev          # Start development server
npm run start        # Start production server
npm run test         # Run tests
npm run build        # Build for production
```

### Database Migrations
```bash
# Sync database (development)
npm run db:sync

# Run migrations (production)
npm run db:migrate
```

### Testing
```bash
npm test             # Run all tests
npm run test:unit    # Run unit tests
npm run test:integration  # Run integration tests
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team
- Check the documentation

## 🔄 Updates

Stay updated with the latest features and security patches by regularly pulling from the main branch and reviewing the changelog. 