import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { IntelReport } from '../types'

const TLP_COLOR: Record<string, string> = {
  WHITE: 'var(--text3)', GREEN: 'var(--low)', AMBER: 'var(--medium)', RED: 'var(--critical)',
}

export function IntelReports() {
  const [selected, setSelected] = useState<IntelReport | null>(null)

  const { data = [], isLoading } = useQuery({
    queryKey: ['intel-reports'],
    queryFn: api.intelReports.list,
    staleTime: 5 * 60_000,
  })

  return (
    <div data-testid="intel-reports-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Intel Reports</h1>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{data.length} report</span>
        </div>

        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
        {!isLoading && data.length === 0 && (
          <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun report disponibile — avvia i collector per raccogliere dati.</p>
        )}

        {data.map(r => (
          <div key={r.id} className="cti-card" onClick={() => setSelected(selected?.id === r.id ? null : r)}
            style={{ padding: '13px 14px', cursor: 'pointer', borderColor: selected?.id === r.id ? 'var(--accent)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
              <span style={{ fontSize: '.86rem', fontWeight: 600, color: 'var(--text)', flex: 1 }}>{r.title}</span>
              <span className="badge badge-accent">{r.type}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 5 }}>
              <span style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{r.date}</span>
              <span style={{ fontSize: '.67rem', color: TLP_COLOR[r.tlp] ?? 'var(--text3)', fontFamily: 'var(--mono)', background: 'var(--bg4)', padding: '0 5px', borderRadius: 3 }}>TLP:{r.tlp}</span>
            </div>
            <div style={{ fontSize: '.78rem', color: 'var(--text3)', lineHeight: 1.6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
              {r.summary}
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <span className="badge badge-accent">{selected.type}</span>
                <span style={{ fontSize: '.67rem', color: TLP_COLOR[selected.tlp] ?? 'var(--text3)', fontFamily: 'var(--mono)', background: 'var(--bg4)', padding: '0 5px', borderRadius: 3 }}>TLP:{selected.tlp}</span>
              </div>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '4px 0' }}>{selected.title}</h2>
              <div style={{ fontSize: '.71rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>{selected.date}</div>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem', padding: '0 4px' }}>✕</button>
          </div>

          <p style={{ fontSize: '.82rem', color: 'var(--text2)', lineHeight: 1.7, margin: 0 }}>{selected.summary}</p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Confidence', v: `${selected.confidence}%` },
              { l: 'Sistemi affetti', v: selected.affected },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          {selected.iocs.length > 0 && (
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>IOC associati</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {selected.iocs.map(ioc => (
                  <div key={ioc} style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--accent)', background: 'var(--bg3)', padding: '4px 8px', borderRadius: 'var(--r-xs)' }}>{ioc}</div>
                ))}
              </div>
            </div>
          )}

          {selected.mitre.length > 0 && (
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>MITRE ATT&amp;CK</div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {selected.mitre.map(t => (
                  <span key={t} style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', padding: '2px 8px', borderRadius: 'var(--r-xs)', background: 'var(--bg4)', border: '1px solid var(--border2)', color: 'var(--text3)' }}>{t}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
