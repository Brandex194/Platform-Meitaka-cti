import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { Card } from '../components/Card'
import { LevelBadge } from '../components/LevelBadge'

const REACH_LABEL: Record<string, string> = {
  internet: 'Internet', dmz: 'DMZ', partner: 'Partner', internal: 'Interno',
}
const CRIT_LABEL: Record<number, string> = { 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4', 5: 'P5' }

export function Assets() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['assets'],
    queryFn: api.assets.list,
  })

  return (
    <div data-testid="assets-page">
      <h1 style={{ marginBottom: 20, fontSize: '1.3rem', fontWeight: 700, color: 'var(--text)' }}>Asset</h1>
      <Card title={`Asset (${data?.length ?? '…'})`} data-testid="card-assets">
        {isLoading && <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Caricamento…</p>}
        {error && <p style={{ color: 'var(--critical)', fontSize: '.82rem' }}>Errore nel caricamento.</p>}
        {data && data.length === 0 && (
          <p style={{ color: 'var(--text3)', fontSize: '.82rem' }}>Nessun asset configurato.</p>
        )}
        {data && data.length > 0 && (
          <ul>
            {data.map(a => (
              <AssetRow key={a.id} id={a.id} name={a.name} reachability={a.reachability} criticality={a.criticality} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function AssetRow({ id, name, reachability, criticality }: { id: string; name: string; reachability: string | null; criticality: number | null }) {
  const { data: score } = useQuery({
    queryKey: ['asset-score', id],
    queryFn: () => api.assets.score(id),
    staleTime: 60_000,
  })

  return (
    <li className="cti-row">
      <div style={{ flex: 1 }}>
        <span style={{ fontWeight: 500, color: 'var(--text)' }}>{name}</span>
        {reachability && (
          <span style={{ marginLeft: 8, fontSize: '.72rem', color: 'var(--text3)' }}>
            {REACH_LABEL[reachability] ?? reachability}
          </span>
        )}
      </div>
      {criticality != null && (
        <span style={{ fontFamily: 'var(--mono)', fontSize: '.72rem', color: 'var(--text3)' }}>
          {CRIT_LABEL[criticality] ?? criticality}
        </span>
      )}
      {score ? (
        <>
          <span style={{ fontFamily: 'var(--mono)', fontSize: '.75rem', color: 'var(--text2)' }}>
            {(score.score * 100).toFixed(0)}<span style={{ color: 'var(--text4)' }}>/100</span>
          </span>
          <LevelBadge level={score.level} />
        </>
      ) : (
        <span style={{ color: 'var(--text4)', fontSize: '.72rem' }}>—</span>
      )}
    </li>
  )
}
