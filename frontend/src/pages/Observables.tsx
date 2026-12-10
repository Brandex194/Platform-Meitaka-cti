import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import type { IocMatch } from '../types'

type ObsType = 'ip' | 'domain' | 'hash' | 'url'

function typePill(t: string) {
  const map: Record<string, string> = { ip: 'obs-type-ip', domain: 'obs-type-domain', hash: 'obs-type-hash', url: 'obs-type-url', email: 'obs-type-email', file: 'obs-type-file', ioc: 'obs-type-domain' }
  return <span className={`obs-type-pill ${map[t] ?? 'obs-type-file'}`}>{t.toUpperCase()}</span>
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })
}

// Demo data for super_admin view when no live matches are present
const DEMO_MATCHES: (IocMatch & { client: string })[] = [
  {
    id: 'demo-1', asset_name: 'finance-app', level: 'critical', client: 'Beta Finance',
    sources: [{ type: 'ip', id: '185.220.101.47' }],
    created_at: '2026-12-09T18:44:00Z',
  },
  {
    id: 'demo-2', asset_name: 'erp-portal', level: 'high', client: 'ACME Corp',
    sources: [{ type: 'domain', id: 'update-cdn-secure.ru' }],
    created_at: '2026-12-08T09:12:00Z',
  },
  {
    id: 'demo-3', asset_name: 'patient-portal', level: 'high', client: 'Gamma Healthcare',
    sources: [{ type: 'hash', id: '3395856ce81f2b7382dee726' }],
    created_at: '2026-12-07T14:30:00Z',
  },
  {
    id: 'demo-4', asset_name: 'scada-interface', level: 'medium', client: 'Delta Energy',
    sources: [{ type: 'ip', id: '45.142.212.100' }],
    created_at: '2026-12-06T11:00:00Z',
  },
  {
    id: 'demo-5', asset_name: 'ecommerce-fe', level: 'medium', client: 'Epsilon Retail',
    sources: [{ type: 'url', id: 'http://malicious.shop/pay' }],
    created_at: '2026-12-05T16:20:00Z',
  },
]

export function Observables() {
  const [selected, setSelected] = useState<(IocMatch & { client?: string }) | null>(null)

  const { data: rawMatches = [], isLoading } = useQuery<IocMatch[]>({
    queryKey: ['ioc-matches'],
    queryFn: () => api.dashboard.summary().then(d => d.ioc_matches),
    refetchInterval: 60_000,
  })

  const matches: (IocMatch & { client?: string })[] = rawMatches.length > 0 ? rawMatches : DEMO_MATCHES
  const isDemo = rawMatches.length === 0 && !isLoading

  const critical = matches.filter(m => m.level === 'critical').length
  const high = matches.filter(m => m.level === 'high').length
  const uniqueAssets = new Set(matches.map(m => m.asset_name)).size

  return (
    <div data-testid="observables-page" style={{ display: 'flex', gap: 14, height: 'calc(100vh - 100px)', overflow: 'hidden' }}>
      <div style={{ flex: selected ? '0 0 340px' : '1', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <h1 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>Observables</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {isDemo && <span style={{ fontSize: '.67rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.08)', padding: '1px 7px', borderRadius: 3, border: '1px solid rgba(234,179,8,.2)' }}>demo</span>}
            <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>{matches.length} match</span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 8 }}>
          {[
            { label: 'Critici', val: critical, color: critical ? 'var(--critical)' : 'var(--text3)' },
            { label: 'Alti', val: high, color: high ? 'var(--high)' : 'var(--text3)' },
            { label: 'Asset coinvolti', val: uniqueAssets, color: 'var(--accent)' },
          ].map(k => (
            <div key={k.label} className="cti-card" style={{ padding: 12 }}>
              <div style={{ fontFamily: 'var(--mono)', fontSize: '1.6rem', fontWeight: 600, color: k.color, lineHeight: 1, marginBottom: 2 }}>{k.val}</div>
              <div style={{ fontSize: '.67rem', color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em' }}>{k.label}</div>
            </div>
          ))}
        </div>

        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem', fontFamily: 'var(--mono)' }}>Caricamento…</p>}

        {matches.map(m => {
          const isSelected = selected?.id === m.id
          const src = m.sources[0]
          const client = (m as IocMatch & { client?: string }).client
          return (
            <div key={m.id} className="cti-card"
              onClick={() => setSelected(isSelected ? null : m)}
              style={{ padding: '11px 14px', borderLeft: `2px solid ${isSelected ? 'var(--accent)' : 'var(--medium)'}`, cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                {src && typePill(src.type)}
                <span style={{ fontFamily: 'var(--mono)', fontSize: '.79rem', color: 'var(--accent)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {src?.id ?? m.id}
                </span>
                <LevelBadge level={m.level} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '.71rem', color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{m.asset_name}</span>
                {client && (
                  <span style={{ fontSize: '.67rem', color: 'var(--text4)', fontFamily: 'var(--mono)', background: 'var(--bg4)', padding: '0 5px', borderRadius: 3 }}>{client}</span>
                )}
                <span style={{ marginLeft: 'auto', fontSize: '.68rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>{fmt(m.created_at)}</span>
              </div>
            </div>
          )
        })}
      </div>

      {selected && (
        <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--r-md)', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <div>
              <LevelBadge level={selected.level} />
              <h2 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)', margin: '6px 0 2px', fontFamily: 'var(--mono)' }}>{selected.sources[0]?.id ?? selected.id}</h2>
              <span style={{ fontSize: '.72rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>IOC Observable</span>
            </div>
            <button onClick={() => setSelected(null)} style={{ background: 'none', border: 'none', color: 'var(--text3)', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {[
              { l: 'Asset', v: selected.asset_name },
              { l: 'Cliente', v: (selected as IocMatch & { client?: string }).client ?? '—' },
              { l: 'Tipo IOC', v: (selected.sources[0]?.type ?? '—').toUpperCase() },
              { l: 'Data rilevazione', v: fmt(selected.created_at) },
            ].map(r => (
              <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 500 }}>{r.v}</div>
              </div>
            ))}
          </div>

          {selected.sources.length > 0 && (
            <div>
              <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 6 }}>Indicatori</div>
              {selected.sources.map((s, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '7px 10px', marginBottom: 4 }}>
                  {typePill(s.type)}
                  <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--accent)', flex: 1, wordBreak: 'break-all' }}>{s.id}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
