import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { 
  Search, 
  Stethoscope, 
  AlertTriangle, 
  CheckCircle, 
  Clock, 
  Heart, 
  Brain, 
  Activity,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Calendar
} from 'lucide-react';
import toast from 'react-hot-toast';

const DiseaseGuide = () => {
  const { user } = useAuth();
  const [diseases, setDiseases] = useState([]);
  const [selectedDisease, setSelectedDisease] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [currentStep, setCurrentStep] = useState('select'); // select, quick-check, assess, results
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [quickCheckData, setQuickCheckData] = useState({
    symptoms: [],
    age: '',
    gender: '',
    duration: '',
    severity: ''
  });
  const [generalAssessment, setGeneralAssessment] = useState(null);

  const categories = [
    { value: 'cardiovascular', label: 'Cardiovascular', icon: Heart, color: 'text-red-500' },
    { value: 'respiratory', label: 'Respiratory', icon: Activity, color: 'text-blue-500' },
    { value: 'neurological', label: 'Neurological', icon: Brain, color: 'text-purple-500' },
    { value: 'endocrine', label: 'Endocrine', icon: Stethoscope, color: 'text-green-500' },
    { value: 'infectious', label: 'Infectious', icon: AlertTriangle, color: 'text-orange-500' },
    { value: 'other', label: 'Other', icon: BookOpen, color: 'text-gray-500' }
  ];

  useEffect(() => {
    fetchAvailableDiseases();
  }, []);

  const fetchAvailableDiseases = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/diseases/assessment/available', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch diseases');
      
      const data = await response.json();
      setDiseases(data.diseases);
    } catch (error) {
      console.error('Error fetching diseases:', error);
      toast.error('Failed to load diseases');
    } finally {
      setLoading(false);
    }
  };

  const handleDiseaseSelect = async (disease) => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/diseases/${disease.id}/assessment`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) throw new Error('Failed to fetch assessment questions');
      
      const data = await response.json();
      console.log('Assessment data received:', data);
      console.log('Questions:', data.questions);
      setSelectedDisease(data.disease);
      setQuestions(data.questions);
      setCurrentStep('assess');
      setCurrentQuestionIndex(0);
      setAnswers({});
    } catch (error) {
      console.error('Error fetching assessment:', error);
      toast.error('Failed to load assessment questions');
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerSelect = (questionId, value, score) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: { value, score }
    }));
  };

  const handleMultipleChoiceAnswer = (questionId, value, score, isChecked) => {
    setAnswers(prev => {
      const currentAnswer = prev[questionId] || { value: [], score: 0 };
      let newValue, newScore;
      
      if (isChecked) {
        // Add to selection
        newValue = [...(currentAnswer.value || []), value];
        newScore = (currentAnswer.score || 0) + score;
      } else {
        // Remove from selection
        newValue = (currentAnswer.value || []).filter(v => v !== value);
        newScore = Math.max(0, (currentAnswer.score || 0) - score);
      }
      
      return {
        ...prev,
        [questionId]: { value: newValue, score: newScore }
      };
    });
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    } else {
      submitAssessment();
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const submitAssessment = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const answersArray = Object.entries(answers).map(([questionId, answer]) => ({
        questionId,
        value: answer.value,
        score: answer.score
      }));

      console.log('Submitting assessment:', {
        diseaseId: selectedDisease.id,
        answers: answersArray
      });

      const response = await fetch(`/api/diseases/${selectedDisease.id}/assess`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ answers: answersArray })
      });

      if (!response.ok) throw new Error('Failed to submit assessment');
      
      const data = await response.json();
      setAssessment(data);
      setCurrentStep('results');
    } catch (error) {
      console.error('Error submitting assessment:', error);
      toast.error('Failed to submit assessment');
    } finally {
      setLoading(false);
    }
  };

  const resetAssessment = () => {
    setCurrentStep('select');
    setSelectedDisease(null);
    setAssessment(null);
    setGeneralAssessment(null);
    setQuestions([]);
    setAnswers({});
    setCurrentQuestionIndex(0);
    setQuickCheckData({
      symptoms: [],
      age: '',
      gender: '',
      duration: '',
      severity: ''
    });
  };

  const handleQuickCheck = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch('/api/diseases/assessment/general', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(quickCheckData)
      });

      if (!response.ok) throw new Error('Failed to process quick check');
      
      const data = await response.json();
      setGeneralAssessment(data);
      setCurrentStep('results');
    } catch (error) {
      console.error('Error processing quick check:', error);
      toast.error('Failed to process quick check');
    } finally {
      setLoading(false);
    }
  };

  const commonSymptoms = [
    'fever', 'headache', 'cough', 'sore throat', 'runny nose', 'fatigue',
    'body aches', 'nausea', 'vomiting', 'diarrhea', 'chest pain', 'shortness of breath',
    'dizziness', 'abdominal pain', 'back pain', 'joint pain', 'rash', 'swelling'
  ];

  const getRiskColor = (riskLevel) => {
    switch (riskLevel) {
      case 'low': return 'text-green-600 bg-green-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'high': return 'text-orange-600 bg-orange-100';
      case 'critical': return 'text-red-600 bg-red-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getActionIcon = (actionRequired) => {
    switch (actionRequired) {
      case 'emergency': return <AlertTriangle className="w-6 h-6 text-red-500" />;
      case 'doctor_appointment': return <Calendar className="w-6 h-6 text-orange-500" />;
      case 'optional_appointment': return <Clock className="w-6 h-6 text-yellow-500" />;
      case 'self_care': return <CheckCircle className="w-6 h-6 text-green-500" />;
      default: return <BookOpen className="w-6 h-6 text-gray-500" />;
    }
  };

  const filteredDiseases = diseases.filter(disease => {
    const matchesSearch = disease.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         disease.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || disease.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Disease Assessment Guide
          </h1>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Get personalized health assessments and recommendations based on your symptoms and risk factors
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center space-x-4">
            <div className={`flex items-center ${currentStep === 'select' ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'select' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>
                1
              </div>
              <span className="ml-2 font-medium">Select Disease</span>
            </div>
            <div className="w-8 h-0.5 bg-gray-300"></div>
            <div className={`flex items-center ${currentStep === 'quick-check' ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'quick-check' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>
                2
              </div>
              <span className="ml-2 font-medium">Quick Check</span>
            </div>
            <div className="w-8 h-0.5 bg-gray-300"></div>
            <div className={`flex items-center ${currentStep === 'assess' ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'assess' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>
                3
              </div>
              <span className="ml-2 font-medium">Assessment</span>
            </div>
            <div className="w-8 h-0.5 bg-gray-300"></div>
            <div className={`flex items-center ${currentStep === 'results' ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${currentStep === 'results' ? 'bg-blue-600 text-white' : 'bg-gray-200'}`}>
                4
              </div>
              <span className="ml-2 font-medium">Results</span>
            </div>
          </div>
        </div>

        {/* Disease Selection Step */}
        {currentStep === 'select' && (
          <div className="space-y-6">
            {/* Quick Check Option */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg shadow-md p-6 border border-blue-200">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Quick Symptom Checker</h2>
                <p className="text-gray-600 mb-4">
                  Not sure which disease to assess? Tell us your symptoms and we'll suggest the most likely conditions.
                </p>
                <button
                  onClick={() => setCurrentStep('quick-check')}
                  className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
                >
                  Start Quick Check
                </button>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                      type="text"
                      placeholder="Search diseases..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">All Categories</option>
                  {categories.map(category => (
                    <option key={category.value} value={category.value}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDiseases.map(disease => {
                  const categoryInfo = categories.find(cat => cat.value === disease.category);
                  const IconComponent = categoryInfo?.icon || BookOpen;
                  
                  return (
                    <div
                      key={disease.id}
                      onClick={() => handleDiseaseSelect(disease)}
                      className="p-4 border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-md cursor-pointer transition-all duration-200"
                    >
                      <div className="flex items-start space-x-3">
                        <IconComponent className={`w-6 h-6 ${categoryInfo?.color || 'text-gray-500'} mt-1`} />
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 mb-1">{disease.name}</h3>
                          <p className="text-sm text-gray-600 mb-2 line-clamp-2">{disease.description}</p>
                          <div className="flex items-center justify-between">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              disease.riskLevel === 'mild' ? 'bg-green-100 text-green-800' :
                              disease.riskLevel === 'moderate' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {disease.riskLevel.charAt(0).toUpperCase() + disease.riskLevel.slice(1)} Risk
                            </span>
                            <ArrowRight className="w-4 h-4 text-gray-400" />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredDiseases.length === 0 && (
                <div className="text-center py-8">
                  <BookOpen className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No diseases found matching your criteria</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Quick Check Step */}
        {currentStep === 'quick-check' && (
          <div className="space-y-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Quick Symptom Assessment</h2>
              
              {/* Symptoms Selection */}
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">Select your symptoms:</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                  {commonSymptoms.map(symptom => (
                    <button
                      key={symptom}
                      onClick={() => {
                        setQuickCheckData(prev => ({
                          ...prev,
                          symptoms: prev.symptoms.includes(symptom)
                            ? prev.symptoms.filter(s => s !== symptom)
                            : [...prev.symptoms, symptom]
                        }));
                      }}
                      className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        quickCheckData.symptoms.includes(symptom)
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {symptom}
                    </button>
                  ))}
                </div>
              </div>

              {/* Additional Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Age (optional)</label>
                  <input
                    type="number"
                    value={quickCheckData.age}
                    onChange={(e) => setQuickCheckData(prev => ({ ...prev, age: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Enter your age"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Gender (optional)</label>
                  <select
                    value={quickCheckData.gender}
                    onChange={(e) => setQuickCheckData(prev => ({ ...prev, gender: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Duration (optional)</label>
                  <select
                    value={quickCheckData.duration}
                    onChange={(e) => setQuickCheckData(prev => ({ ...prev, duration: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select duration</option>
                    <option value="hours">Hours</option>
                    <option value="days">Days</option>
                    <option value="weeks">Weeks</option>
                    <option value="months">Months</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Severity (optional)</label>
                  <select
                    value={quickCheckData.severity}
                    onChange={(e) => setQuickCheckData(prev => ({ ...prev, severity: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="">Select severity</option>
                    <option value="mild">Mild</option>
                    <option value="moderate">Moderate</option>
                    <option value="severe">Severe</option>
                  </select>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-between">
                <button
                  onClick={() => setCurrentStep('select')}
                  className="px-6 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Back to Disease Selection
                </button>
                <button
                  onClick={handleQuickCheck}
                  disabled={quickCheckData.symptoms.length === 0}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Get Assessment
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Assessment Step */}
        {currentStep === 'assess' && selectedDisease && questions && questions.length > 0 && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                {selectedDisease.name} Assessment
              </h2>
              <p className="text-gray-600">
                Question {currentQuestionIndex + 1} of {questions.length}
              </p>
              <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                <div 
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
                ></div>
              </div>
            </div>

            {/* Debug info */}
            {process.env.NODE_ENV === 'development' && (
              <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded">
                <h4 className="font-semibold text-yellow-800">Debug Info:</h4>
                <p>Questions loaded: {questions ? questions.length : 'No questions'}</p>
                <p>Current question index: {currentQuestionIndex}</p>
                <p>Current question exists: {questions && questions[currentQuestionIndex] ? 'Yes' : 'No'}</p>
                <p>Current question options: {questions && questions[currentQuestionIndex] && questions[currentQuestionIndex].options ? questions[currentQuestionIndex].options.length : 'No options'}</p>
              </div>
            )}

            {questions && questions.length > 0 && questions[currentQuestionIndex] && questions[currentQuestionIndex].options && questions[currentQuestionIndex].options.length > 0 ? (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {questions[currentQuestionIndex].question}
                  </h3>
                  
                  <div className="space-y-3">
                    {questions[currentQuestionIndex].options?.map((option, index) => (
                      <label
                        key={index}
                        className={`flex items-center p-4 border rounded-lg cursor-pointer transition-all duration-200 ${
                          answers[questions[currentQuestionIndex].id]?.value === option.value
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <input
                          type={questions[currentQuestionIndex].type === 'multiple_choice' ? 'checkbox' : 'radio'}
                          name={`question_${questions[currentQuestionIndex].id}`}
                          value={option.value}
                          checked={questions[currentQuestionIndex].type === 'multiple_choice' 
                            ? (answers[questions[currentQuestionIndex].id]?.value || []).includes(option.value)
                            : (answers[questions[currentQuestionIndex].id]?.value || '') === option.value
                          }
                          onChange={(e) => {
                            if (questions[currentQuestionIndex].type === 'multiple_choice') {
                              handleMultipleChoiceAnswer(
                                questions[currentQuestionIndex].id, 
                                option.value, 
                                option.score,
                                e.target.checked
                              );
                            } else {
                              handleAnswerSelect(
                                questions[currentQuestionIndex].id, 
                                option.value, 
                                option.score
                              );
                            }
                          }}
                          className="mr-3"
                        />
                        <span className="text-gray-900">{option.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-between">
                  <button
                    onClick={handlePreviousQuestion}
                    disabled={currentQuestionIndex === 0}
                    className="flex items-center px-4 py-2 text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Previous
                  </button>
                  
                  <button
                    onClick={handleNextQuestion}
                    disabled={!answers[questions[currentQuestionIndex].id] || !answers[questions[currentQuestionIndex].id].value}
                    className="flex items-center px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {currentQuestionIndex === questions.length - 1 ? 'Submit Assessment' : 'Next'}
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="text-red-600 mb-4">
                  <AlertTriangle className="w-12 h-12 mx-auto mb-2" />
                  <h3 className="text-lg font-semibold">Assessment Questions Not Available</h3>
                </div>
                <p className="text-gray-600 mb-4">
                  The assessment questions for this disease are not properly configured.
                </p>
                <button
                  onClick={() => setCurrentStep('select')}
                  className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Back to Disease Selection
                </button>
              </div>
            )}
          </div>
        )}

        {/* Results Step */}
        {currentStep === 'results' && (assessment || generalAssessment) && (
          <div className="space-y-6">
            {/* Specific Disease Assessment Results */}
            {assessment && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <div className="text-center mb-6">
                  <div className="flex justify-center mb-4">
                    {getActionIcon(assessment.assessment.actionRequired)}
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    Assessment Complete
                  </h2>
                  <div className={`inline-flex items-center px-4 py-2 rounded-full text-lg font-semibold ${getRiskColor(assessment.assessment.riskLevel)}`}>
                    {assessment.assessment.riskLevel.charAt(0).toUpperCase() + assessment.assessment.riskLevel.slice(1)} Risk
                  </div>
                  <p className="text-lg text-gray-600 mt-2">
                    Risk Score: {assessment.assessment.riskPercentage}%
                  </p>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 mb-6">
                  <h3 className="font-semibold text-gray-900 mb-2">Recommendation:</h3>
                  <p className="text-gray-700">{assessment.assessment.recommendation}</p>
                </div>

                <div className="border-l-4 border-blue-500 pl-4 mb-6">
                  <h3 className="font-semibold text-gray-900 mb-2">Next Steps:</h3>
                  <div className="space-y-2">
                    {assessment.nextSteps.needsEmergency && (
                      <div className="flex items-center text-red-600">
                        <AlertTriangle className="w-5 h-5 mr-2" />
                        <span>Seek immediate emergency care</span>
                      </div>
                    )}
                    {assessment.nextSteps.needsDoctor && !assessment.nextSteps.needsEmergency && (
                      <div className="flex items-center text-orange-600">
                        <Calendar className="w-5 h-5 mr-2" />
                        <span>Schedule a doctor appointment</span>
                      </div>
                    )}
                    {assessment.nextSteps.canSelfCare && (
                      <div className="flex items-center text-green-600">
                        <CheckCircle className="w-5 h-5 mr-2" />
                        <span>You can try self-care measures</span>
                      </div>
                    )}
                  </div>
                </div>

                {assessment.assessment.careRecommendations && assessment.assessment.careRecommendations.length > 0 && (
                  <div className="mb-6">
                    <h3 className="font-semibold text-gray-900 mb-3">Care Recommendations:</h3>
                    <ul className="space-y-2">
                      {assessment.assessment.careRecommendations.map((tip, index) => (
                        <li key={index} className="flex items-start">
                          <CheckCircle className="w-5 h-5 text-green-500 mr-2 mt-0.5 flex-shrink-0" />
                          <span className="text-gray-700">{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {assessment.assessment.whenToConsultDoctor && assessment.assessment.whenToConsultDoctor.length > 0 && (
                  <div className="mb-6">
                    <h3 className="font-semibold text-gray-900 mb-3">When to Consult a Doctor:</h3>
                    <ul className="space-y-2">
                      {assessment.assessment.whenToConsultDoctor.map((warning, index) => (
                        <li key={index} className="flex items-start">
                          <AlertTriangle className="w-5 h-5 text-orange-500 mr-2 mt-0.5 flex-shrink-0" />
                          <span className="text-gray-700">{warning}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={resetAssessment}
                    className="flex-1 px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    Take Another Assessment
                  </button>
                  
                  {assessment.nextSteps.needsDoctor && (
                    <button
                      onClick={() => {
                        window.location.href = '/appointments';
                      }}
                      className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
                    >
                      <Calendar className="w-5 h-5 mr-2" />
                      Book Appointment
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* General Assessment Results */}
            {generalAssessment && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <div className="text-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    Symptom Assessment Complete
                  </h2>
                  <p className="text-gray-600">
                    Based on your symptoms, here are the most likely conditions:
                  </p>
                </div>

                {/* General Advice */}
                {generalAssessment.generalAdvice.immediate && (
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                    <div className="flex items-center">
                      <AlertTriangle className="w-6 h-6 text-red-500 mr-3" />
                      <p className="text-red-800 font-semibold">{generalAssessment.generalAdvice.immediate}</p>
                    </div>
                  </div>
                )}

                {generalAssessment.generalAdvice.doctor && (
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-6">
                    <div className="flex items-center">
                      <Calendar className="w-6 h-6 text-orange-500 mr-3" />
                      <p className="text-orange-800 font-semibold">{generalAssessment.generalAdvice.doctor}</p>
                    </div>
                  </div>
                )}

                {generalAssessment.generalAdvice.selfCare && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
                    <div className="flex items-center">
                      <CheckCircle className="w-6 h-6 text-green-500 mr-3" />
                      <p className="text-green-800 font-semibold">{generalAssessment.generalAdvice.selfCare}</p>
                    </div>
                  </div>
                )}

                {/* Disease Recommendations */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Possible Conditions:</h3>
                  {generalAssessment.recommendations.map((disease, index) => (
                    <div key={disease.id} className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors">
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-semibold text-gray-900">{disease.name}</h4>
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${getRiskColor(disease.overallRisk)}`}>
                          {disease.overallRisk.charAt(0).toUpperCase() + disease.overallRisk.slice(1)} Risk
                        </span>
                      </div>
                      <p className="text-gray-600 text-sm mb-2">{disease.description}</p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">
                          Match: {disease.relevanceScore}% | Matched symptoms: {disease.matchedSymptoms.join(', ')}
                        </span>
                        <button
                          onClick={() => handleDiseaseSelect(disease)}
                          className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                        >
                          Take Detailed Assessment →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-center mt-6">
                  <button
                    onClick={resetAssessment}
                    className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    Start New Assessment
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
  </div>
  );
};

export default DiseaseGuide;
