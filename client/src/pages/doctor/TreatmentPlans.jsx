import { useState, useEffect } from 'react'
import { Plus, Search, Filter, Calendar, User, Pill, Activity, CheckCircle, Clock, AlertCircle } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const TreatmentPlans = () => {
  const { api } = useAuth()
  const [treatmentPlans, setTreatmentPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')

  // Demo treatment plans data
  const demoTreatmentPlans = [
    {
      id: 1,
      patientName: 'John Smith',
      patientId: 'P001',
      diagnosis: 'Hypertension',
      treatmentType: 'Medication',
      status: 'active',
      startDate: '2024-01-01',
      endDate: '2024-04-01',
      medications: [
        { name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily', status: 'active' },
        { name: 'Amlodipine', dosage: '5mg', frequency: 'Once daily', status: 'active' }
      ],
      instructions: 'Take medications with food. Monitor blood pressure daily.',
      progress: 75,
      nextReview: '2024-01-25'
    },
    {
      id: 2,
      patientName: 'Sarah Johnson',
      patientId: 'P002',
      diagnosis: 'Asthma',
      treatmentType: 'Inhaler Therapy',
      status: 'active',
      startDate: '2023-12-15',
      endDate: '2024-06-15',
      medications: [
        { name: 'Albuterol', dosage: '2 puffs', frequency: 'As needed', status: 'active' },
        { name: 'Fluticasone', dosage: '1 puff', frequency: 'Twice daily', status: 'active' }
      ],
      instructions: 'Use rescue inhaler before exercise. Avoid triggers.',
      progress: 60,
      nextReview: '2024-02-01'
    },
    {
      id: 3,
      patientName: 'Michael Brown',
      patientId: 'P003',
      diagnosis: 'Diabetes Type 2',
      treatmentType: 'Lifestyle + Medication',
      status: 'completed',
      startDate: '2023-09-01',
      endDate: '2024-01-01',
      medications: [
        { name: 'Metformin', dosage: '500mg', frequency: 'Twice daily', status: 'completed' },
        { name: 'Glipizide', dosage: '5mg', frequency: 'Once daily', status: 'completed' }
      ],
      instructions: 'Monitor blood sugar, exercise regularly, low-carb diet.',
      progress: 100,
      nextReview: '2024-01-15'
    },
    {
      id: 4,
      patientName: 'Emily Davis',
      patientId: 'P004',
      diagnosis: 'Migraine',
      treatmentType: 'Preventive Medication',
      status: 'pending',
      startDate: '2024-01-20',
      endDate: '2024-04-20',
      medications: [
        { name: 'Propranolol', dosage: '40mg', frequency: 'Twice daily', status: 'pending' }
      ],
      instructions: 'Take medication at same time daily. Keep headache diary.',
      progress: 0,
      nextReview: '2024-02-05'
    }
  ]

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setTreatmentPlans(demoTreatmentPlans)
      setLoading(false)
    }, 1000)
  }, [])

  const filteredPlans = treatmentPlans.filter(plan => {
    const matchesSearch = plan.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         plan.diagnosis.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterStatus === 'all' || plan.status === filterStatus
    return matchesSearch && matchesFilter
  })

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'completed': return 'bg-blue-100 text-blue-800'
      case 'pending': return 'bg-yellow-100 text-yellow-800'
      case 'discontinued': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getProgressColor = (progress) => {
    if (progress >= 80) return 'bg-green-500'
    if (progress >= 60) return 'bg-blue-500'
    if (progress >= 40) return 'bg-yellow-500'
    return 'bg-red-500'
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-32 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Treatment Plans</h1>
        <p className="text-gray-600">Manage patient treatment plans and medication schedules</p>
      </div>

      {/* Search and Filter */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
          <input
            type="text"
            placeholder="Search by patient name or diagnosis..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">All Plans</option>
          <option value="active">Active</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
          <option value="discontinued">Discontinued</option>
        </select>
        <button className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Plus className="h-4 w-4 mr-2" />
          New Plan
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-blue-600">{treatmentPlans.length}</div>
          <div className="text-sm text-gray-600">Total Plans</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-green-600">
            {treatmentPlans.filter(p => p.status === 'active').length}
          </div>
          <div className="text-sm text-gray-600">Active Plans</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-blue-600">
            {treatmentPlans.filter(p => p.status === 'completed').length}
          </div>
          <div className="text-sm text-gray-600">Completed</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-yellow-600">
            {treatmentPlans.filter(p => p.status === 'pending').length}
          </div>
          <div className="text-sm text-gray-600">Pending Review</div>
        </div>
      </div>

      {/* Treatment Plans List */}
      <div className="space-y-4">
        {filteredPlans.map((plan) => (
          <div key={plan.id} className="bg-white rounded-lg shadow border p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">{plan.patientName}</h3>
                  <span className="text-sm text-gray-500">({plan.patientId})</span>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(plan.status)}`}>
                    {plan.status}
                  </span>
                </div>
                <p className="text-gray-600 mb-1">
                  <strong>Diagnosis:</strong> {plan.diagnosis}
                </p>
                <p className="text-gray-600 mb-1">
                  <strong>Treatment Type:</strong> {plan.treatmentType}
                </p>
                <p className="text-gray-600">
                  <strong>Duration:</strong> {new Date(plan.startDate).toLocaleDateString()} - {new Date(plan.endDate).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500 mb-1">Progress</div>
                <div className="flex items-center space-x-2">
                  <div className="w-16 bg-gray-200 rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${getProgressColor(plan.progress)}`}
                      style={{ width: `${plan.progress}%` }}
                    ></div>
                  </div>
                  <span className="text-sm font-medium">{plan.progress}%</span>
                </div>
              </div>
            </div>

            {/* Medications */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <Pill className="h-4 w-4 mr-1" />
                Medications
              </h4>
              <div className="space-y-2">
                {plan.medications.map((med, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 p-3 rounded">
                    <div>
                      <div className="font-medium text-gray-900">{med.name}</div>
                      <div className="text-sm text-gray-600">
                        {med.dosage} • {med.frequency}
                      </div>
                    </div>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      med.status === 'active' ? 'bg-green-100 text-green-800' : 
                      med.status === 'completed' ? 'bg-blue-100 text-blue-800' : 
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {med.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Instructions */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <Activity className="h-4 w-4 mr-1" />
                Instructions
              </h4>
              <p className="text-gray-700 bg-gray-50 p-3 rounded">{plan.instructions}</p>
            </div>

            {/* Next Review */}
            <div className="flex items-center justify-between">
              <div className="flex items-center text-sm text-gray-600">
                <Calendar className="h-4 w-4 mr-1" />
                Next Review: {new Date(plan.nextReview).toLocaleDateString()}
              </div>
              <div className="flex space-x-2">
                <button className="text-blue-600 hover:text-blue-900 p-1">
                  <User className="h-4 w-4" />
                </button>
                <button className="text-green-600 hover:text-green-900 p-1">
                  <CheckCircle className="h-4 w-4" />
                </button>
                <button className="text-purple-600 hover:text-purple-900 p-1">
                  <Clock className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredPlans.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <Pill className="h-12 w-12 mx-auto mb-4 text-gray-300" />
          <p>No treatment plans found</p>
        </div>
      )}
    </div>
  )
}

export default TreatmentPlans
