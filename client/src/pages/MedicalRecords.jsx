import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { Download, Upload, FileText, User, Search } from 'lucide-react'
import { toast } from 'react-hot-toast'

const MedicalRecords = () => {
  const { user, api } = useAuth()
  const isAdmin = user?.role === 'admin'
  const isDoctor = user?.role === 'doctor'
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [patients, setPatients] = useState([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [diseases, setDiseases] = useState([])
  const [diseaseQuery, setDiseaseQuery] = useState('')
  const [selectedDiseaseId, setSelectedDiseaseId] = useState('')
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState(null)
  const [recordType, setRecordType] = useState('lab_report')
  const [description, setDescription] = useState('')

  const loadPatientsForAdmin = async () => {
    if (!isAdmin) return
    try {
      const { data } = await api.get('/users/patients/list', { params: { limit: 100 } })
      setPatients(data.patients || [])
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to load patients')
    }
  }

  const searchDiseases = async (q) => {
    if (!q || q.length < 2) { setDiseases([]); return }
    try {
      const { data } = await api.get('/diseases/search', { params: { query: q } })
      setDiseases(data.diseases || [])
    } catch (e) {}
  }

  const loadRecords = async () => {
    setLoading(true)
    try {
      const params = {}
      if (isAdmin && selectedPatientId) params.patientId = selectedPatientId
      const { data } = await api.get('/medical-records', { params })
      setRecords(data.records || [])
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to load medical records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isAdmin) loadPatientsForAdmin()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin])

  useEffect(() => {
    loadRecords()
    // Auto-suggest past diseases for selected patient
    const fetchPast = async () => {
      if (isAdmin && selectedPatientId) {
        try {
          const { data } = await api.get(`/medical-records/patient/${selectedPatientId}/diseases`)
          setDiseases(data.diseases || [])
        } catch (e) {}
      }
    }
    fetchPast()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPatientId])

  const handleDownload = async (id) => {
    try {
      const { data } = await api.get(`/medical-records/${id}/download`)
      if (data.downloadUrl) {
        window.open(data.downloadUrl, '_blank')
      }
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to get download link')
    }
  }

  const handleUpload = async (e) => {
    e.preventDefault()
    if (!file) return toast.error('Please choose a file')
    if (isAdmin && !selectedPatientId) return toast.error('Select a patient to upload for')
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('patientId', isAdmin ? selectedPatientId : user.id)
      formData.append('recordType', recordType)
      if (selectedDiseaseId) formData.append('diseaseId', selectedDiseaseId)
      if (description) formData.append('description', description)

      // Let the browser set the correct multipart boundary automatically
      await api.post('/medical-records/upload', formData)
      toast.success('Record uploaded')
      setFile(null)
      setDescription('')
      await loadRecords()
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to upload record')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Medical Records</h1>
          <p className="text-gray-600">{isAdmin ? 'Upload and manage records for any patient' : isDoctor ? 'View records for your patients' : 'View your medical records'}</p>
        </div>
      </div>

      {/* Admin controls */}
      {(isAdmin || isDoctor) && (
        <div className="bg-white rounded-lg shadow border p-4">
          {isAdmin && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-1">Patient</label>
              <select value={selectedPatientId} onChange={(e) => setSelectedPatientId(e.target.value)} className="w-full border-gray-300 rounded-md">
                <option value="">All patients</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>{`${p.firstName} ${p.lastName} (${p.email})`}</option>
                ))}
              </select>
            </div>
          )}

          {isAdmin && (
            <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <div className="md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Record Type</label>
                <select value={recordType} onChange={(e) => setRecordType(e.target.value)} className="w-full border-gray-300 rounded-md">
                  <option value="lab_report">Lab report</option>
                  <option value="imaging_report">Imaging report</option>
                  <option value="prescription">Prescription</option>
                  <option value="discharge_summary">Discharge summary</option>
                  <option value="consultation_note">Consultation note</option>
                  <option value="vaccination_record">Vaccination record</option>
                  <option value="medical_certificate">Medical certificate</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Disease (optional)</label>
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input value={diseaseQuery} onChange={(e) => { setDiseaseQuery(e.target.value); searchDiseases(e.target.value) }} placeholder="Search disease..." className="pl-8 w-full border-gray-300 rounded-md" />
                </div>
                {diseases.length > 0 && (
                  <div className="mt-1 max-h-40 overflow-auto border rounded">
                    {diseases.map((d) => (
                      <button type="button" key={d.id} onClick={() => { setSelectedDiseaseId(d.id); setDiseaseQuery(d.name); setDiseases([]) }} className={`block w-full text-left px-2 py-1 hover:bg-gray-50 ${selectedDiseaseId === d.id ? 'bg-blue-50' : ''}`}>{d.name}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">File</label>
                <input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full" />
              </div>
              <div className="md:col-span-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Description (optional)</label>
                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full border-gray-300 rounded-md" placeholder="Short description" />
              </div>
              <div className="md:col-span-1">
                <button disabled={uploading} className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center">
                  <Upload className="h-4 w-4 mr-2" />
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Records list */}
      <div className="bg-white rounded-lg shadow border">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">{isAdmin && selectedPatientId ? 'Records for selected patient' : 'Records'}</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {loading ? (
            <div className="p-6 text-gray-500">Loading...</div>
          ) : records.length === 0 ? (
            <div className="p-6 text-gray-500">No records found.</div>
          ) : (
            Object.entries(
              records.reduce((acc, r) => {
                const group = r.disease?.name || r.recordType?.replace('_',' ') || 'General'
                if (!acc[group]) acc[group] = []
                acc[group].push(r)
                return acc
              }, {})
            ).map(([group, items]) => (
              <div key={group} className="p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">{group}</h3>
                {items.map((r) => (
                  <div key={r.id} className="p-4 flex items-center justify-between bg-white border rounded mb-2">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <FileText className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{r.originalName}</div>
                        <div className="text-sm text-gray-500">{r.recordType?.replace('_',' ')} • {(r.fileSize/1024/1024).toFixed(2)} MB • {new Date(r.uploadedAt).toLocaleString()}</div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      {r.uploader && (
                        <div className="hidden md:flex items-center text-sm text-gray-600">
                          <User className="h-4 w-4 mr-1" />
                          {r.uploader?.firstName} {r.uploader?.lastName}
                        </div>
                      )}
                      <button onClick={() => handleDownload(r.id)} className="text-blue-600 hover:text-blue-800 flex items-center text-sm font-medium">
                        <Download className="h-4 w-4 mr-1" /> Download
                      </button>
                      {isAdmin && (
                        <button onClick={async () => {
                          if (!window.confirm('Delete this record?')) return
                          try {
                            await api.delete(`/medical-records/${r.id}`)
                            toast.success('Record deleted')
                            setRecords(prev => prev.filter(x => x.id !== r.id))
                          } catch (e) {
                            toast.error(e?.response?.data?.error || 'Failed to delete')
                          }
                        }} className="text-red-600 hover:text-red-800 flex items-center text-sm font-medium">
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>
  </div>
)
}

export default MedicalRecords