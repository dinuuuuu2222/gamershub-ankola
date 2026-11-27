export const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA') }
export const fmtDate = (d) => new Date(d.length === 10 ? d + 'T00:00:00' : d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const fmtTime = (t) => { const [h, m] = t.split(':'); const H = +h; return `${((H + 11) % 12) + 1}:${m} ${H < 12 ? 'AM' : 'PM'}` }
export const fmtDT = (d) => new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
export const short = (id) => id.slice(0, 8).toUpperCase()
export const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null)
export const actLabel = (a) => { const s = a.replace('.', ' '); return s[0].toUpperCase() + s.slice(1) }
export const endTime = (t, mins) => { const [h, m] = t.split(':').map(Number); const x = h * 60 + m + mins; return fmtTime(`${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`) }
export function rankInfo(pts, ranks = []) {
  const s = [...ranks].sort((a, b) => a.min_points - b.min_points)
  let cur = s[0]
  for (const r of s) if (pts >= r.min_points) cur = r
  const next = s.find((r) => r.min_points > pts) || null
  const pct = next ? Math.round(((pts - cur.min_points) / (next.min_points - cur.min_points)) * 100) : 100
  return { cur, next, pct }
}
