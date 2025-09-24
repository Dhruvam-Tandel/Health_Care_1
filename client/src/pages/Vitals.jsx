import { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { toast } from 'react-hot-toast'

const Vitals = () => {
  const { user, api } = useAuth()
  const isPatient = user?.role === 'patient'
  const isAdmin = user?.role === 'admin'
  const isDoctor = user?.role === 'doctor'

  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    systolicBP: '',
    diastolicBP: '',
    heartRate: '',
    temperature: '',
    weight: '',
    height: '',
    bloodSugar: '',
    bloodSugarType: 'fasting'
  })
  const [targetPatientId, setTargetPatientId] = useState('')
  const [patients, setPatients] = useState([])

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      try {
        // Load latest vitals for current user
        const { data } = await api.get('/vitals')
        setEntries(data.vitals || [])
        if ((isAdmin || isDoctor) && patients.length === 0) {
          try {
            const res = await api.get('/users/patients/list')
            setPatients(res.data.patients || [])
          } catch {}
        }
      } catch (e) {
        toast.error(e?.response?.data?.error || 'Failed to load vitals')
      } finally {
        setLoading(false)
      }
    }
    load()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const latest = entries[0]

  const submit = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        ...Object.fromEntries(Object.entries(form).filter(([_,v]) => v !== '')),
        measurementSource: isPatient ? 'self' : 'doctor'
      }
      if (!isPatient) {
        if (!targetPatientId) return toast.error('Please select a patient')
        payload.patientId = targetPatientId
        await api.post('/vitals/admin', payload)
      } else {
        await api.post('/vitals', payload)
      }
      toast.success('Vitals submitted')
      setForm({ systolicBP: '', diastolicBP: '', heartRate: '', temperature: '', weight: '', height: '', bloodSugar: '', bloodSugarType: 'fasting' })
      const { data } = await api.get('/vitals')
      setEntries(data.vitals || [])
    } catch (e) {
      toast.error(e?.response?.data?.error || 'Failed to submit vitals')
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Vitals</h1>
        <p className="text-gray-600">{isPatient ? 'Track and update your vitals' : 'Record vitals for patients'}</p>
      </div>

      {/* Latest snapshot */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <VitalCard title="Blood Pressure" value={latest?.systolicBP && latest?.diastolicBP ? `${latest.systolicBP}/${latest.diastolicBP}` : '-'} />
        <VitalCard title="Heart Rate" value={latest?.heartRate ? `${latest.heartRate} bpm` : '-'} />
        <VitalCard title="Temperature" value={latest?.temperature ? `${latest.temperature} °C` : '-'} />
        <VitalCard title="Weight" value={latest?.weight ? `${latest.weight} kg` : '-'} />
        <VitalCard title="Height" value={latest?.height ? `${latest.height} cm` : '-'} />
      </div>

      {/* Add vitals form */}
      <div className="bg-white rounded-lg shadow border p-4">
        <h2 className="text-lg font-semibold text-gray-900 mb-3">{isPatient ? 'Add Your Vitals' : 'Add Patient Vitals'}</h2>
        <form onSubmit={submit} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
          {!isPatient && (
            <div className="md:col-span-2">
              <label className="block text-sm text-gray-700 mb-1">Patient</label>
              <select value={targetPatientId} onChange={(e) => setTargetPatientId(e.target.value)} className="w-full border-gray-300 rounded-md">
                <option value="">Select patient</option>
                {patients.map(p => (
                  <option key={p.id} value={p.id}>{`${p.firstName} ${p.lastName} (${p.email})`}</option>
                ))}
              </select>
            </div>
          )}
          <Input label="Systolic BP" value={form.systolicBP} onChange={(v) => setForm({ ...form, systolicBP: v })} />
          <Input label="Diastolic BP" value={form.diastolicBP} onChange={(v) => setForm({ ...form, diastolicBP: v })} />
          <Input label="Heart Rate" value={form.heartRate} onChange={(v) => setForm({ ...form, heartRate: v })} />
          <Input label="Temperature (°C)" value={form.temperature} onChange={(v) => setForm({ ...form, temperature: v })} />
          <Input label="Weight (kg)" value={form.weight} onChange={(v) => setForm({ ...form, weight: v })} />
          <Input label="Height (cm)" value={form.height} onChange={(v) => setForm({ ...form, height: v })} />
          <Input label="Blood Sugar" value={form.bloodSugar} onChange={(v) => setForm({ ...form, bloodSugar: v })} />
          <div>
            <label className="block text-sm text-gray-700 mb-1">Sugar Type</label>
            <select value={form.bloodSugarType} onChange={(e) => setForm({ ...form, bloodSugarType: e.target.value })} className="w-full border-gray-300 rounded-md">
              <option value="fasting">Fasting</option>
              <option value="post_meal">Post meal</option>
              <option value="random">Random</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">Submit</button>
          </div>
        </form>
      </div>

      {/* History table */}
      <div className="bg-white rounded-lg shadow border">
        <div className="px-6 py-4 border-b"><h3 className="text-lg font-semibold">History</h3></div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left">Date</th>
                <th className="px-4 py-2 text-left">BP</th>
                <th className="px-4 py-2 text-left">HR</th>
                <th className="px-4 py-2 text-left">Temp</th>
                <th className="px-4 py-2 text-left">Weight</th>
                <th className="px-4 py-2 text-left">Height</th>
                <th className="px-4 py-2 text-left">Sugar</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-3" colSpan="7">Loading...</td></tr>
              ) : entries.length === 0 ? (
                <tr><td className="px-4 py-3" colSpan="7">No entries</td></tr>
              ) : (
                entries.map((v) => (
                  <tr key={v.id} className="border-t">
                    <td className="px-4 py-2">{new Date(v.recordedAt).toLocaleString()}</td>
                    <td className="px-4 py-2">{v.systolicBP && v.diastolicBP ? `${v.systolicBP}/${v.diastolicBP}` : '-'}</td>
                    <td className="px-4 py-2">{v.heartRate || '-'}</td>
                    <td className="px-4 py-2">{v.temperature || '-'}</td>
                    <td className="px-4 py-2">{v.weight || '-'}</td>
                    <td className="px-4 py-2">{v.height || '-'}</td>
                    <td className="px-4 py-2">{v.bloodSugar ? `${v.bloodSugar} (${v.bloodSugarType || ''})` : '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

const VitalCard = ({ title, value }) => (
  <div className="p-4 rounded-lg border bg-gray-50">
    <div className="text-sm text-gray-600">{title}</div>
    <div className="text-lg font-semibold">{value}</div>
  </div>
)

const Input = ({ label, value, onChange }) => (
  <div>
    <label className="block text-sm text-gray-700 mb-1">{label}</label>
    <input value={value} onChange={(e) => onChange(e.target.value)} className="w-full border border-gray-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
  </div>
)

export default Vitals