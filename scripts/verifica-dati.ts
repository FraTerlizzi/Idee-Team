// Controllo dei parser: `node scripts/verifica-dati.ts` (Node 22.6+ esegue TypeScript direttamente)
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { data, leggiIdee, leggiLavori, leggiNote } from '../src/lib/dati.ts'

assert.equal(data('2026-12-20'), '2026-12-20')
assert.equal(data('20/12/2026'), '2026-12-20')
assert.equal(data('5.1.27'), '2027-01-05')
assert.equal(data('domani'), null)

const lav = leggiLavori(`# Titolo\ntesto\n## Sito Tirocinio\n- [x] Login | 01/12/2026\n- [ ] Calendario | 2026-12-12\n- [ ] Senza data\nriga libera\n## Vuoto\n`)
assert.equal(lav.length, 2)
assert.deepEqual(lav[0].attivita, [
  { titolo: 'Login', fatto: true, scadenza: '2026-12-01' },
  { titolo: 'Calendario', fatto: false, scadenza: '2026-12-12' },
  { titolo: 'Senza data', fatto: false, scadenza: null },
])
assert.equal(lav[1].attivita.length, 0)

const note = leggiNote(`## Colori\nTipo: Modifica\nLavoro: Sito Tirocinio\nData: 09/12/2026\n\nHo cambiato il verde.\nData: questa riga è testo\n`)
assert.deepEqual(note[0], { titolo: 'Colori', tipo: 'Modifica', lavoro: 'Sito Tirocinio', data: '2026-12-09', testo: 'Ho cambiato il verde.\nData: questa riga è testo' })

// i file veri devono leggersi; il contenuto cambia nel tempo, quindi solo controlli che restano veri
const idee = leggiIdee(readFileSync(new URL('../Idee video.md', import.meta.url), 'utf8'))
assert.ok(idee.length > 0)
console.log('ok:', idee.length, 'idee')

// gli esempi dentro i commenti dei file non devono diventare note o lavori
const veri = (f: string) => readFileSync(new URL(`../dati/${f}.md`, import.meta.url), 'utf8')
assert.ok(leggiNote(veri('note')).every((n) => n.titolo !== 'Titolo della nota'))
assert.ok(leggiLavori(veri('lavori')).length > 0)
assert.equal(leggiNote('<!--\n## Esempio\nTipo: Idea\n-->\n## Vera\n').map((n) => n.titolo).join(), 'Vera')
console.log('ok: commenti ignorati')
