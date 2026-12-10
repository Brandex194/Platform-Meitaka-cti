import { useState } from 'react'

export function ImportExport() {
  const [stixText, setStixText] = useState('')
  const [status, setStatus] = useState<null | { ok: boolean; msg: string }>(null)
  const [importing, setImporting] = useState(false)

  async function importStix() {
    if (!stixText.trim()) return
    setImporting(true)
    try {
      JSON.parse(stixText)
      setStatus({ ok: true, msg: 'Bundle STIX importato (simulazione — backend endpoint non ancora disponibile).' })
    } catch {
      setStatus({ ok: false, msg: 'JSON non valido. Incolla un bundle STIX 2.1 valido.' })
    } finally {
      setImporting(false)
    }
  }

  const ta = { width: '100%', background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)', padding: '9px 11px', fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text)', outline: 'none', resize: 'vertical' as const, minHeight: 130, lineHeight: 1.6 }

  return (
    <div data-testid="import-export-page" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h1 style={{ marginBottom: 4, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Import / Export</h1>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="cti-card">
          <div className="cti-card-header"><h2 className="cti-card-title">Import STIX 2.1</h2></div>
          <div className="cti-card-body">
            <p style={{ fontSize: '.75rem', color: 'var(--text3)', marginBottom: 10 }}>Incolla un bundle STIX 2.1 JSON per importare IOC, campagne e attori.</p>
            <textarea style={ta} placeholder={'{\n  "type": "bundle",\n  "id": "bundle--...",\n  "objects": []\n}'} value={stixText} onChange={e => setStixText(e.target.value)} />
            {status && (
              <div style={{ marginTop: 8, padding: '8px 11px', borderRadius: 'var(--r-sm)', background: status.ok ? 'rgba(34,197,94,.08)' : 'rgba(244,63,94,.08)', border: `1px solid ${status.ok ? 'rgba(34,197,94,.2)' : 'rgba(244,63,94,.2)'}`, color: status.ok ? 'var(--low)' : 'var(--critical)', fontSize: '.78rem' }}>
                {status.msg}
              </div>
            )}
            <button onClick={importStix} disabled={!stixText.trim() || importing}
              style={{ marginTop: 10, background: 'var(--accent-dim)', border: '1px solid rgba(82,182,255,.25)', color: 'var(--accent)', borderRadius: 'var(--r-sm)', padding: '6px 16px', fontSize: '.8rem', cursor: 'pointer', opacity: !stixText.trim() || importing ? .5 : 1 }}>
              {importing ? 'Import…' : '↑ Importa'}
            </button>
          </div>
        </div>

        <div className="cti-card">
          <div className="cti-card-header"><h2 className="cti-card-title">Export</h2></div>
          <div className="cti-card-body">
            <p style={{ fontSize: '.75rem', color: 'var(--text3)', marginBottom: 12 }}>Esporta i dati della piattaforma in vari formati.</p>
            {[
              { label: 'Case Bundle STIX 2.1', desc: 'Tutti i casi aperti con IOC e relazioni', icon: '📦' },
              { label: 'IOC CSV',              desc: 'Lista indicatori in formato CSV',         icon: '📊' },
              { label: 'Asset Report JSON',    desc: 'Asset e score di rischio per tenant',     icon: '🖥'  },
            ].map(e => (
              <div key={e.label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', background: 'var(--bg3)', borderRadius: 'var(--r-sm)', marginBottom: 7, cursor: 'pointer', border: '1px solid var(--border2)' }}>
                <span style={{ fontSize: '1.1rem' }}>{e.icon}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '.8rem', fontWeight: 500, color: 'var(--text)' }}>{e.label}</div>
                  <div style={{ fontSize: '.69rem', color: 'var(--text3)' }}>{e.desc}</div>
                </div>
                <button style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '3px 10px', fontSize: '.73rem', color: 'var(--text2)', cursor: 'pointer' }}>↓ Export</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
