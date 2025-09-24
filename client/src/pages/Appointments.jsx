import { useEffect, useState } from 'react'
import { Calendar, Clock, User, Plus } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { toast } from 'react-hot-toast'

const Appointments = () => {
  const { user, api } = useAuth()
  const [showBookingForm, setShowBookingForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [appointments, setAppointments] = useState([])
  const [error, setError] = useState('')
  const [doctors, setDoctors] = useState([])
  const [form, setForm] = useState({ doctorId: '', date: '', time: '', type: 'consultation' })
  const [bookingLoading, setBookingLoading] = useState(false)

  useEffect(() => {
    const fetchAppointments = async () => {
      setLoading(true)
      setError('')
      try {
        const { data } = await api.get('/appointments')
        const mapped = data.appointments.map((a) => ({
          id: a.id,
          patient: a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : '—',
          doctor: a.doctor ? `${a.doctor.firstName} ${a.doctor.lastName}` : '—',
          date: new Date(a.appointmentDate).toISOString().slice(0, 10),
          time: new Date(a.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          type: a.appointmentType.replace('_', ' '),
          status: a.status.charAt(0).toUpperCase() + a.status.slice(1),
          rawStatus: a.status,
          hasDoctor: Boolean(a.doctor)
        }))
        setAppointments(mapped)
      } catch (e) {
        setError('Failed to load appointments')
      } finally {
        setLoading(false)
      }
    }
    fetchAppointments()
  }, [api])

  useEffect(() => {
    if (showBookingForm) {
      const fetchDoctors = async () => {
        try {
          const { data } = await api.get('/users/doctors/list')
          setDoctors(data.doctors || [])
        } catch (e) {
          console.error('Failed to fetch doctors:', e)
          // Fallback to appointments endpoint if users endpoint fails
          try {
            const { data } = await api.get('/appointments/doctors/available')
            setDoctors(data.doctors || [])
          } catch (fallbackError) {
            console.error('Failed to fetch doctors from fallback endpoint:', fallbackError)
          }
        }
      }
      fetchDoctors()
    }
  }, [showBookingForm, api])

  const handleBook = async (e) => {
    e.preventDefault()
    if (!form.date || !form.time) return
    setBookingLoading(true)
    try {
      const timeParts = form.time.match(/(\d+):(\d+)\s*(AM|PM)/i)
      let hours = parseInt(timeParts[1], 10)
      const minutes = parseInt(timeParts[2], 10)
      const ampm = timeParts[3].toUpperCase()
      if (ampm === 'PM' && hours !== 12) hours += 12
      if (ampm === 'AM' && hours === 12) hours = 0
      const dateObj = new Date(form.date)
      dateObj.setHours(hours, minutes, 0, 0)

      if (dateObj <= new Date()) {
        toast.error('New time must be in the future')
        setBookingLoading(false)
        return
      }

      await api.post('/appointments', {
        appointmentDate: dateObj.toISOString(),
        doctorId: form.doctorId || undefined,
        appointmentType: form.type,
        isVirtual: false,
        location: form.doctorId ? 'Clinic' : 'TBD',
      })
      setShowBookingForm(false)
      setForm({ doctorId: '', date: '', time: '', type: 'consultation' })
      // reload list
      const { data } = await api.get('/appointments')
      const mapped = data.appointments.map((a) => ({
        id: a.id,
        patient: a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : '—',
        doctor: a.doctor ? `${a.doctor.firstName} ${a.doctor.lastName}` : '—',
        date: new Date(a.appointmentDate).toISOString().slice(0, 10),
        time: new Date(a.appointmentDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: a.appointmentType.replace('_', ' '),
        status: a.status.charAt(0).toUpperCase() + a.status.slice(1),
        rawStatus: a.status,
        hasDoctor: Boolean(a.doctor)
      }))
      setAppointments(mapped)
    } catch (e) {
      console.error('Booking error:', e)
      const errorMessage = e?.response?.data?.error || 'Failed to book appointment'
      toast.error(errorMessage)
    } finally {
      setBookingLoading(false)
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'Confirmed':
        return 'bg-green-100 text-green-800'
      case 'Pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'Cancelled':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const rescheduleAppointment = async (id, date, time) => {
    try {
      const timeParts = time.match(/(\d+):(\d+)\s*(AM|PM)/i)
      let hours = parseInt(timeParts[1], 10)
      const minutes = parseInt(timeParts[2], 10)
      const ampm = timeParts[3].toUpperCase()
      if (ampm === 'PM' && hours !== 12) hours += 12
      if (ampm === 'AM' && hours === 12) hours = 0
      const dateObj = new Date(date)
      dateObj.setHours(hours, minutes, 0, 0)

      await api.put(`/appointments/${id}/reschedule`, {
        newDateTime: dateObj.toISOString()
      })

      setAppointments((prev) => prev.map((a) => (a.id === id ? {
        ...a,
        date: new Date(dateObj).toISOString().slice(0, 10),
        time: new Date(dateObj).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        rawStatus: 'pending',
        status: 'Pending'
      } : a)))
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to reschedule appointment')
    }
  }

  const unassignDoctor = async (id) => {
    try {
      const { data } = await api.put(`/appointments/${id}/unassign`)
      setAppointments((prev) => prev.map((a) => (a.id === id ? {
        ...a,
        doctor: '—',
        status: 'Pending'
      } : a)))
      toast.success('Doctor unassigned')
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to unassign doctor')
    }
  }

  const updateAppointmentStatus = async (id, payload) => {
    try {
      const { data } = await api.put(`/appointments/${id}`, payload)
      setAppointments((prev) => prev.map((a) => (a.id === id ? {
        ...a,
        rawStatus: data.appointment?.status || payload.status || a.rawStatus,
        status: (data.appointment?.status || payload.status || a.rawStatus).charAt(0).toUpperCase() + (data.appointment?.status || payload.status || a.rawStatus).slice(1)
      } : a)))
      toast.success('Appointment updated')
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to update appointment')
    }
  }

  const cancelAppointment = async (id) => {
    try {
      await api.put(`/appointments/${id}/cancel`)
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, rawStatus: 'cancelled', status: 'Cancelled' } : a)))
      toast.success('Appointment cancelled')
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to cancel appointment')
    }
  }

  const visibleAppointments = appointments

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
          {user?.role === 'doctor' && (
            <p className="text-gray-900 font-medium">{`${user?.firstName || ''} ${user?.lastName || ''}`.trim() || user?.email}</p>
          )}
          <p className="text-gray-600">{user?.role === 'admin' ? 'View all appointments in the system.' : user?.role === 'doctor' ? 'Manage your appointments with patients.' : 'Book and manage your appointments.'}</p>
        </div>
        {user?.role === 'patient' && (
          <button
            onClick={() => setShowBookingForm(true)}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            <Plus className="h-5 w-5 mr-2" />
            Book Appointment
          </button>
        )}
      </div>

      {/* Appointments List */}
      <div className="bg-white rounded-lg shadow border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">{user?.role === 'admin' ? 'All Appointments' : user?.role === 'doctor' ? 'Your Appointments' : 'Your Appointments'}</h2>
        </div>
        <div className="divide-y divide-gray-200">
          {loading && (
            <div className="p-6 text-gray-500">Loading...</div>
          )}
          {!loading && error && (
            <div className="p-6 text-red-600">{error}</div>
          )}
          {!loading && !error && visibleAppointments.length === 0 && (
            <div className="p-6 text-gray-500">No appointments found.</div>
          )}
          {!loading && !error && visibleAppointments.map((appointment) => (
            <div key={appointment.id} className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex-shrink-0">
                    <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <User className="h-5 w-5 text-blue-600" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-medium text-gray-900">
                      {user?.role === 'patient' ? appointment.doctor : appointment.patient}
                    </h3>
                    <p className="text-sm text-gray-500">{appointment.type}</p>
                    <div className="flex items-center space-x-4 mt-1">
                      <div className="flex items-center text-sm text-gray-500">
                        <Calendar className="h-4 w-4 mr-1" />
                        {appointment.date}
                      </div>
                      <div className="flex items-center text-sm text-gray-500">
                        <Clock className="h-4 w-4 mr-1" />
                        {appointment.time}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <span
                    className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(
                      appointment.status
                    )}`}
                  >
                    {appointment.status}
                  </span>
                  {user?.role === 'patient' && (appointment.status === 'Pending' || appointment.status === 'Confirmed') && (
                    <>
                      <details className="relative">
                        <summary className="list-none cursor-pointer text-blue-600 hover:text-blue-800 text-sm font-medium">Reschedule</summary>
                        <div className="absolute right-0 mt-2 w-64 bg-white border rounded-md shadow p-3 z-10">
                          <div className="mb-2">
                            <label className="block text-xs text-gray-600 mb-1">Date</label>
                            <input type="date" className="w-full border-gray-300 rounded-md" onChange={(e) => (appointment._newDate = e.target.value)} />
                          </div>
                          <div className="mb-3">
                            <label className="block text-xs text-gray-600 mb-1">Time</label>
                            <select className="w-full border-gray-300 rounded-md" onChange={(e) => (appointment._newTime = e.target.value)}>
                              <option value="">Select time</option>
                              <option>9:00 AM</option>
                              <option>10:00 AM</option>
                              <option>11:00 AM</option>
                              <option>2:00 PM</option>
                              <option>3:00 PM</option>
                            </select>
                          </div>
                          <div className="flex justify-end space-x-2">
                            <button className="text-gray-600 text-sm" onClick={(e) => { e.preventDefault(); e.currentTarget.closest('details').open = false }}>Close</button>
                            <button className="text-blue-600 text-sm" onClick={(e) => { e.preventDefault(); if (appointment._newDate && appointment._newTime) { rescheduleAppointment(appointment.id, appointment._newDate, appointment._newTime); e.currentTarget.closest('details').open = false } }}>Save</button>
                          </div>
                        </div>
                      </details>
                      <button onClick={() => cancelAppointment(appointment.id)} className="text-red-600 hover:text-red-800 text-sm font-medium">
                        Cancel
                      </button>
                    </>
                  )}
                  {user?.role === 'doctor' && appointment.status === 'Confirmed' && (
                    <button onClick={() => updateAppointmentStatus(appointment.id, { status: 'completed' })} className="text-blue-600 hover:text-blue-800 text-sm font-medium">
                      Mark as Complete
                    </button>
                  )}
                  {user?.role === 'admin' && (
                    <>
                      {appointment.status === 'Pending' && (
                        <button onClick={() => updateAppointmentStatus(appointment.id, { status: 'confirmed' })} className="text-blue-600 hover:text-blue-800 text-sm font-medium">
                          Confirm
                        </button>
                      )}
                      {(appointment.status === 'Pending' || appointment.status === 'Confirmed') && (
                        <button onClick={() => cancelAppointment(appointment.id)} className="text-orange-600 hover:text-orange-800 text-sm font-medium">
                          Cancel
                        </button>
                      )}
                      {(appointment.status === 'Pending' || appointment.status === 'Confirmed') && appointment.doctor !== '—' && (
                        <button onClick={() => unassignDoctor(appointment.id)} className="text-red-600 hover:text-red-800 text-sm font-medium">
                          Unassign
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Booking Form Modal (Patient only) */}
      {showBookingForm && user?.role === 'patient' && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-medium text-gray-900 mb-1">Book New Appointment</h3>
            <p className="text-sm text-gray-500 mb-3">Available doctors: {doctors.length}</p>
            <form className="space-y-4" onSubmit={handleBook}>
              <div>
                <label className="block text-sm font-medium text-gray-700">Doctor</label>
                <select
                  value={form.doctorId}
                  onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select a doctor</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>{`${d.firstName} ${d.lastName}${d.specialization ? ' - ' + d.specialization : ''}`}</option>
                  ))}
                </select>
                {doctors.length === 0 && (
                  <p className="mt-1 text-xs text-gray-500">No doctors available right now. Try a different date or time.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Date</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Time</label>
                <select
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Select time</option>
                  <option>9:00 AM</option>
                  <option>10:00 AM</option>
                  <option>11:00 AM</option>
                  <option>2:00 PM</option>
                  <option>3:00 PM</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Type</label>
                <select
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                  className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="consultation">Consultation</option>
                  <option value="follow_up">Follow up</option>
                  <option value="routine_checkup">Routine checkup</option>
                </select>
              </div>
              <div className="flex space-x-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowBookingForm(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                >
                  {bookingLoading ? 'Booking...' : 'Book Appointment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Appointments