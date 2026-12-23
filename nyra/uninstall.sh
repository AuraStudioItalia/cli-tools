#!/bin/sh
# Rimuove Nyra CLI installata con install.sh:
#   curl -fsSL https://cli.aurastudioitalia.it/nyra/uninstall.sh | sh
#
# Con --purge esce anche dall'account su questo computer:
#   curl -fsSL .../uninstall.sh | sh -s -- --purge
# Chat, memoria e preferenze restano nell'account Aura.
set -eu

say() { printf '%s\n' "$*"; }
die() { printf 'Errore: %s\n' "$*" >&2; exit 1; }

main() {
    purge=no
    for a in "$@"; do
        case "$a" in
            --purge) purge=yes ;;
            *) die "opzione sconosciuta: $a (l'unica disponibile è --purge)" ;;
        esac
    done
    [ -n "${HOME:-}" ] || die "la variabile HOME non è impostata"

    dir="${XDG_DATA_HOME:-$HOME/.local/share}/nyra-cli"
    link="$HOME/.local/bin/nyra"
    if [ "$(uname -s)" = Darwin ]; then
        config="$HOME/Library/Application Support/nyra"
    else
        config="${XDG_CONFIG_HOME:-$HOME/.config}/nyra"
    fi

    found=no
    # Si toccano solo i file creati da install.sh e da Nyra
    if [ -L "$link" ] && [ "$(readlink "$link")" = "$dir/nyra" ]; then
        rm -f "$link"
        found=yes
    elif [ -e "$link" ] || [ -L "$link" ]; then
        say "$link non è stato creato da install.sh: non lo tocco."
    fi
    if [ -f "$dir/nyra" ]; then
        rm -f "$dir/nyra" "$dir/.nyra.new"
        rmdir "$dir" 2>/dev/null || say "$dir contiene altri file: non la elimino."
        found=yes
    fi
    if [ "$found" = yes ]; then say "✓ Nyra CLI è stata rimossa."; else say "Nyra CLI non risulta installata con install.sh."; fi

    if [ -f "$config/session.json" ]; then
        if [ "$purge" = yes ]; then
            rm -f "$config/session.json"
            rmdir "$config" 2>/dev/null || :
            say "✓ Accesso all'account rimosso da questo computer."
        else
            say "L'accesso al tuo account è ancora salvato in $config/session.json"
            say "Per rimuovere anche quello rilancia con --purge."
        fi
    fi
}

main "$@"
