// Lettura di "Idee video.md": ogni "## Titolo" è un'idea, righe "- **Chiave:** valore", sottopunti "1. ..." per la scaletta.
// Il parser è tollerante: una riga scritta male viene mostrata come testo, non blocca la pagina.

export type Campo = { k: string; v: string; passi: string[] }
export type Idea = { titolo: string; campi: Campo[]; testo: string[] }

export function leggiIdee(md: string): Idea[] {
  const out: Idea[] = []
  let ultimo: Campo | null = null
  // i commenti <!-- --> (anche su più righe) sono note per chi scrive, non idee
  for (const r of md.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/).map((x) => x.trimEnd())) {
    if (/^##\s+/.test(r)) { out.push({ titolo: r.replace(/^##\s+/, '').trim(), campi: [], testo: [] }); ultimo = null; continue }
    const idea = out[out.length - 1]
    if (!idea || !r.trim()) continue
    const kv = r.match(/^-\s+\*\*(.+?):?\*\*:?\s*(.*)$/)
    const passo = r.match(/^\s+(?:\d+[.)]|-)\s+(.*)$/)
    if (kv) idea.campi.push((ultimo = { k: kv[1].replace(/:$/, ''), v: kv[2], passi: [] }))
    else if (passo && ultimo) ultimo.passi.push(passo[1])
    else idea.testo.push(r.replace(/^-\s+/, ''))
  }
  return out
}
