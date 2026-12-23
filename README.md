# Aura CLI

Sito degli strumenti a riga di comando di Aura: https://cli.aurastudioitalia.it

HTML, CSS e JavaScript statici, senza build.

```
index.html              home con l'elenco degli strumenti
nyra/index.html         installare, aggiornare e disinstallare Nyra CLI
nyra/install.sh         script serviti dai comandi curl
nyra/uninstall.sh
assets/css/aura.css     copia del CSS del sito aurastudioitalia
assets/css/cli.css      stili di questo sito
assets/js/app.js        copia dello script comune del sito aurastudioitalia
```

`install.sh` e `uninstall.sh` sono copie di quelli in [nyra-cli](https://github.com/AuraStudioItalia/nyra-cli): se cambiano lì vanno ricopiati qui (differisce solo l'indirizzo nel commento iniziale).

Se usi una nuova icona, aggiungila in ordine alfabetico a `icon_names` nel `<head>` della pagina.

Per provarlo in locale: `python3 -m http.server 8080` e apri http://localhost:8080.
