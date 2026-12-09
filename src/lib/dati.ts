// Lettura dei file Markdown che il team modifica su GitHub (dati/lavori.md, dati/note.md, Idee video.md).
// I parser sono tolleranti: una riga scritta male viene ignorata, non blocca il sito.

export type Attivita = { titolo: string; fatto: boolean; scadenza: string | null }
export type Lavoro = { nome: string; attivita: Attivita[] }
export type Nota = { titolo: string; tipo: string; lavoro: string; data: string | null; testo: string }
export type Campo = { k: string; v: string; passi: string[] }
export type Idea = { titolo: string; campi: Campo[]; testo: string[] }

const sezioni = (md: string) => {
  const out: { titolo: string; righe: string[] }[] = []
  // i commenti <!-- --> (anche su più righe) contengono istruzioni ed esempi: non sono dati
  for (const riga of md.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    if (/^##\s+/.test(riga)) out.push({ titolo: riga.replace(/^##\s+/, '').trim(), righe: [] })
    else if (out.length) out[out.length - 1].righe.push(riga.trimEnd())
  }
  return out
}

// accetta 2026-12-20 oppure 20/12/2026 (anche 20-12-2026 o 20.12.26); restituisce AAAA-MM-GG
export function data(s: string): string | null {
  const t = s.trim()
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/)
  if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return null
}

export function leggiLavori(md: string): Lavoro[] {
  return sezioni(md).map(({ titolo, righe }) => ({
    nome: titolo,
    attivita: righe.flatMap((r) => {
      const m = r.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/)
      if (!m) return []
      const [testo, quando = ''] = m[2].split('|').map((x) => x.trim())
      return [{ titolo: testo, fatto: m[1] !== ' ', scadenza: data(quando) }]
    }),
  }))
}

export function leggiNote(md: string): Nota[] {
  return sezioni(md).map(({ titolo, righe }) => {
    const n: Nota = { titolo, tipo: 'Idea', lavoro: '', data: null, testo: '' }
    const resto: string[] = []
    for (const r of righe) {
      const m = r.match(/^\s*(?:[-*]\s+)?(?:\*\*)?(tipo|lavoro|data)(?:\*\*)?\s*:\s*(?:\*\*)?\s*(.*)$/i)
      if (m && !resto.some((x) => x.trim())) {
        const k = m[1].toLowerCase(), v = m[2].trim()
        if (k === 'tipo') n.tipo = v || n.tipo
        else if (k === 'lavoro') n.lavoro = v
        else n.data = data(v)
      } else resto.push(r)
    }
    n.testo = resto.join('\n').trim()
    return n
  })
}

export function leggiIdee(md: string): Idea[] {
  return sezioni(md).map(({ titolo, righe }) => {
    const idea: Idea = { titolo, campi: [], testo: [] }
    let ultimo: Campo | null = null
    for (const r of righe) {
      if (!r.trim()) continue
      const kv = r.match(/^-\s+\*\*(.+?):?\*\*:?\s*(.*)$/)
      const passo = r.match(/^\s+(?:\d+[.)]|-)\s+(.*)$/)
      if (kv) idea.campi.push((ultimo = { k: kv[1].replace(/:$/, ''), v: kv[2], passi: [] }))
      else if (passo && ultimo) ultimo.passi.push(passo[1])
      else idea.testo.push(r.replace(/^-\s+/, ''))
    }
    return idea
  })
}

// confronto per nome lavoro senza badare a maiuscole e spazi
export const stesso = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
