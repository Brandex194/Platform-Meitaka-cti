import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../lib/api'
import { LevelBadge } from '../components/LevelBadge'
import type { Case, Level, SlaState } from '../types'

const SLA_STYLES: Record<SlaState, { bg: string; color: string }> = {
  ok:            { bg: 'rgba(34,197,94,.1)',  color: 'var(--low)'      },
  expiring_soon: { bg: 'rgba(234,179,8,.1)',  color: 'var(--medium)'   },
  breach:        { bg: 'rgba(244,63,94,.1)',  color: 'var(--critical)' },
}
const SLA_LABELS: Record<SlaState, string> = { ok: 'OK', expiring_soon: 'In scadenza', breach: 'Violato' }

function SlaBadge({ state }: { state: SlaState }) {
  const s = SLA_STYLES[state]
  return <span style={{ background: s.bg, color: s.color, fontSize: '.68rem', padding: '2px 7px', borderRadius: 'var(--r-sm)', fontFamily: 'var(--mono)' }}>SLA {SLA_LABELS[state]}</span>
}

const STATUS_FILTERS = ['all', 'open', 'in_progress', 'resolved', 'closed'] as const
const STATUS_LABELS: Record<string, string> = { all: 'Tutti', open: 'Aperto', in_progress: 'In Analisi', resolved: 'Risolto', closed: 'Chiuso' }

const LEVEL_COLOR: Record<string, string> = { critical: 'var(--critical)', high: 'var(--high)', medium: 'var(--medium)', low: 'var(--low)' }

// GRC demo cases correlated to known clients
const DEMO_CASES: Case[] = [
  {
    id: 'demo-1', tenant_id: 'beta-finance',
    title: 'Incidente Ransomware LockBit 3.0 — Beta Finance',
    status: 'in_progress', level: 'critical',
    description: 'Rilevato tentativo di cifratura file su finance-app.betafinance.it. Il payload LockBit 3.0 è stato parzialmente eseguito prima dell\'isolamento. Potenziale esfiltrazione: 180.000 record clienti finanziari. EDR attivo. Obbligo notifica ACN entro 72h ai sensi NIS2 art.23. Coinvolti: IT Security, Legal, DPO.',
    assignee_id: null,
    created_at: '2026-12-09T18:44:00Z', updated_at: '2026-12-09T22:00:00Z',
    closed_at: null, deadline_at: '2026-12-12T18:44:00Z',
    sla_state: 'breach', hours_remaining: -4,
  },
  {
    id: 'demo-2', tenant_id: 'acme-corp',
    title: 'Phishing Campaign Mirata — ACME Corp ERP',
    status: 'open', level: 'high',
    description: 'Campagna spear-phishing rivolta a 12 dipendenti ACME Corp con accesso all\'ERP SAP. 2 credenziali compromesse. Vettore: email contraffatta da indirizzo fornitori. MFA non abilitato su erp-portal. Raccomandato reset credenziali e abilitazione MFA immediata.',
    assignee_id: null,
    created_at: '2026-12-08T09:12:00Z', updated_at: '2026-12-08T14:30:00Z',
    closed_at: null, deadline_at: '2026-12-11T09:12:00Z',
    sla_state: 'expiring_soon', hours_remaining: 7,
  },
  {
    id: 'demo-3', tenant_id: 'gamma-healthcare',
    title: 'Tentativo Esfiltrazione Dati — Gamma Healthcare',
    status: 'in_progress', level: 'critical',
    description: 'APT28 ha tentato esfiltrazione dati dal patient-portal di Gamma Healthcare. Rilevata connessione verso C2 su rete TOR da workstation reparto radiologia. Dati potenzialmente esposti: cartelle cliniche di 42.000 pazienti. Avviata procedura di IR. Notifica Garante Privacy ex art.33 GDPR entro 72h obbligatoria.',
    assignee_id: null,
    created_at: '2026-12-07T14:30:00Z', updated_at: '2026-12-08T08:00:00Z',
    closed_at: null, deadline_at: '2026-12-14T14:30:00Z',
    sla_state: 'ok', hours_remaining: 72,
  },
  {
    id: 'demo-4', tenant_id: 'delta-energy',
    title: 'Accesso Non Autorizzato SCADA — Delta Energy',
    status: 'open', level: 'critical',
    description: 'Rilevato accesso anomalo all\'interfaccia SCADA di Delta Energy da IP esterno (45.142.212.100 — TOR exit node). L\'account operatore OT è stato bloccato. Sistema ICS isolato. CISA advisory AA22-321A applicabile. Notifica ANSSI e CSIRT richiesta entro 4h per infrastruttura critica (NIS2 Directive). Pericolo potenziale: interruzione fornitura energia regione Nord.',
    assignee_id: null,
    created_at: '2026-12-06T11:00:00Z', updated_at: '2026-12-06T12:30:00Z',
    closed_at: null, deadline_at: '2026-12-09T11:00:00Z',
    sla_state: 'breach', hours_remaining: -65,
  },
  {
    id: 'demo-5', tenant_id: 'epsilon-retail',
    title: 'Supply Chain Compromise — Epsilon Retail Plugin',
    status: 'resolved', level: 'medium',
    description: 'Plugin e-commerce di terze parte compromesso nel supply chain. Il componente "PaymentHelper v2.1.4" conteneva codice malevolo che reindirizzava transazioni verso endpoint fraudolento. Circa 320 transazioni potenzialmente esposte. Plugin rimosso e sostituito con versione 2.1.6 certificata. Comunicazione clienti effettuata.',
    assignee_id: null,
    created_at: '2026-12-05T16:20:00Z', updated_at: '2026-12-07T10:00:00Z',
    closed_at: '2026-12-07T10:00:00Z', deadline_at: '2026-12-08T16:20:00Z',
    sla_state: 'ok', hours_remaining: 0,
  },
]

// Per-case demo timeline events
const DEMO_TIMELINE: Record<string, Array<{ time: string; text: string; dot: string }>> = {
  'demo-1': [
    { time: '2026-12-09T18:44:00Z', text: 'Case creato — rilevamento iniziale da EDR alert', dot: 'var(--accent)' },
    { time: '2026-12-09T19:15:00Z', text: 'Isolamento host finance-app completato. LockBit arrestato al 23% cifratura.', dot: 'var(--high)' },
    { time: '2026-12-09T20:00:00Z', text: 'Forensics avviato. Dump memoria e log raccolti.', dot: 'var(--medium)' },
    { time: '2026-12-09T22:00:00Z', text: 'IOC 185.220.101.47 aggiunto alla blocklist perimetrale.', dot: 'var(--low)' },
  ],
  'demo-2': [
    { time: '2026-12-08T09:12:00Z', text: 'Case creato — segnalazione da mail gateway filter', dot: 'var(--accent)' },
    { time: '2026-12-08T10:00:00Z', text: 'Reset credenziali 2 account compromessi effettuato.', dot: 'var(--medium)' },
    { time: '2026-12-08T14:30:00Z', text: 'Blocco dominio mittente (acme-suppliers.fake.com). Avviata formazione utenti.', dot: 'var(--low)' },
  ],
  'demo-3': [
    { time: '2026-12-07T14:30:00Z', text: 'Case creato — anomalia rilevata da SIEM', dot: 'var(--accent)' },
    { time: '2026-12-07T15:00:00Z', text: 'Workstation reparto radiologia isolata dalla rete.', dot: 'var(--high)' },
    { time: '2026-12-07T16:30:00Z', text: 'DPO notificato. Avviata procedura GDPR art.33 (notifica Garante entro 72h).', dot: 'var(--critical)' },
    { time: '2026-12-08T08:00:00Z', text: 'Analisi iniziale: nessuna cifratura. Solo tentativo di esfiltrazione.', dot: 'var(--medium)' },
  ],
  'demo-4': [
    { time: '2026-12-06T11:00:00Z', text: 'Case creato — accesso anomalo rilevato da IDS perimetrale', dot: 'var(--accent)' },
    { time: '2026-12-06T11:15:00Z', text: 'Sistema ICS isolato dalla rete aziendale. Operazioni manuali attivate.', dot: 'var(--critical)' },
    { time: '2026-12-06T11:45:00Z', text: 'CSIRT e ANSSI notificati. Apertura incident CISA coordinamento.', dot: 'var(--high)' },
    { time: '2026-12-06T12:30:00Z', text: 'IP 45.142.212.100 bloccato su firewall perimetrale. Analisi log SCADA avviata.', dot: 'var(--medium)' },
  ],
  'demo-5': [
    { time: '2026-12-05T16:20:00Z', text: 'Case creato — anomalia transazioni rilevata da monitoring pagamenti', dot: 'var(--accent)' },
    { time: '2026-12-05T17:30:00Z', text: 'Plugin PaymentHelper v2.1.4 identificato come vettore. Rimosso immediatamente.', dot: 'var(--high)' },
    { time: '2026-12-06T09:00:00Z', text: 'Versione certificata 2.1.6 installata. Regressione test superata.', dot: 'var(--medium)' },
    { time: '2026-12-07T10:00:00Z', text: 'Comunicazione clienti completata. 320 transazioni verificate. Case chiuso.', dot: 'var(--low)' },
  ],
}

const CLIENT_NAMES: Record<string, string> = {
  'beta-finance': 'Beta Finance', 'acme-corp': 'ACME Corp',
  'gamma-healthcare': 'Gamma Healthcare', 'delta-energy': 'Delta Energy', 'epsilon-retail': 'Epsilon Retail',
}

export function Cases() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState<string>('all')
  const [selected, setSelected] = useState<Case | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ title: '', level: 'medium' as Level, description: '' })
  const [note, setNote] = useState('')

  const { data: cases = [], isError } = useQuery({
    queryKey: ['cases', filter],
    queryFn: () => api.cases.list(filter === 'all' ? undefined : filter),
    refetchInterval: 60_000,
  })

  const isDemo = cases.length === 0

  const displayCases = isDemo
    ? DEMO_CASES.filter(c => filter === 'all' || c.status === filter)
    : cases

  const createMutation = useMutation({
    mutationFn: () => api.cases.create(form),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['cases'] })
      setCreating(false)
      setForm({ title: '', level: 'medium', description: '' })
      setSelected(c)
    },
  })

  const statusMutation = useMutation({
    mutationFn: (status: string) => api.cases.update(selected!.id, { status: status as Case['status'] }),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ['cases'] }); setSelected(c) },
  })

  const noteMutation = useMutation({
    mutationFn: () => api.cases.addNote(selected!.id, note),
    onSuccess: () => { setNote(''); qc.invalidateQueries({ queryKey: ['cases'] }) },
  })

  const inp = { background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', color: 'var(--text)', padding: '5px 10px', fontSize: '.8rem', outline: 'none' }
  const btn = { background: 'var(--accent2)', color: '#fff', border: 'none', borderRadius: 'var(--r-xs)', padding: '5px 14px', fontSize: '.8rem', cursor: 'pointer' }

  const isSelectedDemo = selected?.id.startsWith('demo-') ?? false

  if (isError) {
    return <p style={{ color: 'var(--critical)', padding: 24 }}>Errore nel caricamento dei case.</p>
  }

  const timeline = selected
    ? (isSelectedDemo ? (DEMO_TIMELINE[selected.id] ?? []) : [
        { time: selected.created_at, text: 'Case creato', dot: 'var(--accent)' },
        ...(selected.closed_at ? [{ time: selected.closed_at, text: 'Case chiuso', dot: 'var(--low)' }] : []),
      ])
    : []

  return (
    <div data-testid="cases-page" style={{ display: 'flex', height: 'calc(100vh - 100px)', overflow: 'hidden', gap: 0 }}>

      {/* LEFT: Case list */}
      <div style={{ width: 300, flexShrink: 0, borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', background: 'var(--bg2)', overflow: 'hidden' }}>
        <div style={{ padding: '10px 11px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <span style={{ flex: 1, fontWeight: 600, color: 'var(--text)', fontSize: '.84rem' }}>Cases</span>
          {isDemo && <span style={{ fontSize: '.62rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.08)', padding: '1px 6px', borderRadius: 3, border: '1px solid rgba(234,179,8,.2)' }}>demo</span>}
          <button onClick={() => { setCreating(c => !c); setSelected(null) }} style={{ ...btn, padding: '3px 10px', fontSize: '.75rem' }}>+ Nuovo</button>
        </div>

        <div style={{ padding: '7px 8px', borderBottom: '1px solid var(--border)', display: 'flex', gap: 3, flexWrap: 'wrap', flexShrink: 0 }}>
          {STATUS_FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{ background: filter === f ? 'var(--accent-dim)' : 'var(--bg3)', border: `1px solid ${filter === f ? 'rgba(82,182,255,.28)' : 'var(--border2)'}`, borderRadius: 'var(--r-xs)', padding: '2px 7px', fontSize: '.7rem', color: filter === f ? 'var(--accent)' : 'var(--text3)', cursor: 'pointer' }}>
              {STATUS_LABELS[f]}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 7 }}>
          {creating && (
            <div style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 'var(--r-sm)', padding: '10px 11px', marginBottom: 8 }}>
              <div style={{ fontSize: '.72rem', fontWeight: 600, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 7 }}>Nuovo case</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <input style={{ ...inp, width: '100%' }} placeholder="Titolo *" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} data-testid="case-title-input" />
                <select style={inp} value={form.level} onChange={e => setForm(f => ({ ...f, level: e.target.value as Level }))}>
                  {(['critical', 'high', 'medium', 'low'] as Level[]).map(l => <option key={l} value={l}>{l}</option>)}
                </select>
                <textarea style={{ ...inp, width: '100%', resize: 'vertical' }} placeholder="Descrizione" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                <div style={{ display: 'flex', gap: 5 }}>
                  <button onClick={() => createMutation.mutate()} disabled={!form.title || createMutation.isPending} style={{ ...btn, opacity: !form.title ? .5 : 1, flex: 1 }} data-testid="submit-case-btn">Crea</button>
                  <button onClick={() => setCreating(false)} style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '5px 10px', fontSize: '.75rem', cursor: 'pointer', color: 'var(--text3)' }}>Annulla</button>
                </div>
              </div>
            </div>
          )}

          {displayCases.length === 0 && !creating && (
            <p style={{ color: 'var(--text3)', fontSize: '.8rem', padding: '8px 4px' }} data-testid="cases-empty">Nessun case.</p>
          )}

          {displayCases.map((c: Case) => {
            const clientName = isDemo ? CLIENT_NAMES[c.tenant_id] : undefined
            return (
              <div key={c.id} onClick={() => { setSelected(c); setCreating(false) }}
                style={{ padding: '9px 10px', borderRadius: 'var(--r-sm)', marginBottom: 4, cursor: 'pointer', border: `1px solid ${selected?.id === c.id ? 'rgba(82,182,255,.25)' : 'transparent'}`, background: selected?.id === c.id ? 'var(--accent-dim)' : 'transparent', borderLeft: `2px solid ${c.level ? LEVEL_COLOR[c.level] : 'transparent'}` }}
                data-testid="case-link">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                  {c.level && <LevelBadge level={c.level} />}
                  <SlaBadge state={c.sla_state} />
                </div>
                <div style={{ fontWeight: 500, color: 'var(--text)', fontSize: '.82rem', marginBottom: 2, lineHeight: 1.3 }}>{c.title}</div>
                <div style={{ fontSize: '.69rem', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>
                  {c.status} · {new Date(c.created_at).toLocaleDateString('it-IT')}
                  {clientName && <span style={{ marginLeft: 5, color: 'var(--accent)', opacity: .7 }}>· {clientName}</span>}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* RIGHT: Investigation workspace */}
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {!selected ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text3)' }}>
            <svg width="48" height="48" viewBox="0 0 16 16" fill="none" stroke="rgba(82,182,255,.2)" strokeWidth=".8">
              <rect x="2" y="2" width="12" height="13" rx="1"/><line x1="5" y1="6" x2="11" y2="6"/><line x1="5" y1="9" x2="9" y2="9"/><line x1="5" y1="12" x2="7" y2="12"/>
            </svg>
            <div style={{ fontSize: '.85rem', fontWeight: 500 }}>Seleziona un caso per investigare</div>
            <div style={{ fontSize: '.75rem', color: 'var(--text4)' }}>o crea un nuovo caso con "+ Nuovo"</div>
          </div>
        ) : (
          <>
            {/* Case header */}
            <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', background: 'var(--bg2)', flexShrink: 0 }}>
              {isSelectedDemo && (
                <div style={{ marginBottom: 8, fontSize: '.68rem', color: 'var(--medium)', fontFamily: 'var(--mono)', background: 'rgba(234,179,8,.06)', padding: '4px 9px', borderRadius: 'var(--r-xs)', border: '1px solid rgba(234,179,8,.2)', display: 'inline-block' }}>
                  ⚠ Dati dimostrativi — crea un caso reale con "+ Nuovo"
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: selected.level ? LEVEL_COLOR[selected.level] : 'var(--text4)', flexShrink: 0 }} />
                <span style={{ fontSize: '.92rem', fontWeight: 700, color: 'var(--text)', flex: 1 }}>{selected.title}</span>
                {selected.level && <LevelBadge level={selected.level} />}
                <span style={{ fontSize: '.68rem', fontFamily: 'var(--mono)', padding: '2px 7px', borderRadius: 3, background: 'var(--bg4)', color: 'var(--text3)' }}>{selected.status}</span>
                <SlaBadge state={selected.sla_state} />
              </div>
              <div style={{ fontSize: '.71rem', color: 'var(--text4)', fontFamily: 'var(--mono)', marginBottom: 8 }}>
                ID: {selected.id.slice(0, 8)} · Creato: {new Date(selected.created_at).toLocaleString('it-IT')}
                {isSelectedDemo && CLIENT_NAMES[selected.tenant_id] && (
                  <span style={{ marginLeft: 8, color: 'var(--accent)', opacity: .7 }}>Cliente: {CLIENT_NAMES[selected.tenant_id]}</span>
                )}
              </div>
              {/* Status actions — disabled for demo */}
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {(['open','in_progress','resolved','closed'] as Case['status'][]).filter(s => s !== selected.status).map(s => (
                  <button key={s} onClick={() => !isSelectedDemo && statusMutation.mutate(s)} disabled={isSelectedDemo || statusMutation.isPending}
                    style={{ background: 'none', border: '1px solid var(--border2)', borderRadius: 'var(--r-xs)', padding: '3px 10px', fontSize: '.72rem', color: isSelectedDemo ? 'var(--text4)' : 'var(--text2)', cursor: isSelectedDemo ? 'not-allowed' : 'pointer', opacity: isSelectedDemo ? .4 : 1 }}>
                    → {STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            {/* Workspace */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '14px 18px' }}>
              {selected.description && (
                <div style={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--accent)', borderRadius: 'var(--r-sm)', padding: '10px 13px', fontSize: '.82rem', color: 'var(--text2)', lineHeight: 1.65, marginBottom: 14 }}>
                  {selected.description}
                </div>
              )}

              {/* GRC: compliance meta */}
              {isSelectedDemo && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 14 }}>
                  {[
                    { l: 'Priorità', v: selected.level?.toUpperCase() ?? '—' },
                    { l: 'SLA state', v: SLA_LABELS[selected.sla_state] },
                    { l: 'Ore rimanenti', v: selected.hours_remaining != null ? (selected.hours_remaining > 0 ? `+${selected.hours_remaining}h` : `${selected.hours_remaining}h`) : '—' },
                  ].map(r => (
                    <div key={r.l} style={{ background: 'var(--bg3)', borderRadius: 'var(--r-sm)', padding: '8px 10px' }}>
                      <div style={{ fontSize: '.63rem', color: 'var(--text4)', fontFamily: 'var(--mono)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 3 }}>{r.l}</div>
                      <div style={{ fontSize: '.82rem', color: 'var(--text)', fontWeight: 600 }}>{r.v}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Note — disabled for demo */}
              <div className="cti-card" style={{ marginBottom: 12 }}>
                <div className="cti-card-header"><h2 className="cti-card-title">Aggiungi nota</h2></div>
                <div className="cti-card-body">
                  <textarea
                    value={note} onChange={e => setNote(e.target.value)}
                    placeholder={isSelectedDemo ? 'Disponibile solo su case reali…' : 'Scrivi una nota investigativa… (Markdown supportato)'}
                    rows={3} disabled={isSelectedDemo}
                    style={{ ...inp, width: '100%', resize: 'vertical', fontFamily: 'var(--mono)', fontSize: '.79rem', opacity: isSelectedDemo ? .4 : 1, cursor: isSelectedDemo ? 'not-allowed' : 'text' }}
                  />
                  <button onClick={() => noteMutation.mutate()} disabled={isSelectedDemo || !note.trim() || noteMutation.isPending}
                    style={{ ...btn, marginTop: 8, opacity: isSelectedDemo || !note.trim() ? .5 : 1 }}>
                    {noteMutation.isPending ? 'Salvataggio…' : 'Aggiungi nota'}
                  </button>
                </div>
              </div>

              {/* Timeline */}
              <div className="cti-card">
                <div className="cti-card-header"><h2 className="cti-card-title">Timeline</h2></div>
                <div className="cti-card-body">
                  <div style={{ position: 'relative', paddingLeft: 20 }}>
                    <div style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 1, background: 'var(--border2)' }} />
                    {timeline.map((e, i) => (
                      <div key={i} style={{ position: 'relative', marginBottom: 10 }}>
                        <span style={{ position: 'absolute', left: -17, top: 5, width: 9, height: 9, borderRadius: '50%', border: '2px solid var(--bg2)', background: e.dot, flexShrink: 0 }} />
                        <div style={{ fontSize: '.63rem', fontFamily: 'var(--mono)', color: 'var(--text4)', marginBottom: 1 }}>{new Date(e.time).toLocaleString('it-IT')}</div>
                        <div style={{ fontSize: '.79rem', color: 'var(--text2)', lineHeight: 1.6 }}>{e.text}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
