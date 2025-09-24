import { useState, useEffect } from 'react'
import { Search, Eye, FileText, Activity, Calendar, Plus, Download } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { toast } from 'react-hot-toast'

const PatientRecords = () => {
  const { api } = useAuth()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterStatus, setFilterStatus] = useState('all')

  useEffect(() => {
    const fetchRecords = async () => {
      setLoading(true)
      try {
        // Get all patients assigned to this doctor
        const { data: patientsRes } = await api.get('/users/patients/list')
        const patients = patientsRes.patients || []

        // For each patient, fetch their medical records (doctor is authorized by backend)
        const all = []
        for (const p of patients) {
          try {
            const { data: rec } = await api.get('/medical-records', { params: { patientId: p.id } })
            const items = (rec.records || []).map(r => ({
              id: r.id,
              patientName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || p.email,
              patientId: p.id,
              status: p.isActive ? 'active' : 'inactive',
              lastVisit: r.uploadedAt,
              nextAppointment: null,
              conditions: r.disease ? [r.disease.name] : [],
              allergies: [],
              medications: [],
              vitals: { bloodPressure: '-', heartRate: '-', temperature: '-', weight: '-', height: '-' },
              recentTests: [{ type: r.recordType?.replace('_',' '), date: r.uploadedAt, status: 'completed' }],
              file: r
            }))
            all.push(...items)
          } catch (e) {}
        }
        setRecords(all.sort((a,b) => new Date(b.lastVisit) - new Date(a.lastVisit)))
      } catch (e) {
        console.error('Doctor patient records error', e)
        toast.error('Failed to load patient records')
      } finally {
        setLoading(false)
      }
    }
    fetchRecords()
  }, [api])

  const filteredRecords = records.filter(record => {
    const matchesSearch = record.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         record.patientId.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterStatus === 'all' || record.status === filterStatus
    return matchesSearch && matchesFilter
  })

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800'
      case 'inactive': return 'bg-gray-100 text-gray-800'
      default: return 'bg-blue-100 text-blue-800'
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
          <div className="space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-40 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Patient Records</h1>
        <p className="text-gray-600">View detailed patient medical records and history</p>
      </div>

      {/* Search and Filter */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
          <input
            type="text"
            placeholder="Search by patient name or ID..."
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
          <option value="all">All Patients</option>
          <option value="active">Active Patients</option>
          <option value="inactive">Inactive Patients</option>
        </select>
        <div />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-blue-600">{records.length}</div>
          <div className="text-sm text-gray-600">Total Records</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-green-600">
            {records.filter(r => r.status === 'active').length}
          </div>
          <div className="text-sm text-gray-600">Active Patients</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-orange-600">
            {records.filter(r => r.nextAppointment).length}
          </div>
          <div className="text-sm text-gray-600">Upcoming Appointments</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-purple-600">
            {records.filter(r => new Date(r.lastVisit) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length}
          </div>
          <div className="text-sm text-gray-600">Recent Visits</div>
        </div>
      </div>

      {/* Patient Records List */}
      <div className="space-y-4">
        {filteredRecords.map((record) => (
          <div key={record.id} className="bg-white rounded-lg shadow border p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="flex items-center space-x-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">{record.patientName}</h3>
                  <span className="text-sm text-gray-500">({record.patientId})</span>
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(record.status)}`}>
                    {record.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
                  <div><strong>Age:</strong> {record.age} years</div>
                  <div><strong>Gender:</strong> {record.gender}</div>
                  <div><strong>Blood Group:</strong> {record.bloodGroup}</div>
                  <div><strong>Last Visit:</strong> {new Date(record.lastVisit).toLocaleDateString()}</div>
                </div>
              </div>
              <div className="flex space-x-2">
                <button onClick={async () => {
                  try {
                    const { data } = await api.get(`/medical-records/${record.file.id}/download`)
                    if (data.downloadUrl) window.open(data.downloadUrl, '_blank')
                  } catch (e) {}
                }} className="text-purple-600 hover:text-purple-900 p-1">
                  <Download className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Medical Information */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
              {/* Conditions and Allergies */}
              <div>
                <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                  <FileText className="h-4 w-4 mr-1" />
                  Medical Conditions
                </h4>
                <div className="space-y-2">
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Conditions:</div>
                    <div className="flex flex-wrap gap-1">
                      {record.conditions.map((condition, index) => (
                        <span key={index} className="inline-flex px-2 py-1 text-xs bg-red-100 text-red-800 rounded-full">
                          {condition}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm font-medium text-gray-700 mb-1">Allergies:</div>
                    <div className="flex flex-wrap gap-1">
                      {record.allergies.map((allergy, index) => (
                        <span key={index} className="inline-flex px-2 py-1 text-xs bg-yellow-100 text-yellow-800 rounded-full">
                          {allergy}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Current Medications */}
              <div>
                <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                  <Activity className="h-4 w-4 mr-1" />
                  Current Medications
                </h4>
                <div className="space-y-2">
                  {record.medications.map((med, index) => (
                    <div key={index} className="bg-gray-50 p-2 rounded">
                      <div className="font-medium text-gray-900">{med.name}</div>
                      <div className="text-sm text-gray-600">
                        {med.dosage} • {med.frequency}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Vitals */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <Activity className="h-4 w-4 mr-1" />
                Latest Vitals
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-blue-50 p-3 rounded text-center">
                  <div className="text-sm text-gray-600">Blood Pressure</div>
                  <div className="font-semibold text-blue-900">{record.vitals.bloodPressure}</div>
                </div>
                <div className="bg-green-50 p-3 rounded text-center">
                  <div className="text-sm text-gray-600">Heart Rate</div>
                  <div className="font-semibold text-green-900">{record.vitals.heartRate} bpm</div>
                </div>
                <div className="bg-yellow-50 p-3 rounded text-center">
                  <div className="text-sm text-gray-600">Temperature</div>
                  <div className="font-semibold text-yellow-900">{record.vitals.temperature}°F</div>
                </div>
                <div className="bg-purple-50 p-3 rounded text-center">
                  <div className="text-sm text-gray-600">Weight</div>
                  <div className="font-semibold text-purple-900">{record.vitals.weight}</div>
                </div>
                <div className="bg-indigo-50 p-3 rounded text-center">
                  <div className="text-sm text-gray-600">Height</div>
                  <div className="font-semibold text-indigo-900">{record.vitals.height}</div>
                </div>
              </div>
              <div className="mt-3">
                <button onClick={async () => {
                  const temperature = prompt('Temperature (°C)')
                  const weight = prompt('Weight (kg)')
                  const height = prompt('Height (cm)')
                  const systolicBP = prompt('Systolic BP')
                  const diastolicBP = prompt('Diastolic BP')
                  try {
                    // doctor can add vitals on behalf of patient via admin endpoint; fallback to patient endpoint not allowed by backend.
                    // Use admin pathway if available; else show toast.
                    await api.post('/vitals', { temperature, weight, height, systolicBP, diastolicBP, patientId: record.patientId, measurementSource: 'doctor' })
                    toast.success('Vitals submitted')
                  } catch (e) {
                    toast.error(e?.response?.data?.error || 'Failed to add vitals (doctor add may be restricted)')
                  }
                }} className="text-blue-600 text-sm">Add/Update Vitals</button>
              </div>
            </div>

            {/* Recent Tests */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <Calendar className="h-4 w-4 mr-1" />
                Recent Tests
              </h4>
              <div className="space-y-2">
                {record.recentTests.map((test, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                    <div>
                      <div className="font-medium text-gray-900">{test.type}</div>
                      <div className="text-sm text-gray-600">{new Date(test.date).toLocaleDateString()}</div>
                    </div>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      test.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {test.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Next Appointment */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-200">
              <div className="text-sm text-gray-600">
                <strong>Next Appointment:</strong> {
                  record.nextAppointment ? 
                    new Date(record.nextAppointment).toLocaleDateString() : 
                    'No upcoming appointments'
                }
              </div>
              <div className="flex space-x-2">
                <button className="text-blue-600 hover:text-blue-900 text-sm">
                  View Full History
                </button>
                <button className="text-green-600 hover:text-green-900 text-sm">
                  Schedule Appointment
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredRecords.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
          <p>No patient records found</p>
        </div>
      )}
    </div>
  )
}

export default PatientRecords
