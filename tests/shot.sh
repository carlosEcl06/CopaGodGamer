#!/bin/sh
# Captura cenas da página de testes com o Firefox headless (perfil próprio em tests/_ffperfil).
# Uso: sh tests/shot.sh cena1 cena2 ...   ->  tests/_capturas/<cena>.png
D=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$D/_capturas" "$D/_ffperfil"
for c in "$@"; do
  timeout 60 firefox --headless -no-remote --profile "$D/_ffperfil" --window-size=${W:-1400},${H:-900} \
    --screenshot "$D/_capturas/$c.png" "file://$D/cenas.html?cena=$c" >/dev/null 2>&1
  echo "$c: $(stat -c %s "$D/_capturas/$c.png" 2>/dev/null || echo FALHOU)"
done
