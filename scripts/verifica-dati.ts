// Controllo del parser delle idee: `node scripts/verifica-dati.ts` (Node 22.6+ esegue TypeScript direttamente)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { leggiIdee } from '../src/lib/dati.ts'

const prova = leggiIdee(`# Idee\n<!--\n## Esempio nel commento\n-->\n## Concorso\n- **Rubrica:** Concorsi & lavoro\n- **Scaletta:**\n  1. Uno\n  2. Due\n- **Fonte:** https://esempio.it\nriga libera\n`)
assert.equal(prova.length, 1)
assert.deepEqual(prova[0], {
  titolo: 'Concorso',
  campi: [
    { k: 'Rubrica', v: 'Concorsi & lavoro', passi: [] },
    { k: 'Scaletta', v: '', passi: ['Uno', 'Due'] },
    { k: 'Fonte', v: 'https://esempio.it', passi: [] },
  ],
  testo: ['riga libera'],
})

const vere = leggiIdee(readFileSync(new URL('../Idee video.md', import.meta.url), 'utf8'))
assert.ok(vere.length > 0)
console.log('ok:', vere.length, 'idee')
