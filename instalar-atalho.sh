#!/bin/sh
# Cria (ou atualiza) o atalho "Copa God Gamer" no menu de aplicativos, apontando para esta pasta.
# Rode de novo depois de mover a pasta (por exemplo para ~/personal/dev).
DIR=$(dirname "$(readlink -f "$0")")
mkdir -p "$HOME/.local/share/applications"
cat > "$HOME/.local/share/applications/copa-god-gamer.desktop" <<EOD
[Desktop Entry]
Type=Application
Name=Copa God Gamer
Comment=Sorteio de jogos, chaveamento, cartas do caos e ranking da Copa God Gamer
Exec="$DIR/abrir.sh"
Path=$DIR
Icon=$DIR/assets/icone.svg
Terminal=false
Categories=Game;
Keywords=copa;torneio;chaveamento;ranking;
EOD
update-desktop-database "$HOME/.local/share/applications" 2>/dev/null
echo "Atalho criado: Copa God Gamer -> $DIR"
