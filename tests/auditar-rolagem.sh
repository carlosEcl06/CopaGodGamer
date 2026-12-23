#!/bin/sh
# Auditoria de rolagem: abre cada cena com as animações ligadas (cenas.html?auditar=1) no Firefox headless e lista
# os efeitos que fariam uma barra de rolagem piscar. Sai com código 1 se algum falhar.
# Uso: sh tests/auditar-rolagem.sh [cenas...]     (sem argumentos: todas as cenas com efeitos)
D=$(cd "$(dirname "$0")" && pwd)
PORTA=${PORTA:-8645}
CENAS=${*:-"inicio demo salao2 cartas janela campeao coroacao palco carta roleta ranking chave chave6 telao aovivo stats perfil final profecia dobro arena botao editor chavecarta palco2 previa copachance english tecnico palcofinal palcogf notificacao botao2 tecnico2 tecnicolongo sopa"}
SAIDA=$(mktemp)
PERFIL=$(mktemp -d)   # perfil novo a cada rodada: nada de arquivo velho em cache
python3 "$D/servidor.py" "$D/.." "$PORTA" > "$SAIDA" 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null; rm -rf "$SAIDA" "$PERFIL"' EXIT
sleep 0.5
mkdir -p "$D/_capturas"
for c in $CENAS; do
  timeout 60 firefox --headless -no-remote --profile "$PERFIL" --window-size=${W:-1400},${H:-900} \
    --screenshot "$D/_capturas/auditoria-$c.png" "http://127.0.0.1:$PORTA/tests/cenas.html?cena=$c&auditar=1" >/dev/null 2>&1
  grep -q " $c[: ]" "$SAIDA" || echo "SEM RELATÓRIO $c (erro de JavaScript? veja tests/_capturas/auditoria-$c.png)" >> "$SAIDA"
done
cat "$SAIDA"
! grep -q "^FALHA\|^SEM RELATÓRIO" "$SAIDA"
