const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { Disease } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { createActivityLog } = require('../services/activityLogService');

const router = express.Router();

// Search diseases
router.get('/search', authenticateToken, [
  query('query').isLength({ min: 2, max: 100 }),
  query('category').optional().isIn([
    'cardiovascular', 'respiratory', 'gastrointestinal', 'neurological',
    'endocrine', 'dermatological', 'orthopedic', 'infectious',
    'mental_health', 'cancer', 'autoimmune', 'other'
  ]),
  query('riskLevel').optional().isIn(['mild', 'moderate', 'severe']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { query: searchQuery, category, riskLevel, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {
      isActive: true
    };

    // Build search conditions
    const searchConditions = [
      { name: { [require('sequelize').Op.like]: `%${searchQuery}%` } },
      { scientificName: { [require('sequelize').Op.like]: `%${searchQuery}%` } },
      { symptoms: { [require('sequelize').Op.like]: `%${searchQuery}%` } },
      { searchKeywords: { [require('sequelize').Op.like]: `%${searchQuery}%` } }
    ];

    whereClause[require('sequelize').Op.or] = searchConditions;

    if (category) {
      whereClause.category = category;
    }

    if (riskLevel) {
      whereClause.riskLevel = riskLevel;
    }

    const { count, rows } = await Disease.findAndCountAll({
      where: whereClause,
      order: [
        [require('sequelize').literal(`CASE WHEN name LIKE '${searchQuery}%' THEN 1 ELSE 2 END`), 'ASC'],
        ['name', 'ASC']
      ],
      limit: parseInt(limit),
      offset
    });

    // Log disease search
    await createActivityLog({
      userId: req.user.id,
      action: 'disease_search',
      resourceType: 'disease',
      details: { 
        query: searchQuery,
        category,
        riskLevel,
        resultsCount: count
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      diseases: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Disease search error:', error);
    res.status(500).json({ error: 'Failed to search diseases' });
  }
});

// Get disease by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const disease = await Disease.findByPk(req.params.id);
    if (!disease || !disease.isActive) {
      return res.status(404).json({ error: 'Disease not found' });
    }

    // Log disease access
    await createActivityLog({
      userId: req.user.id,
      action: 'read',
      resourceType: 'disease',
      resourceId: disease.id,
      resourceName: disease.name,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({ disease });
  } catch (error) {
    console.error('Disease fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch disease' });
  }
});

// Get disease recommendations based on symptoms
router.post('/recommendations', authenticateToken, [
  body('symptoms').isArray({ min: 1 }),
  body('age').optional().isInt({ min: 0, max: 120 }),
  body('gender').optional().isIn(['male', 'female', 'other']),
  body('existingConditions').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { symptoms, age, gender, existingConditions = [] } = req.body;

    // Find diseases that match the symptoms
    const matchingDiseases = await Disease.findAll({
      where: {
        isActive: true,
        symptoms: {
          [require('sequelize').Op.overlap]: symptoms
        }
      },
      order: [
        ['riskLevel', 'ASC'], // Prioritize by risk level
        ['name', 'ASC']
      ],
      limit: 10
    });

    // Calculate relevance scores
    const scoredDiseases = matchingDiseases.map(disease => {
      let score = 0;
      const diseaseSymptoms = disease.symptoms || [];

      // Symptom matching score
      const matchedSymptoms = symptoms.filter(symptom => 
        diseaseSymptoms.some(ds => 
          ds.toLowerCase().includes(symptom.toLowerCase()) ||
          symptom.toLowerCase().includes(ds.toLowerCase())
        )
      );
      score += (matchedSymptoms.length / symptoms.length) * 50;

      // Risk level score (higher risk gets higher score)
      const riskScores = { mild: 10, moderate: 20, severe: 30 };
      score += riskScores[disease.riskLevel] || 0;

      // Age and gender considerations
      if (age && disease.riskFactors) {
        const ageRiskFactors = disease.riskFactors.filter(rf => 
          rf.toLowerCase().includes('age') || rf.toLowerCase().includes('elderly')
        );
        if (ageRiskFactors.length > 0) {
          score += 10;
        }
      }

      return {
        ...disease.toJSON(),
        relevanceScore: Math.round(score),
        matchedSymptoms: matchedSymptoms
      };
    });

    // Sort by relevance score
    scoredDiseases.sort((a, b) => b.relevanceScore - a.relevanceScore);

    // Log recommendation request
    await createActivityLog({
      userId: req.user.id,
      action: 'disease_search',
      resourceType: 'disease',
      details: { 
        symptoms,
        age,
        gender,
        recommendationsCount: scoredDiseases.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      recommendations: scoredDiseases.slice(0, 5), // Top 5 recommendations
      totalFound: scoredDiseases.length
    });
  } catch (error) {
    console.error('Disease recommendation error:', error);
    res.status(500).json({ error: 'Failed to generate disease recommendations' });
  }
});

// Get disease categories
router.get('/categories/list', authenticateToken, async (req, res) => {
  try {
    const categories = await Disease.findAll({
      attributes: [
        'category',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      where: { isActive: true },
      group: ['category'],
      raw: true
    });

    res.json({ categories });
  } catch (error) {
    console.error('Categories fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch disease categories' });
  }
});

// Get diseases by category
router.get('/category/:category', authenticateToken, [
  query('riskLevel').optional().isIn(['mild', 'moderate', 'severe']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { category } = req.params;
    const { riskLevel, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const whereClause = {
      category,
      isActive: true
    };

    if (riskLevel) {
      whereClause.riskLevel = riskLevel;
    }

    const { count, rows } = await Disease.findAndCountAll({
      where: whereClause,
      order: [['name', 'ASC']],
      limit: parseInt(limit),
      offset
    });

    res.json({
      diseases: rows,
      total: count,
      page: parseInt(page),
      totalPages: Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Category diseases fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch diseases by category' });
  }
});

// Get emergency symptoms
router.get('/emergency/symptoms', authenticateToken, async (req, res) => {
  try {
    const emergencyDiseases = await Disease.findAll({
      where: {
        isActive: true,
        riskLevel: 'severe',
        emergencySymptoms: {
          [require('sequelize').Op.ne]: null
        }
      },
      attributes: ['id', 'name', 'emergencySymptoms'],
      order: [['name', 'ASC']]
    });

    const emergencySymptoms = emergencyDiseases.reduce((acc, disease) => {
      if (disease.emergencySymptoms) {
        disease.emergencySymptoms.forEach(symptom => {
          if (!acc.includes(symptom)) {
            acc.push(symptom);
          }
        });
      }
      return acc;
    }, []);

    res.json({ emergencySymptoms });
  } catch (error) {
    console.error('Emergency symptoms fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch emergency symptoms' });
  }
});

// Get home care tips for mild conditions
router.get('/home-care/:diseaseId', authenticateToken, async (req, res) => {
  try {
    const disease = await Disease.findByPk(req.params.diseaseId);
    if (!disease || !disease.isActive) {
      return res.status(404).json({ error: 'Disease not found' });
    }

    if (disease.riskLevel !== 'mild') {
      return res.status(400).json({ 
        error: 'Home care tips are only available for mild conditions',
        recommendation: 'Please consult a healthcare professional for moderate or severe conditions'
      });
    }

    res.json({
      disease: {
        id: disease.id,
        name: disease.name,
        riskLevel: disease.riskLevel,
        homeCareTips: disease.homeCareTips,
        whenToConsultDoctor: disease.whenToConsultDoctor
      }
    });
  } catch (error) {
    console.error('Home care tips fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch home care tips' });
  }
});

// Get related diseases
router.get('/:id/related', authenticateToken, async (req, res) => {
  try {
    const disease = await Disease.findByPk(req.params.id);
    if (!disease || !disease.isActive) {
      return res.status(404).json({ error: 'Disease not found' });
    }

    let relatedDiseases = [];
    
    if (disease.relatedDiseases && disease.relatedDiseases.length > 0) {
      relatedDiseases = await Disease.findAll({
        where: {
          id: {
            [require('sequelize').Op.in]: disease.relatedDiseases
          },
          isActive: true
        },
        attributes: ['id', 'name', 'category', 'riskLevel', 'description'],
        limit: 5
      });
    }

    // If no related diseases specified, find diseases in same category
    if (relatedDiseases.length === 0) {
      relatedDiseases = await Disease.findAll({
        where: {
          category: disease.category,
          id: { [require('sequelize').Op.ne]: disease.id },
          isActive: true
        },
        attributes: ['id', 'name', 'category', 'riskLevel', 'description'],
        order: [['name', 'ASC']],
        limit: 5
      });
    }

    res.json({ relatedDiseases });
  } catch (error) {
    console.error('Related diseases fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch related diseases' });
  }
});

// Get disease assessment questions
router.get('/:id/assessment', authenticateToken, async (req, res) => {
  try {
    const disease = await Disease.findByPk(req.params.id);
    if (!disease || !disease.isActive) {
      return res.status(404).json({ error: 'Disease not found' });
    }

    console.log('Disease found:', disease.name);
    console.log('Assessment questions type:', typeof disease.assessmentQuestions);
    console.log('Assessment questions:', disease.assessmentQuestions);

    if (!disease.assessmentQuestions || disease.assessmentQuestions.length === 0) {
      return res.status(404).json({ 
        error: 'Assessment questions not available for this disease',
        message: 'This disease does not have assessment questions configured'
      });
    }

    // Parse JSON if it's a string
    let questions = disease.assessmentQuestions;
    if (typeof questions === 'string') {
      try {
        questions = JSON.parse(questions);
      } catch (e) {
        console.error('Error parsing assessment questions:', e);
        return res.status(500).json({ error: 'Invalid assessment questions format' });
      }
    }

    console.log('Parsed questions:', questions);

    res.json({
      disease: {
        id: disease.id,
        name: disease.name,
        category: disease.category,
        riskLevel: disease.riskLevel
      },
      questions: questions,
      riskThresholds: disease.riskThresholds || {
        low: 0,
        medium: 30,
        high: 60,
        critical: 80
      }
    });
  } catch (error) {
    console.error('Assessment questions fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch assessment questions' });
  }
});

// Submit disease assessment
router.post('/:id/assess', authenticateToken, [
  body('answers').isArray({ min: 1 }),
  body('answers.*.questionId').isString(),
  body('answers.*.value').isString(),
  body('answers.*.score').isInt({ min: 0, max: 100 })
], async (req, res) => {
  try {
    console.log('Assessment submission received:', req.body);
    console.log('Disease ID:', req.params.id);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const disease = await Disease.findByPk(req.params.id);
    if (!disease || !disease.isActive) {
      return res.status(404).json({ error: 'Disease not found' });
    }

    const { answers } = req.body;
    
    // Parse JSON fields if they are strings
    let riskThresholds = disease.riskThresholds;
    if (typeof riskThresholds === 'string') {
      try {
        riskThresholds = JSON.parse(riskThresholds);
      } catch (e) {
        console.error('Error parsing riskThresholds:', e);
        riskThresholds = { low: 0, medium: 30, high: 60, critical: 80 };
      }
    }
    riskThresholds = riskThresholds || { low: 0, medium: 30, high: 60, critical: 80 };

    let assessmentQuestions = disease.assessmentQuestions;
    if (typeof assessmentQuestions === 'string') {
      try {
        assessmentQuestions = JSON.parse(assessmentQuestions);
      } catch (e) {
        console.error('Error parsing assessmentQuestions:', e);
        assessmentQuestions = [];
      }
    }

    // Calculate total risk score
    const totalScore = answers.reduce((sum, answer) => sum + (answer.score || 0), 0);
    const maxPossibleScore = assessmentQuestions && assessmentQuestions.length > 0 ? 
      assessmentQuestions.reduce((sum, q) => sum + (q.maxScore || 10), 0) : 100;
    
    const riskPercentage = Math.round((totalScore / maxPossibleScore) * 100);

    // Determine risk level
    let riskLevel = 'low';
    let recommendation = '';
    let actionRequired = '';

    if (riskPercentage >= riskThresholds.critical) {
      riskLevel = 'critical';
      recommendation = 'URGENT: Please seek immediate medical attention or visit the emergency room.';
      actionRequired = 'emergency';
    } else if (riskPercentage >= riskThresholds.high) {
      riskLevel = 'high';
      recommendation = 'HIGH RISK: Please schedule an appointment with a healthcare provider as soon as possible.';
      actionRequired = 'doctor_appointment';
    } else if (riskPercentage >= riskThresholds.medium) {
      riskLevel = 'medium';
      recommendation = 'MODERATE RISK: Consider consulting a healthcare provider within the next few days.';
      actionRequired = 'optional_appointment';
    } else {
      riskLevel = 'low';
      recommendation = 'LOW RISK: You can try self-care measures and monitor your symptoms.';
      actionRequired = 'self_care';
    }

    // Parse other JSON fields
    let homeCareTips = disease.homeCareTips;
    if (typeof homeCareTips === 'string') {
      try {
        homeCareTips = JSON.parse(homeCareTips);
      } catch (e) {
        homeCareTips = [];
      }
    }

    let treatmentOptions = disease.treatmentOptions;
    if (typeof treatmentOptions === 'string') {
      try {
        treatmentOptions = JSON.parse(treatmentOptions);
      } catch (e) {
        treatmentOptions = [];
      }
    }

    let whenToConsultDoctor = disease.whenToConsultDoctor;
    if (typeof whenToConsultDoctor === 'string') {
      try {
        whenToConsultDoctor = JSON.parse(whenToConsultDoctor);
      } catch (e) {
        whenToConsultDoctor = [];
      }
    }

    let emergencySymptoms = disease.emergencySymptoms;
    if (typeof emergencySymptoms === 'string') {
      try {
        emergencySymptoms = JSON.parse(emergencySymptoms);
      } catch (e) {
        emergencySymptoms = [];
      }
    }

    // Get appropriate recommendations based on risk level
    let careRecommendations = [];
    if (actionRequired === 'self_care' && homeCareTips) {
      careRecommendations = homeCareTips;
    } else if (treatmentOptions) {
      careRecommendations = treatmentOptions;
    }

    // Log assessment submission
    await createActivityLog({
      userId: req.user.id,
      action: 'disease_assessment',
      resourceType: 'disease',
      resourceId: disease.id,
      resourceName: disease.name,
      details: {
        riskPercentage,
        riskLevel,
        actionRequired,
        answersCount: answers.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      assessment: {
        diseaseId: disease.id,
        diseaseName: disease.name,
        riskPercentage,
        riskLevel,
        recommendation,
        actionRequired,
        careRecommendations,
        whenToConsultDoctor: whenToConsultDoctor,
        emergencySymptoms: emergencySymptoms
      },
      nextSteps: {
        actionRequired,
        canSelfCare: actionRequired === 'self_care',
        needsDoctor: actionRequired === 'doctor_appointment' || actionRequired === 'emergency',
        needsEmergency: actionRequired === 'emergency'
      }
    });
  } catch (error) {
    console.error('Disease assessment error:', error);
    res.status(500).json({ error: 'Failed to process disease assessment' });
  }
});

// Get all diseases with assessment capabilities
router.get('/assessment/available', authenticateToken, async (req, res) => {
  try {
    const diseases = await Disease.findAll({
      where: {
        isActive: true,
        assessmentQuestions: {
          [require('sequelize').Op.ne]: null
        }
      },
      attributes: ['id', 'name', 'category', 'riskLevel', 'description'],
      order: [['name', 'ASC']]
    });

    res.json({ diseases });
  } catch (error) {
    console.error('Available assessments fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch available assessments' });
  }
});

// General symptom-based assessment
router.post('/assessment/general', authenticateToken, [
  body('symptoms').isArray({ min: 1 }),
  body('age').optional().isInt({ min: 0, max: 120 }),
  body('gender').optional().isIn(['male', 'female', 'other']),
  body('duration').optional().isIn(['hours', 'days', 'weeks', 'months']),
  body('severity').optional().isIn(['mild', 'moderate', 'severe'])
], async (req, res) => {
  try {
    console.log('General assessment request received:', req.body);
    
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('Validation errors:', errors.array());
      return res.status(400).json({ errors: errors.array() });
    }

    const { symptoms, age, gender, duration, severity } = req.body;
    console.log('Processing symptoms:', symptoms);

    // Find diseases that match the symptoms
    const matchingDiseases = await Disease.findAll({
      where: {
        isActive: true
      },
      order: [['riskLevel', 'ASC']],
      limit: 20
    });

    // Calculate relevance scores and risk levels
    const scoredDiseases = matchingDiseases.map(disease => {
      let score = 0;
      const diseaseSymptoms = disease.symptoms || [];
      const matchedSymptoms = symptoms.filter(symptom => 
        diseaseSymptoms.some(ds => 
          ds.toLowerCase().includes(symptom.toLowerCase()) ||
          symptom.toLowerCase().includes(ds.toLowerCase())
        )
      );
      
      // Symptom matching score (0-50 points)
      score += (matchedSymptoms.length / symptoms.length) * 50;

      // Risk level adjustment
      const riskScores = { mild: 10, moderate: 20, severe: 30 };
      score += riskScores[disease.riskLevel] || 0;

      // Duration factor
      if (duration === 'hours' && disease.riskLevel === 'severe') score += 20;
      if (duration === 'days' && disease.riskLevel === 'moderate') score += 15;
      if (duration === 'weeks' && disease.riskLevel === 'mild') score += 10;

      // Severity factor
      if (severity === 'severe') score += 20;
      if (severity === 'moderate') score += 10;

      // Determine overall risk level
      let overallRisk = 'low';
      if (score >= 70) overallRisk = 'critical';
      else if (score >= 50) overallRisk = 'high';
      else if (score >= 30) overallRisk = 'medium';

      return {
        ...disease.toJSON(),
        relevanceScore: Math.round(score),
        matchedSymptoms: matchedSymptoms,
        overallRisk: overallRisk,
        recommendation: overallRisk === 'critical' ? 'URGENT: Seek immediate medical attention' :
                       overallRisk === 'high' ? 'HIGH RISK: Schedule doctor appointment soon' :
                       overallRisk === 'medium' ? 'MODERATE RISK: Consider consulting a healthcare provider' :
                       'LOW RISK: Try self-care measures and monitor symptoms'
      };
    });

    // Sort by relevance score
    scoredDiseases.sort((a, b) => b.relevanceScore - a.relevanceScore);

    // Log general assessment
    await createActivityLog({
      userId: req.user.id,
      action: 'general_assessment',
      resourceType: 'disease',
      details: { 
        symptoms,
        age,
        gender,
        duration,
        severity,
        resultsCount: scoredDiseases.length
      },
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      status: 'success'
    });

    res.json({
      assessment: {
        symptoms: symptoms,
        age: age,
        gender: gender,
        duration: duration,
        severity: severity,
        totalDiseasesFound: scoredDiseases.length
      },
      recommendations: scoredDiseases.slice(0, 5), // Top 5 recommendations
      topRisk: scoredDiseases[0]?.overallRisk || 'low',
      generalAdvice: {
        immediate: scoredDiseases.some(d => d.overallRisk === 'critical') ? 
          'Seek immediate medical attention for any critical risk conditions' : null,
        doctor: scoredDiseases.some(d => d.overallRisk === 'high') ? 
          'Schedule an appointment with a healthcare provider for high-risk conditions' : null,
        selfCare: scoredDiseases.every(d => d.overallRisk === 'low') ? 
          'You can try self-care measures and monitor your symptoms' : null
      }
    });
  } catch (error) {
    console.error('General assessment error:', error);
    res.status(500).json({ error: 'Failed to process general assessment' });
  }
});

module.exports = router; 