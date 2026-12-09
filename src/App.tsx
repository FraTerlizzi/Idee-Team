import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CalendarClock, ExternalLink, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { leggiIdee } from '@/lib/dati'

// --- database condiviso della pagina su claude.ai (capability "db") ---
type Snap = { id: string; exists: boolean; data(): Record<string, unknown> | undefined }
type DocRef = { set(d: object): Promise<void>; update(d: object): Promise<void>; delete(): Promise<void>; onSnapshot(n: (s: Snap) => void, e: (err: { message: string }) => void): () => void }
type Db = {
  doc(p: string): DocRef
  collection(p: string): { doc(id: string): DocRef; onSnapshot(n: (s: { docs: Snap[] }) => void, e: (err: { message: string }) => void): () => void }
}
declare global { interface Window { claude?: { use(n: string): Promise<unknown> } } }

type Lavoro = { id: string; nome: string; creato: number }
type Attivita = { id: string; progetto: string; titolo: string; scadenza: string; fatto: boolean; creato: number }
type Nota = { id: string; tipo: string; progetto: string; titolo: string; testo: string; data: number }
type Stato = { lavori: Lavoro[]; task: Attivita[]; note: Nota[]; idee: { testo: string; aggiornato: number } | null }

const TIPI: Record<string, string> = { idea: 'Idea', lavoro: 'Descrizione del lavoro', modifica: 'Modifica' }
const SEZIONI = ['terlizzi', 'iodice', 'maria'] as const
type Sezione = (typeof SEZIONI)[number]
const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const testo = (v: unknown) => (typeof v === 'string' ? v : '')

function useDb() {
  const [db, setDb] = useState<Db | null>(null)
  const [s, setS] = useState<Stato>({ lavori: [], task: [], note: [], idee: null })
  const [pronti, setPronti] = useState(0)
  const [avviso, setAvviso] = useState('')
  useEffect(() => {
    let stop: (() => void)[] = []
    const timer = setTimeout(() => setAvviso('I dati tardano ad arrivare. Controlla la connessione e di aver fatto l’accesso a claude.ai.'), 10000)
    const errore = (e: { message: string }) => { clearTimeout(timer); setAvviso('Errore nel leggere i dati: ' + e.message) }
    const arrivato = () => { clearTimeout(timer); setAvviso(''); setPronti((n) => n + 1) }
    ;(window.claude ? window.claude.use('db') : Promise.resolve(null)).then((x) => {
      const d = x as Db | null
      if (!d) { clearTimeout(timer); setAvviso('Per vedere e modificare i dati apri il portale da claude.ai, con l’accesso fatto.'); return }
      setDb(d)
      const col = <T,>(nome: string, chiave: keyof Stato, mappa: (id: string, v: Record<string, unknown>) => T) => {
        let primo = true
        stop.push(d.collection(nome).onSnapshot((q) => {
          setS((p) => ({ ...p, [chiave]: q.docs.map((x) => mappa(x.id, x.data() ?? {})) }))
          if (primo) { primo = false; arrivato() }
        }, errore))
      }
      col('progetti', 'lavori', (id, v): Lavoro => ({ id, nome: testo(v.nome), creato: Number(v.creato) || 0 }))
      col('task', 'task', (id, v): Attivita => ({ id, progetto: testo(v.progetto), titolo: testo(v.titolo), scadenza: testo(v.scadenza), fatto: v.fatto === true, creato: Number(v.creato) || 0 }))
      col('note', 'note', (id, v): Nota => ({ id, tipo: testo(v.tipo) || 'idea', progetto: testo(v.progetto), titolo: testo(v.titolo), testo: testo(v.testo), data: Number(v.data) || 0 }))
      let primo = true
      stop.push(d.doc('idee/elenco').onSnapshot((x) => {
        const v = x.exists ? x.data() ?? {} : null
        setS((p) => ({ ...p, idee: v ? { testo: testo(v.testo), aggiornato: Number(v.aggiornato) || 0 } : null }))
        if (primo) { primo = false; arrivato() }
      }, errore))
    })
    return () => { clearTimeout(timer); stop.forEach((f) => f()); stop = [] }
  }, [])
  // ogni salvataggio passa di qui: un errore diventa un messaggio, non una pagina rotta
  const salva = async (op: (d: Db) => Promise<unknown>) => {
    if (!db) return false
    try { await op(db); return true } catch (e) {
      const m = String((e as { message?: string }).message ?? e)
      toast.error(/invalid_argument/i.test(m) ? 'Non hai il permesso di modificare: chiedi a chi ha condiviso il portale di darti il ruolo Contributor.' : 'Salvataggio non riuscito: ' + m)
      return false
    }
  }
  return { s, pronto: pronti >= 4, avviso, salva, attivo: !!db }
}

function useHash(): [Sezione, (s: string) => void] {
  const leggi = () => { const h = location.hash.slice(1) as Sezione; return SEZIONI.includes(h) ? h : 'terlizzi' }
  const [s, setS] = useState<Sezione>(leggi)
  useEffect(() => { const f = () => setS(leggi()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return [s, (v) => { location.hash = v; setS(v as Sezione) }]
}

// --- date: sempre locali, mai toISOString ---
const oggi = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
const giorno = (s: string) => { const [y, m, d] = s.split('-').map(Number); return y ? new Date(y, m - 1, d) : null }
const fmt = (s: string) => giorno(s)?.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) ?? ''
function stato(a: Attivita): { tono: keyof typeof TONO; testo: string } {
  if (a.fatto) return { tono: 'fatta', testo: 'fatta' }
  const g = giorno(a.scadenza)
  if (!g) return { tono: 'nessuna', testo: 'senza scadenza' }
  const n = Math.round((g.getTime() - oggi().getTime()) / 864e5)
  if (n < 0) return { tono: 'ritardo', testo: `in ritardo di ${-n} g` }
  if (n === 0) return { tono: 'vicina', testo: 'scade oggi' }
  if (n <= 7) return { tono: 'vicina', testo: `tra ${n} g` }
  return { tono: 'nessuna', testo: fmt(a.scadenza) }
}
const TONO = { fatta: 'text-ok', ritardo: 'text-destructive font-semibold', vicina: 'text-amber font-semibold', nessuna: 'text-muted-foreground' }

// --- pezzi comuni ---
const Titolo = ({ t, s, children }: { t: string; s: string; children?: ReactNode }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div><h2 className="text-3xl font-extrabold tracking-tight">{t}</h2><p className="mt-1 max-w-[65ch] text-muted-foreground">{s}</p></div>
    {children}
  </div>
)
const Vuoto = ({ children }: { children: ReactNode }) => <div className="mb-4 rounded-sm border border-dashed p-8 text-center text-muted-foreground">{children}</div>

function Conferma({ titolo, testo: descr, onOk, etichetta }: { titolo: string; testo: string; onOk: () => void; etichetta: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 flex-none text-muted-foreground hover:text-destructive" aria-label={etichetta}><Trash2 className="size-4" /></Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>{titolo}</DialogTitle><DialogDescription>{descr}</DialogDescription></DialogHeader>
        <DialogFooter className="gap-2">
          <DialogClose asChild><Button variant="outline">Annulla</Button></DialogClose>
          <DialogClose asChild><Button variant="destructive" onClick={onOk}>Elimina</Button></DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type Salva = ReturnType<typeof useDb>['salva']

// --- Francesco Terlizzi: lavori e attività ---
function ModificaAttivita({ a, salva }: { a: Attivita; salva: Salva }) {
  const [aperto, setAperto] = useState(false)
  const [t, setT] = useState(a.titolo)
  const [d, setD] = useState(a.scadenza)
  return (
    <Dialog open={aperto} onOpenChange={(o) => { setAperto(o); if (o) { setT(a.titolo); setD(a.scadenza) } }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11 flex-none text-muted-foreground" aria-label={`Modifica ${a.titolo}`}><Pencil className="size-4" /></Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={async (e) => { e.preventDefault(); if (t.trim() && (await salva((db) => db.collection('task').doc(a.id).update({ titolo: t.trim(), scadenza: d })))) setAperto(false) }}>
          <DialogHeader><DialogTitle>Modifica attività</DialogTitle><DialogDescription>Cambia il testo o la scadenza.</DialogDescription></DialogHeader>
          <div className="my-4 grid gap-3">
            <div><Label htmlFor={`t-${a.id}`}>Attività</Label><Input id={`t-${a.id}`} value={t} onChange={(e) => setT(e.target.value)} className="mt-1 h-11 text-base" required /></div>
            <div><Label htmlFor={`d-${a.id}`}>Scadenza</Label><Input id={`d-${a.id}`} type="date" value={d} onChange={(e) => setD(e.target.value)} className="mt-1 h-11 text-base" /></div>
          </div>
          <DialogFooter className="gap-2"><DialogClose asChild><Button type="button" variant="outline">Annulla</Button></DialogClose><Button type="submit">Salva</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function SchedaLavoro({ l, task, nNote, salva }: { l: Lavoro; task: Attivita[]; nNote: number; salva: Salva }) {
  const [t, setT] = useState('')
  const [d, setD] = useState('')
  const fatte = task.filter((a) => a.fatto).length
  const pct = task.length ? Math.round((fatte / task.length) * 100) : 0
  const ritardi = task.filter((a) => stato(a).tono === 'ritardo').length
  const prossima = task.filter((a) => !a.fatto && a.scadenza).sort((a, b) => a.scadenza.localeCompare(b.scadenza))[0]
  const ordinate = [...task].sort((a, b) => Number(a.fatto) - Number(b.fatto) || (a.scadenza || '9').localeCompare(b.scadenza || '9') || a.creato - b.creato)
  const aggiungi = async (e: FormEvent) => {
    e.preventDefault()
    const titolo = t.trim()
    if (titolo && (await salva((db) => db.collection('task').doc(nuovoId()).set({ progetto: l.id, titolo, scadenza: d, fatto: false, creato: Date.now() })))) { setT(''); setD('') }
  }
  return (
    <Card className="rounded-sm border-t-4 border-t-primary">
      <CardHeader className="flex-row items-start justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="pt-2 text-xl">{l.nome}</CardTitle>
        <Conferma etichetta={`Elimina il lavoro ${l.nome}`} titolo={`Eliminare “${l.nome}”?`} testo={`Verranno eliminate anche le sue ${task.length} attività. Non si può annullare.`}
          onOk={() => salva(async (db) => { for (const a of task) await db.collection('task').doc(a.id).delete(); await db.collection('progetti').doc(l.id).delete() })} />
      </CardHeader>
      <CardContent>
        <div className="text-5xl font-extrabold leading-none text-primary tabular-nums">{pct}%</div>
        <Progress value={pct} className="my-3 h-2.5" aria-label={`Avanzamento ${l.nome}`} />
        <p className="text-sm text-muted-foreground">
          {fatte} di {task.length} attività fatte
          {ritardi > 0 && <> · <span className="font-semibold text-destructive">{ritardi} in ritardo</span></>}
          {prossima && <> · prossima scadenza {fmt(prossima.scadenza)}</>}
          {nNote > 0 && <> · <a className="text-primary underline" href="#iodice">{nNote} {nNote === 1 ? 'nota' : 'note'} di Iodice</a></>}
        </p>
        <ul className="mt-3">
          {ordinate.map((a) => {
            const st = stato(a)
            return (
              <li key={a.id} className="flex items-center gap-1 border-t py-1">
                <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3">
                  <Checkbox checked={a.fatto} onCheckedChange={(v) => salva((db) => db.collection('task').doc(a.id).update({ fatto: v === true }))} className="size-5" />
                  <span className={'flex-1 ' + (a.fatto ? 'text-muted-foreground line-through' : '')}>{a.titolo}</span>
                  <span className={'whitespace-nowrap text-sm ' + TONO[st.tono]}>{st.testo}</span>
                </label>
                <ModificaAttivita a={a} salva={salva} />
                <Conferma etichetta={`Elimina ${a.titolo}`} titolo="Eliminare l’attività?" testo={a.titolo} onOk={() => salva((db) => db.collection('task').doc(a.id).delete())} />
              </li>
            )
          })}
        </ul>
        <form onSubmit={aggiungi} className="mt-3 flex flex-wrap gap-2 border-t pt-3">
          <Input value={t} onChange={(e) => setT(e.target.value)} placeholder="Nuova attività" aria-label={`Nuova attività per ${l.nome}`} className="h-11 flex-[1_1_160px] text-base" required />
          <Input type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Scadenza" className="h-11 w-auto flex-[0_1_160px] text-base" />
          <Button type="submit" className="h-11"><Plus className="size-4" /> Aggiungi</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function Lavori({ s, salva }: { s: Stato; salva: Salva }) {
  const [nome, setNome] = useState('')
  const lavori = [...s.lavori].sort((a, b) => a.creato - b.creato)
  return (
    <>
      <Titolo t="Avanzamento dei lavori" s="La percentuale di ogni lavoro è la quota di attività completate. Aggiungi le attività con la scadenza e spuntale quando sono fatte.">
        <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const n = nome.trim(); if (n && (await salva((db) => db.collection('progetti').doc(nuovoId()).set({ nome: n, creato: Date.now() })))) setNome('') }}>
          <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nuovo lavoro" aria-label="Nome del nuovo lavoro" className="h-11 w-56 text-base" required />
          <Button type="submit" className="h-11"><Plus className="size-4" /> Aggiungi lavoro</Button>
        </form>
      </Titolo>
      {!lavori.length && <Vuoto>Nessun lavoro ancora. Aggiungine uno qui sopra.</Vuoto>}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))]">
        {lavori.map((l) => <SchedaLavoro key={l.id} l={l} task={s.task.filter((a) => a.progetto === l.id)} nNote={s.note.filter((n) => n.progetto === l.id).length} salva={salva} />)}
      </div>
    </>
  )
}

// --- Francesco Iodice: note collegate ai lavori ---
const NESSUNO = 'nessuno' // Radix Select non accetta un valore vuoto
function Note({ s, salva }: { s: Stato; salva: Salva }) {
  const vuota = { tipo: 'idea', progetto: NESSUNO, titolo: '', testo: '' }
  const [f, setF] = useState(vuota)
  const [modifico, setModifico] = useState<Nota | null>(null)
  const [filtro, setFiltro] = useState('tutte')
  const titoloRef = useRef<HTMLInputElement>(null)
  const nomeLavoro = (id: string) => s.lavori.find((l) => l.id === id)?.nome
  const lista = s.note.filter((n) => filtro === 'tutte' || (filtro === NESSUNO ? !nomeLavoro(n.progetto) : n.progetto === filtro)).sort((a, b) => b.data - a.data)
  const annulla = () => { setModifico(null); setF(vuota) }
  const invia = async (e: FormEvent) => {
    e.preventDefault()
    if (!f.titolo.trim()) return
    const dati = { tipo: f.tipo, progetto: f.progetto === NESSUNO ? '' : f.progetto, titolo: f.titolo.trim(), testo: f.testo.trim(), data: modifico ? modifico.data : Date.now() }
    if (await salva((db) => db.collection('note').doc(modifico?.id ?? nuovoId()).set(dati))) { toast.success(modifico ? 'Nota aggiornata' : 'Nota salvata'); annulla() }
  }
  return (
    <>
      <Titolo t="Note, idee e modifiche" s="Annota idee, descrivi i lavori e le modifiche fatte, collegandoli ai lavori in corso di Francesco Terlizzi." />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <Card className="rounded-sm lg:sticky lg:top-4">
          <CardHeader className="pb-3"><CardTitle className="text-lg">{modifico ? 'Modifica nota' : 'Nuova nota'}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={invia} className="grid gap-3">
              <div><Label>Tipo</Label>
                <Select value={f.tipo} onValueChange={(v) => setF({ ...f, tipo: v })}>
                  <SelectTrigger className="mt-1 h-11 text-base" aria-label="Tipo di nota"><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(TIPI).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label>Lavoro collegato</Label>
                <Select value={f.progetto} onValueChange={(v) => setF({ ...f, progetto: v })}>
                  <SelectTrigger className="mt-1 h-11 text-base" aria-label="Lavoro collegato"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NESSUNO}>Nessun lavoro in particolare</SelectItem>
                    {s.lavori.map((l) => <SelectItem key={l.id} value={l.id}>{l.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="n-tit">Titolo</Label><Input id="n-tit" ref={titoloRef} value={f.titolo} onChange={(e) => setF({ ...f, titolo: e.target.value })} className="mt-1 h-11 text-base" required /></div>
              <div><Label htmlFor="n-txt">Testo</Label><Textarea id="n-txt" value={f.testo} onChange={(e) => setF({ ...f, testo: e.target.value })} className="mt-1 min-h-32 text-base" /></div>
              <div className="flex gap-2"><Button type="submit" className="h-11">Salva nota</Button>{modifico && <Button type="button" variant="outline" className="h-11" onClick={annulla}>Annulla</Button>}</div>
            </form>
          </CardContent>
        </Card>
        <div>
          <ToggleGroup type="single" value={filtro} onValueChange={(v) => setFiltro(v || 'tutte')} className="mb-4 flex-wrap justify-start" aria-label="Filtra per lavoro">
            {[['tutte', 'Tutte'], ...s.lavori.map((l) => [l.id, l.nome]), [NESSUNO, 'Senza lavoro']].map(([v, t]) => (
              <ToggleGroupItem key={v} value={v} variant="outline" className="h-11 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{t}</ToggleGroupItem>
            ))}
          </ToggleGroup>
          {!lista.length && <Vuoto>Nessuna nota qui. Scrivine una con il modulo.</Vuoto>}
          <div className="grid gap-4">
            {lista.map((n) => (
              <Card key={n.id} className="rounded-sm">
                <CardHeader className="flex-row items-start justify-between gap-2 space-y-0 pb-2">
                  <div>
                    <div className="mb-2 flex flex-wrap gap-2"><Badge>{TIPI[n.tipo] ?? n.tipo}</Badge>{nomeLavoro(n.progetto) && <Badge variant="secondary">{nomeLavoro(n.progetto)}</Badge>}</div>
                    <CardTitle className="text-lg">{n.titolo}</CardTitle>
                  </div>
                  <div className="flex flex-none">
                    <Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label={`Modifica ${n.titolo}`}
                      onClick={() => { setModifico(n); setF({ tipo: n.tipo, progetto: nomeLavoro(n.progetto) ? n.progetto : NESSUNO, titolo: n.titolo, testo: n.testo }); titoloRef.current?.focus() }}><Pencil className="size-4" /></Button>
                    <Conferma etichetta={`Elimina ${n.titolo}`} titolo="Eliminare la nota?" testo={n.titolo} onOk={() => salva((db) => db.collection('note').doc(n.id).delete())} />
                  </div>
                </CardHeader>
                <CardContent>
                  {n.testo && <p className="whitespace-pre-wrap">{n.testo}</p>}
                  {n.data > 0 && <p className="mt-3 text-sm text-muted-foreground">{new Date(n.data).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' })}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}

// --- Maria: idee video ---
const link = (v: string) =>
  /^https:\/\/\S+$/.test(v) ? (
    <a href={v} target="_blank" rel="noopener" className="inline-flex items-center gap-1 break-all text-primary underline">
      {v.replace(/^https:\/\/(www\.)?/, '').slice(0, 48)}… <ExternalLink className="size-3.5 flex-none" />
    </a>
  ) : v

function Idee({ s, salva }: { s: Stato; salva: Salva }) {
  const [q, setQ] = useState('')
  const idee = useMemo(() => leggiIdee(s.idee?.testo ?? ''), [s.idee])
  const lista = useMemo(() => { const t = q.trim().toLowerCase(); return t ? idee.filter((i) => JSON.stringify(i).toLowerCase().includes(t)) : idee }, [idee, q])
  const carica = async (file: File | undefined) => {
    if (!file) return
    const md = await file.text()
    if (!leggiIdee(md).length) { toast.error('Nel file non ho trovato idee: ogni idea deve iniziare con “## Titolo”.'); return }
    if (await salva((db) => db.doc('idee/elenco').set({ testo: md, aggiornato: Date.now() }))) toast.success('Elenco delle idee aggiornato')
  }
  const quando = s.idee?.aggiornato ? ' · aggiornate il ' + new Date(s.idee.aggiornato).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' }) : ''
  return (
    <>
      <Titolo t="Idee per i video" s={`${idee.length} ${idee.length === 1 ? 'idea' : 'idee'} dal file “Idee video.md”, le più recenti in alto${quando}.`} />
      <div className="mb-6 flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-[1_1_240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cerca tra le idee (es. concorsi, ECM)" className="h-11 pl-9 text-base" aria-label="Cerca tra le idee" />
        </div>
      </div>
      {!lista.length && <Vuoto>{idee.length ? 'Nessuna idea trovata.' : 'L’elenco delle idee è ancora vuoto.'}</Vuoto>}
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,380px),1fr))]">
        {lista.map((i, n) => (
          <Card key={n} className="rounded-sm">
            <CardHeader className="pb-3"><CardTitle className="text-lg leading-snug">{i.titolo}</CardTitle></CardHeader>
            <CardContent>
              {i.testo.length > 0 && <p className="mb-3">{i.testo.join(' ')}</p>}
              <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
                {i.campi.map((c, k) => (
                  <div key={k} className="contents">
                    <dt className="text-sm text-muted-foreground sm:pt-0.5">{c.k}</dt>
                    <dd className="mb-1 sm:mb-0">{c.v && link(c.v)}{c.passi.length > 0 && <ol className="list-decimal pl-5">{c.passi.map((p, j) => <li key={j}>{p}</li>)}</ol>}</dd>
                  </div>
                ))}
              </dl>
            </CardContent>
          </Card>
        ))}
      </div>
      <Collapsible className="mt-8">
        <CollapsibleTrigger asChild><Button variant="outline" className="h-11"><Upload className="size-4" /> Aggiorna l’elenco da “Idee video.md”</Button></CollapsibleTrigger>
        <CollapsibleContent>
          <div className="mt-3 rounded-sm border bg-card p-4">
            <p className="mb-3 text-sm text-muted-foreground">Scegli il file aggiornato: l’elenco qui sopra viene sostituito per tutti. Di solito lo aggiorna Claude quando glielo chiedete in chat.</p>
            <Input type="file" accept=".md,.txt,text/markdown,text/plain" aria-label="File Idee video.md" onChange={(e) => { carica(e.target.files?.[0]); e.target.value = '' }} className="h-11 text-base" />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </>
  )
}

export default function App() {
  const { s, pronto, avviso, salva, attivo } = useDb()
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
            <p className="flex items-center gap-2 text-sm opacity-85"><CalendarClock className="size-4" /> {new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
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
        {avviso && <Alert variant={attivo ? 'default' : 'destructive'} className="mb-6"><AlertDescription>{avviso}</AlertDescription></Alert>}
        {attivo && !pronto && !avviso && <p className="text-muted-foreground" role="status">Caricamento dei dati…</p>}
        {attivo && pronto && (
          <>
            <TabsContent value="terlizzi" className="mt-0"><Lavori s={s} salva={salva} /></TabsContent>
            <TabsContent value="iodice" className="mt-0"><Note s={s} salva={salva} /></TabsContent>
            <TabsContent value="maria" className="mt-0"><Idee s={s} salva={salva} /></TabsContent>
          </>
        )}
      </main>
      <Toaster position="bottom-center" richColors />
    </Tabs>
  )
}
