const { Disease } = require('./models');
const { sequelize } = require('./config/database');

const sampleDiseases = [
  {
    name: "Common Cold",
    scientificName: "Viral Upper Respiratory Tract Infection",
    category: "infectious",
    riskLevel: "mild",
    symptoms: ["runny nose", "sneezing", "sore throat", "cough", "mild fever", "headache"],
    description: "A viral infection affecting the upper respiratory tract, typically causing mild symptoms.",
    causes: ["Rhinovirus", "Coronavirus", "Adenovirus", "Respiratory syncytial virus"],
    riskFactors: ["Weakened immune system", "Close contact with infected person", "Seasonal changes"],
    homeCareTips: [
      "Get plenty of rest",
      "Stay hydrated by drinking fluids",
      "Use saline nasal drops or sprays",
      "Gargle with warm salt water",
      "Use a humidifier to moisten the air",
      "Take over-the-counter pain relievers if needed"
    ],
    whenToConsultDoctor: [
      "Symptoms persist for more than 10 days",
      "High fever (above 101.3°F or 38.5°C)",
      "Severe headache or facial pain",
      "Difficulty breathing",
      "Symptoms worsen after initial improvement"
    ],
    treatmentOptions: [
      "Rest and hydration",
      "Over-the-counter medications for symptom relief",
      "Antiviral medications (in some cases)",
      "Prescription medications for complications"
    ],
    preventionTips: [
      "Wash hands frequently",
      "Avoid close contact with sick people",
      "Cover mouth and nose when coughing or sneezing",
      "Clean and disinfect frequently touched surfaces",
      "Maintain a healthy lifestyle"
    ],
    emergencySymptoms: [
      "Difficulty breathing",
      "Chest pain",
      "Severe dehydration",
      "Confusion or disorientation"
    ],
    assessmentQuestions: [
      {
        id: "cold_duration",
        question: "How long have you been experiencing symptoms?",
        type: "single_choice",
        options: [
          { value: "less_than_3_days", label: "Less than 3 days", score: 5 },
          { value: "3_7_days", label: "3-7 days", score: 10 },
          { value: "1_2_weeks", label: "1-2 weeks", score: 20 },
          { value: "more_than_2_weeks", label: "More than 2 weeks", score: 30 }
        ],
        maxScore: 30
      },
      {
        id: "fever_severity",
        question: "What is your current temperature?",
        type: "single_choice",
        options: [
          { value: "no_fever", label: "No fever (below 100.4°F/38°C)", score: 0 },
          { value: "mild_fever", label: "Mild fever (100.4-101.3°F/38-38.5°C)", score: 10 },
          { value: "moderate_fever", label: "Moderate fever (101.4-102.2°F/38.6-39°C)", score: 20 },
          { value: "high_fever", label: "High fever (above 102.2°F/39°C)", score: 30 }
        ],
        maxScore: 30
      },
      {
        id: "breathing_difficulty",
        question: "Are you experiencing any breathing difficulties?",
        type: "single_choice",
        options: [
          { value: "no_difficulty", label: "No breathing difficulties", score: 0 },
          { value: "mild_difficulty", label: "Mild shortness of breath with activity", score: 15 },
          { value: "moderate_difficulty", label: "Shortness of breath at rest", score: 30 },
          { value: "severe_difficulty", label: "Severe breathing difficulty", score: 50 }
        ],
        maxScore: 50
      },
      {
        id: "symptom_severity",
        question: "How would you rate the overall severity of your symptoms?",
        type: "single_choice",
        options: [
          { value: "mild", label: "Mild - can perform daily activities", score: 5 },
          { value: "moderate", label: "Moderate - some difficulty with daily activities", score: 15 },
          { value: "severe", label: "Severe - significant difficulty with daily activities", score: 25 },
          { value: "very_severe", label: "Very severe - unable to perform daily activities", score: 40 }
        ],
        maxScore: 40
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["cold", "flu", "viral infection", "upper respiratory", "nasal congestion"],
    isActive: true
  },
  {
    name: "Influenza (Flu)",
    scientificName: "Influenza Virus Infection",
    category: "infectious",
    riskLevel: "moderate",
    symptoms: ["high fever", "body aches", "fatigue", "cough", "sore throat", "headache", "chills"],
    description: "A viral infection that affects the respiratory system, often more severe than a common cold.",
    causes: ["Influenza A virus", "Influenza B virus", "Influenza C virus"],
    riskFactors: ["Age (young children, elderly)", "Weakened immune system", "Chronic medical conditions", "Pregnancy"],
    homeCareTips: [
      "Get plenty of rest",
      "Stay hydrated with water and clear fluids",
      "Use a humidifier to ease breathing",
      "Take over-the-counter fever reducers",
      "Gargle with salt water for sore throat",
      "Avoid contact with others to prevent spread"
    ],
    whenToConsultDoctor: [
      "High fever (above 102°F/38.9°C) that doesn't respond to medication",
      "Difficulty breathing or shortness of breath",
      "Persistent chest pain",
      "Severe headache with neck stiffness",
      "Signs of dehydration",
      "Symptoms worsen after initial improvement"
    ],
    treatmentOptions: [
      "Antiviral medications (if caught early)",
      "Rest and hydration",
      "Over-the-counter symptom relief",
      "Prescription medications for complications"
    ],
    preventionTips: [
      "Get annual flu vaccination",
      "Wash hands frequently",
      "Avoid close contact with sick people",
      "Cover mouth and nose when coughing or sneezing",
      "Stay home when sick"
    ],
    emergencySymptoms: [
      "Difficulty breathing or shortness of breath",
      "Chest pain or pressure",
      "Severe headache with neck stiffness",
      "Confusion or disorientation",
      "Severe dehydration"
    ],
    assessmentQuestions: [
      {
        id: "flu_fever",
        question: "What is your current body temperature?",
        type: "single_choice",
        options: [
          { value: "no_fever", label: "No fever (below 100.4°F/38°C)", score: 0 },
          { value: "mild_fever", label: "Mild fever (100.4-101.3°F/38-38.5°C)", score: 15 },
          { value: "moderate_fever", label: "Moderate fever (101.4-102.2°F/38.6-39°C)", score: 25 },
          { value: "high_fever", label: "High fever (above 102.2°F/39°C)", score: 40 }
        ],
        maxScore: 40
      },
      {
        id: "flu_symptoms",
        question: "Which of these symptoms are you experiencing?",
        type: "multiple_choice",
        options: [
          { value: "body_aches", label: "Severe body aches and muscle pain", score: 20 },
          { value: "fatigue", label: "Extreme fatigue and weakness", score: 15 },
          { value: "cough", label: "Dry cough", score: 10 },
          { value: "headache", label: "Severe headache", score: 15 },
          { value: "chills", label: "Chills and shivering", score: 10 },
          { value: "nausea", label: "Nausea or vomiting", score: 15 }
        ],
        maxScore: 60
      },
      {
        id: "flu_duration",
        question: "How long have you been experiencing these symptoms?",
        type: "single_choice",
        options: [
          { value: "less_than_24_hours", label: "Less than 24 hours", score: 10 },
          { value: "1_3_days", label: "1-3 days", score: 20 },
          { value: "4_7_days", label: "4-7 days", score: 30 },
          { value: "more_than_week", label: "More than a week", score: 40 }
        ],
        maxScore: 40
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["flu", "influenza", "viral infection", "fever", "body aches"],
    isActive: true
  },
  {
    name: "Migraine",
    scientificName: "Migraine Headache",
    category: "neurological",
    riskLevel: "moderate",
    symptoms: ["severe headache", "nausea", "vomiting", "sensitivity to light", "sensitivity to sound", "aura"],
    description: "A neurological condition characterized by recurrent, severe headaches often accompanied by other symptoms.",
    causes: ["Genetic factors", "Environmental triggers", "Hormonal changes", "Stress", "Certain foods"],
    riskFactors: ["Family history", "Female gender", "Age (20-50 years)", "Hormonal changes", "Stress"],
    homeCareTips: [
      "Rest in a dark, quiet room",
      "Apply cold or warm compress to head",
      "Stay hydrated",
      "Practice relaxation techniques",
      "Avoid trigger foods",
      "Maintain regular sleep schedule"
    ],
    whenToConsultDoctor: [
      "Sudden, severe headache unlike any before",
      "Headache with fever, stiff neck, or rash",
      "Headache after head injury",
      "Changes in vision or speech",
      "Numbness or weakness in limbs",
      "Headaches that worsen with treatment"
    ],
    treatmentOptions: [
      "Over-the-counter pain relievers",
      "Prescription migraine medications",
      "Preventive medications",
      "Lifestyle modifications",
      "Alternative therapies"
    ],
    preventionTips: [
      "Identify and avoid triggers",
      "Maintain regular sleep schedule",
      "Manage stress",
      "Stay hydrated",
      "Regular exercise",
      "Keep a headache diary"
    ],
    emergencySymptoms: [
      "Sudden, severe headache (thunderclap)",
      "Headache with fever and stiff neck",
      "Headache after head injury",
      "Changes in vision or speech",
      "Numbness or weakness"
    ],
    assessmentQuestions: [
      {
        id: "migraine_pain",
        question: "How would you describe your headache pain?",
        type: "single_choice",
        options: [
          { value: "mild", label: "Mild - can continue daily activities", score: 5 },
          { value: "moderate", label: "Moderate - interferes with daily activities", score: 15 },
          { value: "severe", label: "Severe - unable to perform daily activities", score: 25 },
          { value: "debilitating", label: "Debilitating - must lie down in dark room", score: 35 }
        ],
        maxScore: 35
      },
      {
        id: "migraine_symptoms",
        question: "Which additional symptoms are you experiencing?",
        type: "multiple_choice",
        options: [
          { value: "nausea", label: "Nausea", score: 10 },
          { value: "vomiting", label: "Vomiting", score: 15 },
          { value: "light_sensitivity", label: "Sensitivity to light", score: 10 },
          { value: "sound_sensitivity", label: "Sensitivity to sound", score: 10 },
          { value: "aura", label: "Visual disturbances (aura)", score: 20 },
          { value: "neck_pain", label: "Neck pain or stiffness", score: 10 }
        ],
        maxScore: 50
      },
      {
        id: "migraine_frequency",
        question: "How often do you experience these headaches?",
        type: "single_choice",
        options: [
          { value: "rarely", label: "Rarely (less than once a month)", score: 5 },
          { value: "monthly", label: "Monthly", score: 15 },
          { value: "weekly", label: "Weekly", score: 25 },
          { value: "daily", label: "Daily or almost daily", score: 35 }
        ],
        maxScore: 35
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["migraine", "headache", "neurological", "pain", "aura"],
    isActive: true
  },
  {
    name: "Asthma",
    scientificName: "Bronchial Asthma",
    category: "respiratory",
    riskLevel: "moderate",
    symptoms: ["wheezing", "shortness of breath", "chest tightness", "coughing", "difficulty breathing"],
    description: "A chronic respiratory condition that causes inflammation and narrowing of the airways.",
    causes: ["Allergens", "Respiratory infections", "Exercise", "Cold air", "Stress", "Medications"],
    riskFactors: ["Family history", "Allergies", "Exposure to tobacco smoke", "Obesity", "Occupational exposure"],
    homeCareTips: [
      "Use prescribed inhalers as directed",
      "Avoid known triggers",
      "Monitor peak flow regularly",
      "Keep rescue inhaler accessible",
      "Maintain clean indoor air",
      "Stay hydrated"
    ],
    whenToConsultDoctor: [
      "Symptoms worsen despite treatment",
      "Frequent use of rescue inhaler",
      "Nighttime symptoms affecting sleep",
      "Activity limitations due to breathing",
      "Emergency room visits for asthma",
      "Changes in medication effectiveness"
    ],
    treatmentOptions: [
      "Inhaled corticosteroids",
      "Bronchodilators",
      "Leukotriene modifiers",
      "Allergy medications",
      "Biologic therapies",
      "Lifestyle modifications"
    ],
    preventionTips: [
      "Identify and avoid triggers",
      "Take medications as prescribed",
      "Get annual flu vaccination",
      "Maintain healthy weight",
      "Avoid smoking and secondhand smoke",
      "Monitor air quality"
    ],
    emergencySymptoms: [
      "Severe shortness of breath",
      "Inability to speak in full sentences",
      "Lips or fingernails turning blue",
      "Rapid breathing",
      "Chest retractions",
      "No improvement with rescue inhaler"
    ],
    assessmentQuestions: [
      {
        id: "asthma_breathing",
        question: "How is your breathing right now?",
        type: "single_choice",
        options: [
          { value: "normal", label: "Normal breathing", score: 0 },
          { value: "mild_shortness", label: "Mild shortness of breath with activity", score: 15 },
          { value: "moderate_shortness", label: "Shortness of breath at rest", score: 25 },
          { value: "severe_shortness", label: "Severe difficulty breathing", score: 40 }
        ],
        maxScore: 40
      },
      {
        id: "asthma_symptoms",
        question: "Which symptoms are you currently experiencing?",
        type: "multiple_choice",
        options: [
          { value: "wheezing", label: "Wheezing or whistling sound when breathing", score: 20 },
          { value: "chest_tightness", label: "Chest tightness or pressure", score: 15 },
          { value: "coughing", label: "Persistent coughing", score: 10 },
          { value: "night_symptoms", label: "Nighttime symptoms affecting sleep", score: 20 },
          { value: "activity_limitation", label: "Difficulty with physical activities", score: 15 }
        ],
        maxScore: 50
      },
      {
        id: "asthma_medication",
        question: "How often are you using your rescue inhaler?",
        type: "single_choice",
        options: [
          { value: "not_using", label: "Not using rescue inhaler", score: 0 },
          { value: "occasionally", label: "Occasionally (less than 2 times per week)", score: 10 },
          { value: "frequently", label: "Frequently (2-3 times per week)", score: 20 },
          { value: "daily", label: "Daily or multiple times per day", score: 30 }
        ],
        maxScore: 30
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["asthma", "breathing", "respiratory", "wheezing", "shortness of breath"],
    isActive: true
  },
  {
    name: "Anxiety Disorder",
    scientificName: "Generalized Anxiety Disorder",
    category: "mental_health",
    riskLevel: "moderate",
    symptoms: ["excessive worry", "restlessness", "fatigue", "difficulty concentrating", "irritability", "muscle tension"],
    description: "A mental health condition characterized by persistent, excessive worry and anxiety about everyday situations.",
    causes: ["Genetic factors", "Brain chemistry", "Environmental stress", "Life events", "Medical conditions"],
    riskFactors: ["Family history", "Trauma", "Stress", "Medical conditions", "Substance abuse", "Personality traits"],
    homeCareTips: [
      "Practice deep breathing exercises",
      "Maintain regular sleep schedule",
      "Exercise regularly",
      "Limit caffeine and alcohol",
      "Practice mindfulness or meditation",
      "Stay connected with supportive people"
    ],
    whenToConsultDoctor: [
      "Anxiety interferes with daily activities",
      "Physical symptoms are severe",
      "Panic attacks occur frequently",
      "Substance use to cope with anxiety",
      "Thoughts of self-harm",
      "Anxiety persists despite self-care"
    ],
    treatmentOptions: [
      "Cognitive-behavioral therapy",
      "Medication (antidepressants, anti-anxiety)",
      "Lifestyle modifications",
      "Relaxation techniques",
      "Support groups",
      "Mindfulness-based therapies"
    ],
    preventionTips: [
      "Manage stress effectively",
      "Maintain healthy lifestyle",
      "Get adequate sleep",
      "Limit caffeine and alcohol",
      "Stay socially connected",
      "Practice relaxation techniques"
    ],
    emergencySymptoms: [
      "Thoughts of self-harm or suicide",
      "Severe panic attacks",
      "Inability to function in daily life",
      "Substance abuse related to anxiety",
      "Physical symptoms requiring medical attention"
    ],
    assessmentQuestions: [
      {
        id: "anxiety_worry",
        question: "How often do you feel excessive worry or anxiety?",
        type: "single_choice",
        options: [
          { value: "rarely", label: "Rarely or never", score: 0 },
          { value: "sometimes", label: "Sometimes", score: 10 },
          { value: "often", label: "Often", score: 20 },
          { value: "constantly", label: "Constantly or almost constantly", score: 30 }
        ],
        maxScore: 30
      },
      {
        id: "anxiety_symptoms",
        question: "Which physical or emotional symptoms are you experiencing?",
        type: "multiple_choice",
        options: [
          { value: "restlessness", label: "Restlessness or feeling on edge", score: 10 },
          { value: "fatigue", label: "Fatigue or easily tired", score: 10 },
          { value: "concentration", label: "Difficulty concentrating", score: 15 },
          { value: "irritability", label: "Irritability", score: 10 },
          { value: "muscle_tension", label: "Muscle tension or aches", score: 10 },
          { value: "sleep_problems", label: "Sleep problems", score: 15 }
        ],
        maxScore: 50
      },
      {
        id: "anxiety_impact",
        question: "How much does anxiety affect your daily activities?",
        type: "single_choice",
        options: [
          { value: "no_impact", label: "No impact on daily activities", score: 0 },
          { value: "mild_impact", label: "Mild impact - some difficulty but manageable", score: 15 },
          { value: "moderate_impact", label: "Moderate impact - significant difficulty", score: 25 },
          { value: "severe_impact", label: "Severe impact - unable to perform daily activities", score: 40 }
        ],
        maxScore: 40
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["anxiety", "worry", "mental health", "stress", "panic"],
    isActive: true
  },
  {
    name: "Hypertension",
    scientificName: "High Blood Pressure",
    category: "cardiovascular",
    riskLevel: "moderate",
    symptoms: ["headaches", "shortness of breath", "nosebleeds", "dizziness", "chest pain"],
    description: "A condition where the force of blood against artery walls is consistently too high.",
    causes: ["Genetics", "Age", "Obesity", "Lack of physical activity", "High salt intake", "Stress"],
    riskFactors: ["Family history", "Age over 65", "Obesity", "Sedentary lifestyle", "High sodium diet", "Excessive alcohol consumption"],
    homeCareTips: [
      "Monitor blood pressure regularly",
      "Follow a low-sodium diet",
      "Exercise regularly",
      "Maintain a healthy weight",
      "Limit alcohol consumption",
      "Manage stress through relaxation techniques"
    ],
    whenToConsultDoctor: [
      "Blood pressure consistently above 140/90 mmHg",
      "Severe headaches",
      "Chest pain",
      "Shortness of breath",
      "Vision problems",
      "Nosebleeds"
    ],
    treatmentOptions: [
      "Lifestyle modifications",
      "ACE inhibitors",
      "Beta-blockers",
      "Diuretics",
      "Calcium channel blockers",
      "Regular monitoring"
    ],
    preventionTips: [
      "Maintain healthy weight",
      "Exercise regularly",
      "Eat a balanced diet low in sodium",
      "Limit alcohol",
      "Don't smoke",
      "Manage stress"
    ],
    emergencySymptoms: [
      "Severe headache",
      "Chest pain",
      "Shortness of breath",
      "Vision changes",
      "Confusion",
      "Nausea and vomiting"
    ],
    assessmentQuestions: [
      {
        id: "blood_pressure",
        question: "What is your current blood pressure reading?",
        type: "single_choice",
        options: [
          { value: "normal", label: "Normal (below 120/80 mmHg)", score: 0 },
          { value: "elevated", label: "Elevated (120-129/80 mmHg)", score: 10 },
          { value: "stage1", label: "Stage 1 (130-139/80-89 mmHg)", score: 25 },
          { value: "stage2", label: "Stage 2 (140+/90+ mmHg)", score: 40 },
          { value: "crisis", label: "Hypertensive crisis (180+/120+ mmHg)", score: 60 }
        ],
        maxScore: 60
      },
      {
        id: "symptoms_presence",
        question: "Are you experiencing any of these symptoms?",
        type: "multiple_choice",
        options: [
          { value: "headaches", label: "Severe headaches", score: 15 },
          { value: "chest_pain", label: "Chest pain", score: 20 },
          { value: "shortness_breath", label: "Shortness of breath", score: 15 },
          { value: "vision_problems", label: "Vision problems", score: 15 },
          { value: "nosebleeds", label: "Frequent nosebleeds", score: 10 },
          { value: "dizziness", label: "Dizziness or lightheadedness", score: 10 }
        ],
        maxScore: 50
      },
      {
        id: "risk_factors",
        question: "Which of these risk factors apply to you?",
        type: "multiple_choice",
        options: [
          { value: "family_history", label: "Family history of hypertension", score: 10 },
          { value: "age_over_65", label: "Age over 65", score: 10 },
          { value: "obesity", label: "Obesity or overweight", score: 15 },
          { value: "sedentary", label: "Sedentary lifestyle", score: 10 },
          { value: "high_sodium", label: "High sodium diet", score: 10 },
          { value: "alcohol", label: "Excessive alcohol consumption", score: 10 },
          { value: "smoking", label: "Smoking", score: 15 }
        ],
        maxScore: 50
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["high blood pressure", "hypertension", "cardiovascular", "heart disease"],
    isActive: true
  },
  {
    name: "Diabetes Type 2",
    scientificName: "Type 2 Diabetes Mellitus",
    category: "endocrine",
    riskLevel: "moderate",
    symptoms: ["increased thirst", "frequent urination", "increased hunger", "fatigue", "blurred vision", "slow-healing sores"],
    description: "A chronic condition that affects how your body processes blood sugar (glucose).",
    causes: ["Insulin resistance", "Genetics", "Lifestyle factors", "Obesity", "Physical inactivity"],
    riskFactors: ["Family history", "Obesity", "Physical inactivity", "Age over 45", "High blood pressure", "High cholesterol"],
    homeCareTips: [
      "Monitor blood glucose levels regularly",
      "Follow a balanced diet",
      "Exercise regularly",
      "Take medications as prescribed",
      "Maintain a healthy weight",
      "Check feet daily for sores or infections"
    ],
    whenToConsultDoctor: [
      "Blood glucose consistently above target range",
      "Symptoms of high or low blood sugar",
      "Slow-healing wounds",
      "Vision changes",
      "Numbness or tingling in hands or feet",
      "Unexplained weight loss"
    ],
    treatmentOptions: [
      "Lifestyle modifications",
      "Metformin",
      "Other oral medications",
      "Insulin therapy",
      "Blood glucose monitoring",
      "Regular medical checkups"
    ],
    preventionTips: [
      "Maintain healthy weight",
      "Exercise regularly",
      "Eat a balanced diet",
      "Limit sugar and refined carbs",
      "Don't smoke",
      "Regular health checkups"
    ],
    emergencySymptoms: [
      "Extreme thirst",
      "Frequent urination",
      "Nausea and vomiting",
      "Abdominal pain",
      "Rapid breathing",
      "Confusion or drowsiness"
    ],
    assessmentQuestions: [
      {
        id: "blood_glucose",
        question: "What is your current blood glucose level?",
        type: "single_choice",
        options: [
          { value: "normal", label: "Normal (70-100 mg/dL fasting)", score: 0 },
          { value: "prediabetes", label: "Prediabetes (100-125 mg/dL fasting)", score: 15 },
          { value: "diabetes", label: "Diabetes (126+ mg/dL fasting)", score: 30 },
          { value: "very_high", label: "Very high (200+ mg/dL)", score: 50 }
        ],
        maxScore: 50
      },
      {
        id: "symptoms_check",
        question: "Are you experiencing any of these symptoms?",
        type: "multiple_choice",
        options: [
          { value: "thirst", label: "Increased thirst", score: 10 },
          { value: "urination", label: "Frequent urination", score: 10 },
          { value: "hunger", label: "Increased hunger", score: 10 },
          { value: "fatigue", label: "Fatigue or weakness", score: 10 },
          { value: "blurred_vision", label: "Blurred vision", score: 15 },
          { value: "slow_healing", label: "Slow-healing sores", score: 15 }
        ],
        maxScore: 50
      },
      {
        id: "risk_assessment",
        question: "Which risk factors apply to you?",
        type: "multiple_choice",
        options: [
          { value: "family_history", label: "Family history of diabetes", score: 15 },
          { value: "obesity", label: "Obesity or overweight", score: 15 },
          { value: "inactive", label: "Physical inactivity", score: 10 },
          { value: "age", label: "Age over 45", score: 10 },
          { value: "hypertension", label: "High blood pressure", score: 10 },
          { value: "cholesterol", label: "High cholesterol", score: 10 }
        ],
        maxScore: 50
      }
    ],
    riskThresholds: {
      low: 0,
      medium: 30,
      high: 60,
      critical: 80
    },
    searchKeywords: ["diabetes", "blood sugar", "glucose", "insulin", "endocrine"],
    isActive: true
  }
];

const seedDiseases = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connection established.');

    // Clear existing diseases
    await Disease.destroy({ where: {} });
    console.log('🗑️ Cleared existing diseases.');

    // Insert sample diseases
    for (const diseaseData of sampleDiseases) {
      await Disease.create(diseaseData);
      console.log(`✅ Created disease: ${diseaseData.name}`);
    }

    console.log('🎉 Successfully seeded diseases with assessment questions!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding diseases:', error);
    process.exit(1);
  }
};

seedDiseases();
