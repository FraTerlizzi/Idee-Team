# Idee Team

Portale del team: avanzamento dei lavori, note e idee per i video.
Il sito è pubblicato con GitHub Pages e si aggiorna da solo circa un minuto dopo ogni modifica.

## Cosa modificare

| Chi | File | Cosa |
|---|---|---|
| Francesco Terlizzi | [`dati/lavori.md`](dati/lavori.md) | Lavori, attività e scadenze. La percentuale = attività fatte / totali |
| Francesco Iodice | [`dati/note.md`](dati/note.md) | Idee, descrizioni dei lavori, modifiche, collegate a un lavoro |
| Maria (legge) | [`Idee video.md`](Idee%20video.md) | Idee per i video, aggiornate da Claude su richiesta |

Per modificare un file: aprilo qui su GitHub, clicca la matita in alto a destra, cambia il testo e premi **Commit changes**.
In cima a ogni file c'è un commento con il formato da usare.

## Per chi sviluppa

React + TypeScript + Vite + Tailwind + shadcn/ui.

```
pnpm install
pnpm dev                      # sito in locale
node scripts/verifica-dati.ts # controllo dei parser dei file Markdown
pnpm build                    # crea dist/ (copia anche dati/ e Idee video.md)
```
