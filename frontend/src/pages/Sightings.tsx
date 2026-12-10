import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

const TYPE_COLORS: Record<string, string> = {
  ip: 'var(--accent)', domain: 'var(--high)', hash: 'var(--medium)',
  url: 'var(--critical)', email: 'var(--info)',
}

export function Sightings() {
  const [filter, setFilter] = useState<string>('')

  const { data: stats } = useQuery({ queryKey: ['sightings-stats'], queryFn: api.sightings.stats })
  const { data, isLoading } = useQuery({
    queryKey: ['sightings', filter],
    queryFn: () => api.sightings.list(200, filter || undefined),
  })

  const IOC_TYPES = ['ip', 'domain', 'hash', 'url', 'email']

  return (
    <div>
      {/* Stats strip */}
      {stats && (
        <div style={{ display: 'flex', borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--border)', borderTopColor: 'rgba(255,255,255,.10)', marginBottom: 14 }}>
          {[
            { label: 'Avvistamenti totali', val: stats.total, color: 'var(--text)' },
            { label: 'Ultimi 7 giorni', val: stats.last_7d, color: 'var(--accent)' },
            { label: 'Ultime 24 ore', val: stats.last_24h, color: stats.last_24h > 0 ? 'var(--critical)' : 'var(--text3)' },
            { label: 'Fonti', val: stats.sources, color: 'var(--info)' },
          ].map((s, i, arr) => (
            <div key={s.label} style={{ flex: 1, padding: '10px 16px', background: 'var(--bg2)', borderRight: i < arr.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '1.5rem', fontWeight: 700, color: s.color, lineHeight: 1 }}>{s.val}</span>
              <span style={{ fontSize: '.72rem', color: 'var(--text3)' }}>{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Filter pills */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {['', ...IOC_TYPES].map(t => (
          <button key={t || 'all'} onClick={() => setFilter(t)} style={{
            padding: '4px 10px', borderRadius: 'var(--r-sm)', fontSize: '.72rem', fontWeight: 500,
            background: filter === t ? 'var(--accent-dim)' : 'var(--bg3)',
            color: filter === t ? 'var(--accent)' : 'var(--text3)',
            border: `1px solid ${filter === t ? 'rgba(245,158,11,.2)' : 'var(--border)'}`,
            cursor: 'pointer',
          }}>
            {t || 'Tutti'}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={{ background: 'var(--bg2)', borderRadius: 'var(--r-md)', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 160px 80px 140px', background: 'var(--bg3)', borderBottom: '1px solid var(--border)' }}>
          {['Tipo', 'Valore IOC', 'Fonte', 'Confidenza', 'Visto il'].map(h => (
            <div key={h} style={{ padding: '7px 14px', fontSize: '.68rem', fontWeight: 500, color: 'var(--text3)' }}>{h}</div>
          ))}
        </div>

        {isLoading && (
          <div style={{ padding: 24, color: 'var(--text3)', fontFamily: 'var(--mono)', fontSize: '.82rem' }}>Caricamento…</div>
        )}

        {(data ?? []).map((s, idx) => {
          const isLast = idx === (data?.length ?? 0) - 1
          const typeColor = TYPE_COLORS[s.ioc_type] ?? 'var(--text3)'
          return (
            <div key={s.id} style={{
              display: 'grid', gridTemplateColumns: '80px 1fr 160px 80px 140px',
              borderBottom: isLast ? 'none' : '1px solid var(--border)',
            }}
            onMouseOver={e => (e.currentTarget.style.background = 'rgba(255,255,255,.025)')}
            onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
            >
              <div style={{ padding: '9px 14px' }}>
                <span className={`obs-type-pill obs-type-${s.ioc_type}`}>{s.ioc_type}</span>
              </div>
              <div style={{ padding: '9px 14px', fontFamily: 'var(--mono)', fontSize: '.75rem', color: typeColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                {s.value}
              </div>
              <div style={{ padding: '9px 14px', fontSize: '.75rem', color: 'var(--text3)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {s.source ?? '—'}
              </div>
              <div style={{ padding: '9px 14px', fontFamily: 'var(--mono)', fontSize: '.75rem', color: s.confidence != null ? (s.confidence > 0.7 ? 'var(--critical)' : 'var(--medium)') : 'var(--text4)' }}>
                {s.confidence != null ? `${Math.round(s.confidence * 100)}%` : '—'}
              </div>
              <div style={{ padding: '9px 14px', fontSize: '.72rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>
                {new Date(s.retrieved_at).toLocaleDateString('it-IT')}
              </div>
            </div>
          )
        })}

        {!isLoading && (data ?? []).length === 0 && (
          <div style={{ padding: 24, color: 'var(--text4)', fontSize: '.82rem', textAlign: 'center' }}>Nessun avvistamento</div>
        )}
      </div>
    </div>
  )
}
