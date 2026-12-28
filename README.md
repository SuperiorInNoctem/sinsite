# Site van Superior in Noctem

De code van https://superiorinnoctem.nl.

**Teksten, leden of foto's aanpassen?** Dat doe je niet hier. Lees [HANDLEIDING.md](HANDLEIDING.md).

## Hoe het werkt

| Bestand of map | Wat is het? |
| --- | --- |
| `data/` | Alle teksten, leden en instellingen |
| `assets/` | Alle foto's |
| `site.js` | Bouwt de pagina's op uit `data/` |
| `style.css` | Het uiterlijk |
| `index.html`, `leden.html`, `pagina.html`, `404.html` | Lege pagina's die `site.js` vult. `404.html` zorgt ook voor korte adressen zoals `/lustrum` |
| `.pages.yml` | De invulvelden in Pages CMS |
| `.github/` | Verkleint nieuwe foto's vanzelf |

GitHub Pages zet elke wijziging op `main` vanzelf online. Er is geen bouwstap.

## Een veld toevoegen

Een nieuw veld moet op twee plekken komen: in `.pages.yml` (het invulveld) en in `site.js` (het tonen).
De naam achter `name` moet op beide plekken gelijk zijn. Let in `.pages.yml` op het inspringen: één spatie verkeerd en Pages CMS kan het bestand niet lezen.

## Voor de beheerder

- **Iemand toegang geven:** open het project in https://app.pagescms.org, ga naar Collaborators en nodig iemand uit per e-mail. Haal oud-bestuursleden daar ook weg.
- **Een oude versie terugzetten:** open op GitHub het bestand in `data/`, klik op History, kopieer de goede versie en sla die op.
- **Pages CMS stopt of werkt niet?** De site blijft gewoon online. Je kunt de bestanden in `data/` ook rechtstreeks op GitHub aanpassen.
- **Foto's worden niet meer verkleind?** Kijk op GitHub bij Actions. De site werkt ook zonder.

## Op je eigen computer bekijken

Dubbelklikken op `index.html` werkt niet. Start in deze map een kleine server (Python nodig):

```
python -m http.server 4180
```

Ga daarna naar http://localhost:4180. Korte adressen zoals `/lustrum` werken alleen op de echte site. Gebruik hier `/pagina.html?p=lustrum`.
