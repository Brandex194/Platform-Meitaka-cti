import type { Campaign } from '../types'
import { Card } from '../components/Card'
import { DemoBadge } from '../components/DemoBadge'

export function ActiveCampaigns({ data }: { data: Campaign[] }) {
  return (
    <Card title="Campagne attive" data-testid="card-campaigns">
      {data.length === 0 ? (
        <p style={{ fontSize: '.81rem', color: 'var(--text3)' }}>Nessuna campagna attiva</p>
      ) : (
        <ul>
          {data.map((c, i) => (
            <li key={i} className="cti-row">
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 500, color: 'var(--text)' }}>{c.family ?? '—'}</span>
                <DemoBadge origin={c.origin} />
              </div>
              <span style={{ color: 'var(--text3)', fontSize: '.79rem' }}>
                <strong style={{ color: 'var(--text2)', fontFamily: 'var(--mono)' }}>{c.observations}</strong> osservazioni
              </span>
              <span style={{ fontSize: '.72rem', color: 'var(--text4)', fontFamily: 'var(--mono)' }}>
                {new Date(c.last_seen).toLocaleDateString('it-IT')}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
