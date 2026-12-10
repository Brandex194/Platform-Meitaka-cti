import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'

export function Victimology() {
  const [selectedSector, setSelectedSector] = useState<string | null>(null)
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null)

  const { data: sectors } = useQuery({ queryKey: ['victimology-sectors'], queryFn: api.victimology.sectors })
  const { data: victims, isLoading } = useQuery({
    queryKey: ['victimology-victims', selectedSector, selectedGroup],
    queryFn: () => api.victimology.victims(100, selectedSector ?? undefined, selectedGroup ?? undefined),
  })
  const { data: groupMatrix } = useQuery({ queryKey: ['victimology-groups'], queryFn: api.victimology.groups })

  const maxCount = Math.max(...(sectors ?? []).map(s => s.count), 1)

  // Unique groups from matrix
  const groups = [...new Set((groupMatrix ?? []).map(g => g.group_name))].sort()

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 10 }}>
      {/* Left: sector list */}
      <div>
        <div style={{ background: 'var(--bg2)', borderRadius: 'var(--r-md)', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: '.73rem', fontWeight: 500, color: 'var(--text2)' }}>
            Settori target
          </div>
          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {(sectors ?? []).map(s => {
              const pct = (s.count / maxCount) * 100
              const isActive = selectedSector === s.sector
              return (
                <div key={s.sector}
                  onClick={() => setSelectedSector(isActive ? null : s.sector)}
                  style={{
                    padding: '9px 14px', cursor: 'pointer',
                    background: isActive ? 'rgba(245,158,11,.08)' : 'transparent',
                    borderBottom: '1px solid var(--border)',
                    transition: 'background var(--t-sm)',
                  }}
                  onMouseOver={e => { if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,.025)' }}
                  onMouseOut={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: '.79rem', color: isActive ? 'var(--accent)' : 'var(--text2)', fontWeight: isActive ? 600 : 400 }}>{s.sector}</span>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--critical)', fontWeight: 600 }}>{s.count}</span>
                  </div>
                  <div style={{ height: 2, background: 'var(--bg4)', borderRadius: 1 }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: 'var(--critical)', borderRadius: 1, transition: 'width .4s' }} />
                  </div>
                  <div style={{ fontSize: '.63rem', color: 'var(--text4)', marginTop: 3 }}>{s.groups} gruppi</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Group filter */}
        <div style={{ marginTop: 10, background: 'var(--bg2)', borderRadius: 'var(--r-md)', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
          <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: '.73rem', fontWeight: 500, color: 'var(--text2)' }}>
            Filtra per gruppo
          </div>
          <div style={{ maxHeight: 200, overflowY: 'auto' }}>
            {groups.map(g => {
              const isActive = selectedGroup === g
              return (
                <div key={g}
                  onClick={() => setSelectedGroup(isActive ? null : g)}
                  style={{
                    padding: '7px 14px', cursor: 'pointer', fontSize: '.79rem',
                    color: isActive ? 'var(--accent)' : 'var(--text3)',
                    background: isActive ? 'rgba(245,158,11,.08)' : 'transparent',
                    borderBottom: '1px solid var(--border)',
                    transition: 'background var(--t-sm)',
                  }}
                  onMouseOver={e => { if (!isActive) e.currentTarget.style.background = 'rgba(255,255,255,.025)' }}
                  onMouseOut={e => { if (!isActive) e.currentTarget.style.background = 'transparent' }}
                >
                  {g}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Right: victim list */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: '.82rem', color: 'var(--text3)' }}>
            {victims?.length ?? 0} vittime
            {selectedSector && <span style={{ color: 'var(--accent)', marginLeft: 6 }}>· {selectedSector}</span>}
            {selectedGroup && <span style={{ color: 'var(--high)', marginLeft: 6 }}>· {selectedGroup}</span>}
          </div>
          {(selectedSector || selectedGroup) && (
            <button onClick={() => { setSelectedSector(null); setSelectedGroup(null) }}
              style={{ fontSize: '.72rem', color: 'var(--text4)', background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--r-xs)', padding: '3px 8px', cursor: 'pointer' }}>
              Reset filtri
            </button>
          )}
        </div>

        <div style={{ background: 'var(--bg2)', borderRadius: 'var(--r-md)', boxShadow: 'var(--shadow)', overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 160px 160px 100px', background: 'var(--bg3)', borderBottom: '1px solid var(--border)' }}>
            {['Vittima', 'Settore', 'Gruppo', 'Data'].map(h => (
              <div key={h} style={{ padding: '7px 14px', fontSize: '.68rem', fontWeight: 500, color: 'var(--text3)' }}>{h}</div>
            ))}
          </div>

          {isLoading && <div style={{ padding: 24, color: 'var(--text3)', fontFamily: 'var(--mono)', fontSize: '.82rem' }}>Caricamento…</div>}

          <div style={{ maxHeight: 'calc(100vh - 220px)', overflowY: 'auto' }}>
            {(victims ?? []).map((v, idx) => (
              <div key={idx} style={{
                display: 'grid', gridTemplateColumns: '2fr 160px 160px 100px',
                borderBottom: '1px solid var(--border)',
                transition: 'background var(--t-sm)',
              }}
              onMouseOver={e => (e.currentTarget.style.background = 'rgba(255,255,255,.025)')}
              onMouseOut={e => (e.currentTarget.style.background = 'transparent')}
              >
                <div style={{ padding: '9px 14px', fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>
                  {v.victim_name ?? '—'}
                </div>
                <div style={{ padding: '9px 14px', fontSize: '.75rem', color: 'var(--text3)' }}>
                  {v.victim_sector ?? '—'}
                </div>
                <div style={{ padding: '9px 14px', fontSize: '.75rem', color: 'var(--high)', fontWeight: 500 }}>
                  {v.group_name ?? '—'}
                </div>
                <div style={{ padding: '9px 14px', fontSize: '.72rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>
                  {v.published_at ? new Date(v.published_at).toLocaleDateString('it-IT') : '—'}
                </div>
              </div>
            ))}
            {!isLoading && (victims ?? []).length === 0 && (
              <div style={{ padding: 24, color: 'var(--text4)', fontSize: '.82rem', textAlign: 'center' }}>Nessuna vittima</div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
