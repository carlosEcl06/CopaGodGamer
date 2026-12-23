#!/bin/sh
# Abre a Copa God Gamer no navegador por um endereço local fixo (http://127.0.0.1:8642).
# Por que um servidor local: o navegador guarda os dados por endereço. Pelo endereço fixo, os dados continuam lá
# mesmo que esta pasta mude de lugar (abrindo o index.html direto, mudar a pasta "esconde" os dados antigos).
# O servidor só aceita conexões deste próprio PC e fecha sozinho depois de 12 horas.
DIR=$(dirname "$(readlink -f "$0")")
PORTA=${COPA_PORTA:-8642}
URL="http://127.0.0.1:$PORTA/"
if ! curl -fs "$URL" 2>/dev/null | grep -q "Copa God Gamer"; then
  # Um servidor da Copa que sobrou de antes de mover a pasta ocupa a porta e responde 404: encerra só ele.
  pkill -f "http.server $PORTA --bind 127.0.0.1 --directory" 2>/dev/null && sleep 0.5
  setsid timeout 12h python3 -m http.server "$PORTA" --bind 127.0.0.1 --directory "$DIR" >/dev/null 2>&1 &
  for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs "$URL" >/dev/null 2>&1 && break; sleep 0.3; done
fi
exec xdg-open "$URL"
