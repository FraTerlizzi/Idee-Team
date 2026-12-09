import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, ExternalLink, Pencil, Search } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { leggiIdee, leggiLavori, leggiNote, stesso, type Attivita, type Idea, type Lavoro, type Nota } from '@/lib/dati'

const REPO = 'https://github.com/FraTerlizzi/Idee-Team'
const modifica = (file: string) => `${REPO}/edit/main/${encodeURI(file)}`
const SEZIONI = ['terlizzi', 'iodice', 'maria'] as const
type Sezione = (typeof SEZIONI)[number]

type Dati = { lavori: Lavoro[]; note: Nota[]; idee: Idea[] }

function useDati() {
  const [dati, setDati] = useState<Dati | null>(null)
  const [errore, setErrore] = useState('')
  useEffect(() => {
    const leggi = (f: string) =>
      fetch(encodeURI(f), { cache: 'no-store' }).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${f}: ${r.status}`))))
    Promise.all([leggi('dati/lavori.md'), leggi('dati/note.md'), leggi('Idee video.md')])
      .then(([l, n, i]) => setDati({ lavori: leggiLavori(l), note: leggiNote(n), idee: leggiIdee(i) }))
      .catch((e) => setErrore(String(e.message || e)))
  }, [])
  return { dati, errore }
}

function useHash(): [Sezione, (s: string) => void] {
  const leggi = () => {
    const h = location.hash.slice(1) as Sezione
    return SEZIONI.includes(h) ? h : 'terlizzi'
  }
  const [s, setS] = useState<Sezione>(leggi)
  useEffect(() => {
    const f = () => setS(leggi())
    addEventListener('hashchange', f)
    return () => removeEventListener('hashchange', f)
  }, [])
  return [s, (v) => (location.hash = v)]
}

const oggi = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
const giorno = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const fmt = (s: string | null) => (s ? giorno(s).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '')

function stato(a: Attivita): { tono: 'fatta' | 'ritardo' | 'vicina' | ''; testo: string } {
  if (a.fatto) return { tono: 'fatta', testo: 'fatta' }
  if (!a.scadenza) return { tono: '', testo: 'senza scadenza' }
  const n = Math.round((giorno(a.scadenza).getTime() - oggi().getTime()) / 864e5)
  if (n < 0) return { tono: 'ritardo', testo: `in ritardo di ${-n} g` }
  if (n === 0) return { tono: 'vicina', testo: 'scade oggi' }
  if (n <= 7) return { tono: 'vicina', testo: `tra ${n} g` }
  return { tono: '', testo: fmt(a.scadenza) }
}
const TONO = { fatta: 'text-ok', ritardo: 'text-destructive font-semibold', vicina: 'text-amber font-semibold', '': 'text-muted-foreground' }

function Istruzioni({ file, children }: { file: string; children: React.ReactNode }) {
  return (
    <Collapsible className="mb-6">
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a href={modifica(file)} target="_blank" rel="noopener"><Pencil className="size-4" /> Modifica su GitHub</a>
        </Button>
        <CollapsibleTrigger asChild><Button variant="outline">Come si scrive</Button></CollapsibleTrigger>
      </div>
      <CollapsibleContent>
        <div className="mt-3 rounded-md border bg-card p-4 text-sm">
          {children}
          <p className="mt-3 text-muted-foreground">Serve un account GitHub con accesso alla repo. Dopo il salvataggio ("Commit changes") il sito si aggiorna da solo in circa un minuto.</p>
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function Lavori({ lavori, note }: Pick<Dati, 'lavori' | 'note'>) {
  return (
    <>
      <Titolo t="Avanzamento dei lavori" s="La percentuale di ogni lavoro è la quota di attività completate. Le attività e le scadenze le decide Francesco Terlizzi." />
      <Istruzioni file="dati/lavori.md">
        <pre className="overflow-x-auto whitespace-pre font-mono text-[13px] leading-6">{`## Sito Tirocinio\n- [x] Pagina di accesso | 01/12/2026\n- [ ] Calendario dei turni | 20/12/2026`}</pre>
        <p className="mt-2">Ogni lavoro inizia con <code>##</code>. Una <code>x</code> tra le parentesi segna l'attività come fatta; dopo la <code>|</code> va la scadenza.</p>
      </Istruzioni>
      {!lavori.length && <Vuoto>Nessun lavoro ancora.</Vuoto>}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr))]">
        {lavori.map((l) => {
          const fatte = l.attivita.filter((a) => a.fatto).length
          const pct = l.attivita.length ? Math.round((fatte / l.attivita.length) * 100) : 0
          const ritardi = l.attivita.filter((a) => stato(a).tono === 'ritardo').length
          const prossima = l.attivita.filter((a) => !a.fatto && a.scadenza).sort((a, b) => a.scadenza!.localeCompare(b.scadenza!))[0]
          const nn = note.filter((n) => stesso(n.lavoro, l.nome)).length
          const ordinate = [...l.attivita].sort((a, b) => Number(a.fatto) - Number(b.fatto) || (a.scadenza ?? '9').localeCompare(b.scadenza ?? '9'))
          return (
            <Card key={l.nome} className="rounded-sm border-t-4 border-t-primary">
              <CardHeader className="pb-2"><CardTitle className="text-xl">{l.nome}</CardTitle></CardHeader>
              <CardContent>
                <div className="text-5xl font-extrabold leading-none text-primary tabular-nums">{pct}%</div>
                <Progress value={pct} className="my-3 h-2.5" aria-label={`Avanzamento ${l.nome}`} />
                <p className="text-sm text-muted-foreground">
                  {fatte} di {l.attivita.length} attività fatte
                  {ritardi > 0 && <> · <span className="font-semibold text-destructive">{ritardi} in ritardo</span></>}
                  {prossima && <> · prossima scadenza {fmt(prossima.scadenza)}</>}
                  {nn > 0 && <> · <a className="text-primary underline" href="#iodice">{nn} {nn === 1 ? 'nota' : 'note'} di Iodice</a></>}
                </p>
                {ordinate.length > 0 ? (
                  <ul className="mt-3">
                    {ordinate.map((a, i) => {
                      const s = stato(a)
                      return (
                        <li key={i} className="flex items-baseline gap-3 border-t py-2">
                          <span aria-hidden className={a.fatto ? 'text-ok' : 'text-muted-foreground'}>{a.fatto ? '✓' : '○'}</span>
                          <span className={'flex-1 ' + (a.fatto ? 'text-muted-foreground line-through' : '')}>{a.titolo}</span>
                          <span className={'whitespace-nowrap text-sm ' + TONO[s.tono]}>{s.testo}</span>
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="mt-3 border-t pt-3 text-sm text-muted-foreground">Nessuna attività: aggiungile con “Modifica su GitHub”.</p>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </>
  )
}

function Note({ lavori, note }: Pick<Dati, 'lavori' | 'note'>) {
  const [filtro, setFiltro] = useState('tutte')
  const lista = note
    .filter((n) => filtro === 'tutte' || (filtro === '' ? !n.lavoro : stesso(n.lavoro, filtro)))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? ''))
  return (
    <>
      <Titolo t="Note, idee e modifiche" s="Francesco Iodice annota idee, descrive i lavori e le modifiche fatte, collegandoli ai lavori in corso." />
      <Istruzioni file="dati/note.md">
        <pre className="overflow-x-auto whitespace-pre font-mono text-[13px] leading-6">{`## Titolo della nota\nTipo: Modifica\nLavoro: Sito Tirocinio\nData: 09/12/2026\n\nTesto libero, anche su più righe.`}</pre>
        <p className="mt-2">Tipo può essere <b>Idea</b>, <b>Descrizione del lavoro</b> o <b>Modifica</b>. Lavoro è il nome di uno dei lavori di Terlizzi, oppure si lascia vuoto.</p>
      </Istruzioni>
      <ToggleGroup type="single" value={filtro} onValueChange={(v) => setFiltro(v ?? 'tutte')} className="mb-4 flex-wrap justify-start" aria-label="Filtra per lavoro">
        {[['tutte', 'Tutte'], ...lavori.map((l) => [l.nome, l.nome]), ['', 'Senza lavoro']].map(([v, t]) => (
          <ToggleGroupItem key={v || 'nessuno'} value={v} variant="outline" className="h-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{t}</ToggleGroupItem>
        ))}
      </ToggleGroup>
      {!lista.length && <Vuoto>Nessuna nota qui.</Vuoto>}
      <div className="grid gap-4 lg:grid-cols-2">
        {lista.map((n, i) => (
          <Card key={i} className="rounded-sm">
            <CardHeader className="pb-2">
              <div className="mb-2 flex flex-wrap gap-2">
                <Badge>{n.tipo}</Badge>
                {n.lavoro && <Badge variant="secondary">{n.lavoro}</Badge>}
              </div>
              <CardTitle className="text-lg">{n.titolo}</CardTitle>
            </CardHeader>
            <CardContent>
              {n.testo && <p className="whitespace-pre-wrap">{n.testo}</p>}
              {n.data && <p className="mt-3 text-sm text-muted-foreground">{fmt(n.data)}</p>}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}

const link = (v: string) =>
  /^https:\/\/\S+$/.test(v) ? (
    <a href={v} target="_blank" rel="noopener" className="inline-flex items-center gap-1 break-all text-primary underline">
      {v.replace(/^https:\/\/(www\.)?/, '').slice(0, 48)}… <ExternalLink className="size-3.5 flex-none" />
    </a>
  ) : v

function Idee({ idee }: Pick<Dati, 'idee'>) {
  const [q, setQ] = useState('')
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? idee.filter((i) => JSON.stringify(i).toLowerCase().includes(t)) : idee
  }, [idee, q])
  return (
    <>
      <Titolo t="Idee per i video" s={`${idee.length} ${idee.length === 1 ? 'idea' : 'idee'} dal file “Idee video.md”, le più recenti in alto. Si aggiornano chiedendolo a Claude.`} />
      <div className="mb-6 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-[1_1_240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca tra le idee (es. concorsi, ECM)" className="h-11 pl-9 text-base" aria-label="Cerca tra le idee" />
        </div>
        <Button variant="outline" asChild className="h-11">
          <a href={`${REPO}/blob/main/${encodeURI('Idee video.md')}`} target="_blank" rel="noopener">Apri il file su GitHub</a>
        </Button>
      </div>
      {!lista.length && <Vuoto>Nessuna idea trovata.</Vuoto>}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))]">
        {lista.map((i) => (
          <Card key={i.titolo} className="rounded-sm">
            <CardHeader className="pb-3"><CardTitle className="text-lg leading-snug">{i.titolo}</CardTitle></CardHeader>
            <CardContent>
              {i.testo.length > 0 && <p className="mb-3">{i.testo.join(' ')}</p>}
              <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
                {i.campi.map((c, k) => (
                  <div key={k} className="contents">
                    <dt className="text-sm text-muted-foreground sm:pt-0.5">{c.k}</dt>
                    <dd className="mb-1 sm:mb-0">
                      {c.v && link(c.v)}
                      {c.passi.length > 0 && <ol className="list-decimal pl-5">{c.passi.map((p, j) => <li key={j}>{p}</li>)}</ol>}
                    </dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  )
}

const Titolo = ({ t, s }: { t: string; s: string }) => (
  <div className="mb-5">
    <h2 className="text-3xl font-extrabold tracking-tight">{t}</h2>
    <p className="mt-1 max-w-[65ch] text-muted-foreground">{s}</p>
  </div>
)
const Vuoto = ({ children }: { children: React.ReactNode }) => (
  <div className="mb-4 rounded-sm border border-dashed p-8 text-center text-muted-foreground">{children}</div>
)

export default function App() {
  const { dati, errore } = useDati()
  const [sez, setSez] = useHash()
  const persone: [Sezione, string, string][] = [
    ['terlizzi', 'Francesco Terlizzi', 'Avanzamento lavori'],
    ['iodice', 'Francesco Iodice', 'Note, idee e modifiche'],
    ['maria', 'Maria', 'Idee video'],
  ]
  return (
    <Tabs value={sez} onValueChange={setSez} className="min-h-screen">
      <header className="bg-band px-[max(5vw,16px)] pt-8 text-white">
        <div className="mx-auto max-w-[1240px]">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-4xl font-extrabold tracking-tight">Idee Team</h1>
              <p className="mt-1 opacity-85">Avanzamento dei lavori, note e idee per i video del team.</p>
            </div>
            {dati && (
              <p className="flex items-center gap-2 text-sm opacity-85">
                <CalendarClock className="size-4" /> {new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}
              </p>
            )}
          </div>
          <TabsList className="mt-6 h-auto flex-wrap justify-start gap-1 rounded-none bg-transparent p-0">
            {persone.map(([v, nome, cosa]) => (
              <TabsTrigger key={v} value={v}
                className="min-h-11 flex-col items-start rounded-b-none rounded-t-md bg-white/10 px-4 py-2.5 text-left text-white data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-none">
                <span className="font-semibold">{nome}</span>
                <span className="text-xs font-normal opacity-80">{cosa}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-[max(5vw,16px)] py-8">
        {errore && <Alert variant="destructive" className="mb-6"><AlertDescription>Non riesco a leggere i dati ({errore}). Riprova tra poco.</AlertDescription></Alert>}
        {!dati && !errore && <p className="text-muted-foreground" role="status">Caricamento dei dati…</p>}
        {dati && (
          <>
            <TabsContent value="terlizzi" className="mt-0"><Lavori lavori={dati.lavori} note={dati.note} /></TabsContent>
            <TabsContent value="iodice" className="mt-0"><Note lavori={dati.lavori} note={dati.note} /></TabsContent>
            <TabsContent value="maria" className="mt-0"><Idee idee={dati.idee} /></TabsContent>
          </>
        )}
      </main>
    </Tabs>
  )
}
