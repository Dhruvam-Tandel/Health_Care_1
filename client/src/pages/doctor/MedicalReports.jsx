import { useState, useEffect } from 'react'
import { Search, Filter, Download, Eye, FileText, TrendingUp, Calendar, User, BarChart3, Plus } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const MedicalReports = () => {
  const { api } = useAuth()
  const [reports, setReports] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('all')

  // Demo reports data
  const demoReports = [
    {
      id: 1,
      patientName: 'John Smith',
      patientId: 'P001',
      reportType: 'Blood Test',
      reportDate: '2024-01-15',
      status: 'completed',
      doctor: 'Dr. Sarah Wilson',
      department: 'Laboratory',
      summary: 'All parameters within normal range. Cholesterol levels improved.',
      keyFindings: [
        'Hemoglobin: 14.2 g/dL (Normal)',
        'Cholesterol: 180 mg/dL (Improved)',
        'Blood Sugar: 95 mg/dL (Normal)'
      ],
      recommendations: 'Continue current medication. Schedule follow-up in 3 months.',
      fileSize: '2.3 MB',
      downloadUrl: '#'
    },
    {
      id: 2,
      patientName: 'Sarah Johnson',
      patientId: 'P002',
      reportType: 'X-Ray',
      reportDate: '2024-01-12',
      status: 'completed',
      doctor: 'Dr. Michael Chen',
      department: 'Radiology',
      summary: 'Chest X-ray shows clear lung fields. No abnormalities detected.',
      keyFindings: [
        'Lung fields: Clear bilaterally',
        'Heart size: Normal',
        'No pleural effusion or pneumothorax'
      ],
      recommendations: 'No immediate intervention required. Continue asthma management.',
      fileSize: '4.1 MB',
      downloadUrl: '#'
    },
    {
      id: 3,
      patientName: 'Michael Brown',
      patientId: 'P003',
      reportType: 'ECG',
      reportDate: '2024-01-10',
      status: 'pending',
      doctor: 'Dr. Emily Davis',
      department: 'Cardiology',
      summary: 'ECG analysis in progress. Preliminary results show normal sinus rhythm.',
      keyFindings: [
        'Heart rate: 72 bpm',
        'Rhythm: Normal sinus',
        'PR interval: 0.16s (Normal)'
      ],
      recommendations: 'Awaiting final analysis. Continue current cardiac medications.',
      fileSize: '1.8 MB',
      downloadUrl: '#'
    },
    {
      id: 4,
      patientName: 'Emily Davis',
      patientId: 'P004',
      reportType: 'MRI Scan',
      reportDate: '2024-01-08',
      status: 'completed',
      doctor: 'Dr. Robert Johnson',
      department: 'Neurology',
      summary: 'Brain MRI shows no structural abnormalities. Migraine likely functional.',
      keyFindings: [
        'Brain parenchyma: Normal',
        'Ventricles: Normal size and position',
        'No mass lesions or infarcts'
      ],
      recommendations: 'Continue preventive medication. Consider stress management techniques.',
      fileSize: '15.2 MB',
      downloadUrl: '#'
    },
    {
      id: 5,
      patientName: 'David Wilson',
      patientId: 'P005',
      reportType: 'Ultrasound',
      reportDate: '2024-01-05',
      status: 'completed',
      doctor: 'Dr. Lisa Anderson',
      department: 'Radiology',
      summary: 'Abdominal ultrasound reveals mild fatty liver. No other abnormalities.',
      keyFindings: [
        'Liver: Mild fatty infiltration',
        'Gallbladder: Normal',
        'Kidneys: Normal size and echogenicity'
      ],
      recommendations: 'Implement dietary changes. Reduce alcohol consumption.',
      fileSize: '3.7 MB',
      downloadUrl: '#'
    }
  ]

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setReports(demoReports)
      setLoading(false)
    }, 1000)
  }, [])

  const filteredReports = reports.filter(report => {
    const matchesSearch = report.patientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         report.reportType.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesFilter = filterType === 'all' || report.reportType.toLowerCase().includes(filterType.toLowerCase())
    return matchesSearch && matchesFilter
  })

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800'
      case 'pending': return 'bg-yellow-100 text-yellow-800'
      case 'in_progress': return 'bg-blue-100 text-blue-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getReportTypeIcon = (type) => {
    switch (type.toLowerCase()) {
      case 'blood test': return '🩸'
      case 'x-ray': return '📷'
      case 'ecg': return '💓'
      case 'mri scan': return '🧠'
      case 'ultrasound': return '🔍'
      default: return '📋'
    }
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
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Medical Reports</h1>
        <p className="text-gray-600">View and manage patient medical reports and test results</p>
      </div>

      {/* Search and Filter */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
          <input
            type="text"
            placeholder="Search by patient name or report type..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          <option value="all">All Reports</option>
          <option value="blood test">Blood Tests</option>
          <option value="x-ray">X-Rays</option>
          <option value="ecg">ECG</option>
          <option value="mri">MRI Scans</option>
          <option value="ultrasound">Ultrasound</option>
        </select>
        <button className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Plus className="h-4 w-4 mr-2" />
          New Report
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-blue-600">{reports.length}</div>
          <div className="text-sm text-gray-600">Total Reports</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-green-600">
            {reports.filter(r => r.status === 'completed').length}
          </div>
          <div className="text-sm text-gray-600">Completed</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-yellow-600">
            {reports.filter(r => r.status === 'pending').length}
          </div>
          <div className="text-sm text-gray-600">Pending</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow border">
          <div className="text-2xl font-bold text-purple-600">
            {reports.filter(r => new Date(r.reportDate) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length}
          </div>
          <div className="text-sm text-gray-600">This Week</div>
        </div>
      </div>

      {/* Reports List */}
      <div className="space-y-4">
        {filteredReports.map((report) => (
          <div key={report.id} className="bg-white rounded-lg shadow border p-6">
            <div className="flex items-start justify-between mb-4">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center text-2xl">
                    {getReportTypeIcon(report.reportType)}
                  </div>
                </div>
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">{report.patientName}</h3>
                    <span className="text-sm text-gray-500">({report.patientId})</span>
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(report.status)}`}>
                      {report.status}
                    </span>
                  </div>
                  <p className="text-gray-600 mb-1">
                    <strong>Report Type:</strong> {report.reportType}
                  </p>
                  <p className="text-gray-600 mb-1">
                    <strong>Department:</strong> {report.department}
                  </p>
                  <p className="text-gray-600">
                    <strong>Date:</strong> {new Date(report.reportDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500 mb-1">{report.fileSize}</div>
                <div className="flex space-x-2">
                  <button className="text-blue-600 hover:text-blue-900 p-1">
                    <Eye className="h-4 w-4" />
                  </button>
                  <button className="text-green-600 hover:text-green-900 p-1">
                    <Download className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Summary */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <FileText className="h-4 w-4 mr-1" />
                Summary
              </h4>
              <p className="text-gray-700 bg-gray-50 p-3 rounded">{report.summary}</p>
            </div>

            {/* Key Findings */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <TrendingUp className="h-4 w-4 mr-1" />
                Key Findings
              </h4>
              <div className="space-y-1">
                {report.keyFindings.map((finding, index) => (
                  <div key={index} className="text-sm text-gray-700 bg-gray-50 p-2 rounded">
                    • {finding}
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendations */}
            <div className="mb-4">
              <h4 className="font-medium text-gray-900 mb-2 flex items-center">
                <BarChart3 className="h-4 w-4 mr-1" />
                Recommendations
              </h4>
              <p className="text-gray-700 bg-blue-50 p-3 rounded border-l-4 border-blue-500">
                {report.recommendations}
              </p>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-200">
              <div className="flex items-center text-sm text-gray-600">
                <User className="h-4 w-4 mr-1" />
                {report.doctor}
              </div>
              <div className="flex items-center text-sm text-gray-600">
                <Calendar className="h-4 w-4 mr-1" />
                Generated: {new Date(report.reportDate).toLocaleDateString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredReports.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <FileText className="h-12 w-12 mx-auto mb-4 text-gray-300" />
          <p>No medical reports found</p>
        </div>
      )}
    </div>
  )
}

export default MedicalReports
