'use client'
import { useCallback, useEffect, useState } from 'react'

export function notify(msg, type = 'ok') {
  const d = document.createElement('div')
  d.className = 'toast ' + type
  d.textContent = msg
  document.body.appendChild(d)
  setTimeout(() => d.remove(), 3800)
}
export function useLoad(fn, deps = []) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState(null)
  const reload = useCallback(async () => {
    setLoading(true)
    try { setData(await fn()); setErr(null) } catch (e) { setErr(e.message || 'Could not load') }
    setLoading(false)
  }, deps) // eslint-disable-line
  useEffect(() => { reload() }, [reload])
  return { data, loading, err, reload }
}
export async function act(fn, okMsg) {
  try {
    const r = await fn()
    if (r?.error) throw r.error
    if (okMsg) notify(okMsg)
    return true
  } catch (e) { notify(e.message || 'Something went wrong', 'err'); return false }
}
export const Skel = ({ n = 3, h = 72 }) => Array.from({ length: n }).map((_, i) => <div key={i} className="skel" style={{ height: h }} />)
export const Badge = ({ s }) => <span className={'badge b-' + s}>{s}</span>
export const Empty = ({ children }) => <div className="empty">{children}</div>
export const ErrBox = ({ err }) => (err ? <div className="card errbox">{err}</div> : null)
export function Stat({ label, value, icon: I }) {
  return (<div className="card stat">{I && <I size={18} className="gold" />}<div className="sv">{value}</div><div className="muted">{label}</div></div>)
}
export function Modal({ title, onClose, children }) {
  return (
    <div className="modal" onClick={onClose}>
      <div className="card mbox" onClick={(e) => e.stopPropagation()}>
        <div className="mh"><h3>{title}</h3><button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  )
}
