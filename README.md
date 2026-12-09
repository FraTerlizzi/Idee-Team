# Idee Team

Portale del team: avanzamento dei lavori, note e idee per i video.

**Il portale è su claude.ai:** https://claude.ai/artifact/F2qyZa9vhy1ayMeDGsFNbN
Si modifica direttamente dal sito (serve un account Claude e il ruolo Contributor sulla pagina condivisa).
I dati stanno nel database della pagina su claude.ai, non in questa repo.

| Sezione | Chi | Cosa |
|---|---|---|
| Avanzamento lavori | Francesco Terlizzi | Lavori, attività con scadenza, spunta; percentuale = attività fatte / totali |
| Note, idee e modifiche | Francesco Iodice | Note collegate ai lavori: idea, descrizione del lavoro, modifica |
| Idee video | Maria | Idee per i video da `Idee video.md`, aggiornate da Claude su richiesta |

## Per chi sviluppa

React + TypeScript + Tailwind + shadcn/ui, impacchettato in un unico file HTML per claude.ai.

```
pnpm install
pnpm build      # controllo dei tipi e build di prova con Vite
pnpm verifica   # controllo del parser di Idee video.md
pnpm artefatto  # crea bundle.html (Parcel + html-inline) da pubblicare su claude.ai
```

Fuori da claude.ai la pagina non ha il database e mostra solo un avviso.
