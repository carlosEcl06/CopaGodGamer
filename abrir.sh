#!/bin/sh
# Abre a Copa God Gamer no navegador por um endereço local fixo (http://127.0.0.1:8642).
# Por que um servidor local: o navegador guarda os dados por endereço. Pelo endereço fixo, os dados continuam lá
# mesmo que esta pasta mude de lugar (abrindo o index.html direto, mudar a pasta "esconde" os dados antigos).
# O servidor só aceita conexões deste próprio PC e fecha sozinho depois de 12 horas.
DIR=$(dirname "$(readlink -f "$0")")
PORTA=${COPA_PORTA:-8642}
URL="http://127.0.0.1:$PORTA/"
# Reaproveita o servidor que já está no ar só se for desta pasta e da versão que não deixa cache velho (no-cache).
CAB=$(curl -fsi "$URL" 2>/dev/null)
if ! { echo "$CAB" | grep -q "Copa God Gamer" && echo "$CAB" | grep -qi "^cache-control: no-cache"; }; then
  # Encerra só um servidor da Copa que tenha sobrado: de antes de mover a pasta (responde 404) ou da versão antiga,
  # que deixava o navegador guardar cópias velhas dos arquivos.
  pkill -f "http.server $PORTA --bind 127.0.0.1 --directory" 2>/dev/null && sleep 0.5
  pkill -f "servidor.py $PORTA " 2>/dev/null && sleep 0.5
  setsid timeout 12h python3 "$DIR/servidor.py" "$PORTA" "$DIR" >/dev/null 2>&1 &
  for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs "$URL" >/dev/null 2>&1 && break; sleep 0.3; done
fi
exec xdg-open "$URL"
