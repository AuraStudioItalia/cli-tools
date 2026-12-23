#!/bin/sh
# Installa Nyra CLI per l'utente corrente, senza sudo:
#   curl -fsSL https://cli.aurastudioitalia.it/nyra/install.sh | sh
#
# Il programma va in ~/.local/share/nyra-cli, con un collegamento in ~/.local/bin/nyra.
# Se esiste una release usa il binario pronto (nyra-<sistema>-<arch>, verificato con
# checksums.txt); altrimenti compila dai sorgenti. Se Go manca lo scarica in una
# cartella temporanea, eliminata alla fine. Rilanciarlo aggiorna Nyra.
set -eu

REPO="https://github.com/AuraStudioItalia/nyra-cli"
TMP=""

say() { printf '%s\n' "$*"; }
die() { printf 'Errore: %s\n' "$*" >&2; exit 1; }
has() { command -v "$1" >/dev/null 2>&1; }
download() { curl -fsSL --proto '=https' --retry 2 --connect-timeout 15 -o "$2" "$1"; }

sha256() {
    if has sha256sum; then sha256sum "$1" | cut -d' ' -f1
    elif has shasum; then shasum -a 256 "$1" | cut -d' ' -f1
    else die "serve sha256sum o shasum per verificare i download"
    fi
}

# Restituisce 1 se non c'è una release per questo sistema.
from_release() {
    asset="nyra-$OS-$ARCH"
    download "$REPO/releases/latest/download/$asset" "$TMP/nyra" 2>/dev/null || return 1
    download "$REPO/releases/latest/download/checksums.txt" "$TMP/checksums.txt" ||
        die "la release non contiene checksums.txt: impossibile verificarla"
    want=$(awk -v f="$asset" '$2 == f || $2 == "*" f { print $1; exit }' "$TMP/checksums.txt")
    [ -n "$want" ] && [ "$(sha256 "$TMP/nyra")" = "$want" ] || die "il file scaricato non supera la verifica"
}

# Go 1.21 e successivi si procurano da soli la versione richiesta da go.mod.
go_is_recent() {
    has go || return 1
    case "$(go env GOVERSION 2>/dev/null)" in
        go1.2[1-9]*|go1.[3-9][0-9]*) return 0 ;;
    esac
    return 1
}

from_source() {
    say "Scarico i sorgenti..."
    download "$REPO/archive/refs/heads/main.tar.gz" "$TMP/src.tar.gz" ||
        die "impossibile scaricare i sorgenti da $REPO"
    mkdir "$TMP/src"
    tar -xzf "$TMP/src.tar.gz" -C "$TMP/src" --strip-components=1

    GO=go
    BUILD_HOME="$HOME"
    if ! go_is_recent; then
        say "Go non è installato o è troppo vecchio: ne scarico una copia temporanea..."
        download "https://go.dev/VERSION?m=text" "$TMP/go-version" || die "impossibile contattare go.dev"
        file="$(head -n 1 "$TMP/go-version").$OS-$ARCH.tar.gz"
        download "https://dl.google.com/go/$file" "$TMP/go.tar.gz" || die "impossibile scaricare Go"
        download "https://dl.google.com/go/$file.sha256" "$TMP/go.sha256" || die "impossibile verificare Go"
        [ "$(sha256 "$TMP/go.tar.gz")" = "$(cut -c1-64 "$TMP/go.sha256")" ] || die "il download di Go non supera la verifica"
        tar -xzf "$TMP/go.tar.gz" -C "$TMP"
        GO="$TMP/go/bin/go"
        # La copia temporanea scriverebbe le sue impostazioni nella cartella personale
        mkdir "$TMP/home"
        BUILD_HOME="$TMP/home"
    fi
    say "Compilo Nyra (può richiedere qualche minuto)..."
    # Anche le cache sono temporanee
    (cd "$TMP/src" && { [ "$BUILD_HOME" = "$HOME" ] || unset XDG_CONFIG_HOME XDG_CACHE_HOME GOENV; } &&
        env -u GOROOT HOME="$BUILD_HOME" GOPATH="$TMP/gopath" GOMODCACHE="$TMP/gopath/mod" GOCACHE="$TMP/gocache" \
        GOFLAGS=-modcacherw GOWORK=off CGO_ENABLED=0 \
        "$GO" build -trimpath -ldflags "-X github.com/AuraStudioItalia/nyra-cli/internal/aura.Version=main" \
        -o "$TMP/nyra" ./cmd/nyra) || die "compilazione non riuscita"
}

main() {
    [ -n "${HOME:-}" ] || die "la variabile HOME non è impostata"
    for c in curl tar awk; do has "$c" || die "manca il programma «$c»: installalo e riprova"; done
    case "$(uname -s)" in
        Linux) OS=linux ;;
        Darwin) OS=darwin ;;
        *) die "sistema non supportato: servono Linux o macOS" ;;
    esac
    case "$(uname -m)" in
        x86_64|amd64) ARCH=amd64 ;;
        aarch64|arm64) ARCH=arm64 ;;
        *) die "processore non supportato: $(uname -m)" ;;
    esac

    DIR="${XDG_DATA_HOME:-$HOME/.local/share}/nyra-cli"
    BIN="$HOME/.local/bin"
    # Un altro programma con lo stesso nome non va sovrascritto
    if [ -L "$BIN/nyra" ]; then
        [ "$(readlink "$BIN/nyra")" = "$DIR/nyra" ] || die "$BIN/nyra punta già a $(readlink "$BIN/nyra"): rimuovilo e riprova"
    elif [ -e "$BIN/nyra" ]; then
        die "$BIN/nyra esiste già e non è di questo installer: spostalo e riprova"
    fi

    TMP=$(mktemp -d)
    trap 'rm -rf "$TMP"' EXIT
    trap 'exit 130' INT
    trap 'exit 143' TERM

    say "Installo Nyra CLI ($OS/$ARCH)..."
    from_release || from_source
    chmod 755 "$TMP/nyra"
    "$TMP/nyra" version >/dev/null || die "il programma non si avvia su questo sistema"

    mkdir -p "$DIR" "$BIN"
    # Copia e rinomina: l'aggiornamento funziona anche con Nyra aperta
    cp "$TMP/nyra" "$DIR/.nyra.new"
    mv -f "$DIR/.nyra.new" "$DIR/nyra"
    ln -sf "$DIR/nyra" "$BIN/nyra"

    say ""
    say "✓ Nyra è installata in $DIR"
    case ":$PATH:" in
        *":$BIN:"*) say "  Scrivi «nyra» in qualsiasi cartella per iniziare." ;;
        *)
            say "  $BIN non è nel PATH. Aggiungi questa riga a ~/.zshrc o ~/.bashrc e riapri il terminale:"
            say "    export PATH=\"\$HOME/.local/bin:\$PATH\""
            say "  Con fish: fish_add_path ~/.local/bin" ;;
    esac
    say "  ♥ Nyra è gratuita: sostieni lo sviluppo su https://aurastudioitalia.it/dona.html"
}

# Tutto in una funzione: se il download dello script si interrompe non parte nulla.
main "$@"
