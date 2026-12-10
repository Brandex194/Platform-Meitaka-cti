import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export function Arsenal() {
  const [search, setSearch] = useState('')

  const { data: stats } = useQuery({ queryKey: ['arsenal-stats'], queryFn: api.arsenal.stats })
  const { data: malware, isLoading } = useQuery({ queryKey: ['arsenal-malware'], queryFn: () => api.arsenal.malware(100) })

  const filtered = (malware ?? []).filter(m =>
    !search || m.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div>
      {/* Stats strip */}
      {stats && (
        <div style={{ display: 'flex', borderRadius: 'var(--r-md)', overflow: 'hidden', border: '1px solid var(--border)', borderTopColor: 'rgba(255,255,255,.10)', marginBottom: 14 }}>
          {[
            { label: 'Famiglie', val: stats.families, color: 'var(--accent)' },
            { label: 'Vittime totali', val: stats.total_victims, color: 'var(--critical)' },
            { label: 'Settori colpiti', val: stats.sectors_hit, color: 'var(--high)' },
          ].map((s, i, arr) => (
            <div key={s.label} style={{ flex: 1, padding: '10px 16px', background: 'var(--bg2)', borderRight: i < arr.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: '1.5rem', fontWeight: 700, color: s.color, lineHeight: 1 }}>{s.val}</span>
              <span style={{ fontSize: '.72rem', color: 'var(--text3)' }}>{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Search */}
      <div style={{ marginBottom: 12 }}>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Cerca famiglia malware…"
          style={{ width: '100%', maxWidth: 360, background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--r-sm)', padding: '6px 12px', color: 'var(--text)', fontSize: '.82rem', outline: 'none' }}
        />
      </div>

      {/* Table */}
      <div style={{ background: 'var(--bg2)', borderRadius: 'var(--r-md)', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 90px 90px 180px 90px', background: 'var(--bg3)', borderBottom: '1px solid var(--border)' }}>
          {['Famiglia', 'Vittime', 'Settori', 'Settori colpiti', 'Ultima attività'].map(h => (
            <div key={h} style={{ padding: '7px 14px', fontSize: '.68rem', fontWeight: 500, color: 'var(--text3)' }}>{h}</div>
          ))}
        </div>

        {isLoading && (
          <div style={{ padding: 24, color: 'var(--text3)', fontSize: '.82rem', fontFamily: 'var(--mono)' }}>Caricamento…</div>
        )}

        {filtered.map((m, idx) => {
          const isLast = idx === filtered.length - 1
          return (
            <div key={m.name} style={{
              display: 'grid', gridTemplateColumns: '2fr 90px 90px 180px 90px',
              borderBottom: isLast ? 'none' : '1px solid var(--border)',
              transition: 'background var(--t-sm)',
            }}
            onMouseOver={e => (e.currentTarget.style.background = 'rgba(255,255,255,.025)')}
            onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
            >
              {/* Name */}
              <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--critical)', flexShrink: 0 }} />
                <span style={{ fontWeight: 600, fontSize: '.84rem', color: 'var(--text)' }}>{m.name}</span>
              </div>
              {/* Victim count */}
              <div style={{ padding: '10px 14px', fontFamily: 'var(--mono)', fontSize: '.84rem', color: 'var(--critical)', fontWeight: 600 }}>{m.victim_count}</div>
              {/* Sector count */}
              <div style={{ padding: '10px 14px', fontFamily: 'var(--mono)', fontSize: '.84rem', color: 'var(--text2)' }}>{m.sectors?.length ?? 0}</div>
              {/* Sectors list */}
              <div style={{ padding: '10px 14px', fontSize: '.68rem', color: 'var(--text3)', display: 'flex', flexWrap: 'wrap', gap: 3 }}>
                {(m.sectors ?? []).slice(0, 3).map(s => (
                  <span key={s} style={{ background: 'var(--bg4)', padding: '1px 5px', borderRadius: 'var(--r-xs)', whiteSpace: 'nowrap' }}>{s}</span>
                ))}
                {(m.sectors ?? []).length > 3 && <span style={{ color: 'var(--text4)', fontSize: '.64rem' }}>+{(m.sectors ?? []).length - 3}</span>}
              </div>
              {/* Last seen */}
              <div style={{ padding: '10px 14px', fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                {m.last_seen ? new Date(m.last_seen).toLocaleDateString('it-IT') : '—'}
              </div>
            </div>
          )
        })}

        {!isLoading && filtered.length === 0 && (
          <div style={{ padding: 32, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: '.82rem', color: 'var(--text3)' }}>
              {search ? 'Nessuna famiglia trovata per questa ricerca.' : 'Nessun dato — il collector ransomware_live non è ancora stato eseguito.'}
            </div>
            {!search && (
              <div style={{ fontSize: '.75rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>
                Vai a <a href="/collectors" style={{ color: 'var(--accent)', textDecoration: 'none' }}>Collectors</a> e avvia <strong style={{ color: 'var(--text3)' }}>ransomware_live</strong> per popolare l'Arsenal.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
