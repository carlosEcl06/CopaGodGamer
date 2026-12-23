# 🔥 Copa God Gamer

App da Copa God Gamer: sorteio dos jogos, chaveamento dos minitorneios, cartas do caos, pontuação automática e
ranking, tudo num lugar só. Ele substitui a roleta online, o site de chaves, a planilha e o app antigo das cartas.

Funciona offline, no navegador, sem instalar nada. Os dados ficam salvos no próprio navegador.

## Como abrir

- **Pelo menu de aplicativos:** procure **Copa God Gamer**. O atalho chama o `abrir.sh`.
- **Pelo terminal:** `./abrir.sh`. Ele sobe um servidor local em `http://127.0.0.1:8642`, que aceita conexões só
  deste PC e fecha sozinho depois de 12 horas, e abre o navegador nesse endereço. O servidor (`servidor.py`) manda o
  navegador conferir se cada arquivo mudou, para uma atualização do app nunca misturar arquivos novos com cópias velhas.
- Também dá para abrir o `index.html` direto. Mas aí os dados ficam presos ao caminho da pasta: se a pasta mudar de
  lugar, o navegador "esquece" o que estava salvo. Pelo `abrir.sh` o endereço é sempre o mesmo.

**Mudou a pasta de lugar** (por exemplo para `~/personal/dev`)? Rode `./instalar-atalho.sh` de novo para o atalho do
menu apontar para o lugar novo. Os dados continuam lá, porque o endereço é o mesmo.

**Backup:** em *Ajustes → Exportar* sai um arquivo `.json` com tudo, fotos incluídas. *Importar* traz de volta, neste
ou em outro PC.

## O que tem

- **Guerreiros:** nome, apelido, cor e foto. A foto é reduzida automaticamente.
- **Jogos:** capa, regras da casa (aparecem no topo do minitorneio) e formato preferido.
- **Cartas do caos:** nome, efeito, imagem ou emoji, raridade (comum, rara, épica, lendária, com pesos
  ajustáveis). Já vêm 24 cartas para editar ou apagar. Cada carta pode ter:
  - **o que o app faz sozinho:** pontos para vencedor e perdedor (Pacto Sombrio), o vencedor rouba 1 ponto do líder
    (Ira dos Deuses), palpites da plateia que valem +1/−1 (Profecia), gira a roleta para jogar a partida em outro jogo
    (Mudança de Arena), puxa mais duas cartas e aplica as duas, com a primeira prevalecendo (Caos em Dobro), ou um
    botão para acusar quem quebrar a regra, que perde pontos uma vez só por partida (Only English);
  - **um sorteio na hora:** uma lista de itens que o app sorteia ao revelar (o botão proibido, uma letra para cada
    jogador...) ou, com "sortear entre a plateia", quem não joga a partida, sem repetir ninguém (os técnicos do
    Técnico de Sofá); com "permitir rerrolar", um botão sorteia de novo sem repetir o que foi descartado (Botão
    Proibido, para quando o botão não faz nada no jogo);
  - **"pode sair no 1º minitorneio":** desmarcado nas cartas que dependem do ranking.

  Cada partida tem uma carta só (Caos em Dobro traz as duas extras). Os pontos das cartas entram quando o resultado
  da partida é marcado, aparecem ao vivo no ranking e saem se o resultado for desfeito. Clicar nas cartas de uma
  partida, na chave ou no palco, mostra a carta de novo (para marcar os palpites, por exemplo). O botão **👁 Prévia**
  do editor revela a carta como num sorteio, para testar sem gravar nada.
- **Copa:**
  - quantos minitorneios, quais guerreiros e quais jogos entram na roleta (com ou sem repetição);
  - tabela de pontos por colocação, com predefinições ou totalmente editável;
  - bônus por vitória e regra de empate;
  - modo das cartas do caos: manual, toda partida, ou por chance, com uma % para partidas comuns, outra para as finais
    da superior e da repescagem e outra para a grande final (na eliminação simples, a final conta como grande final).
  - repetição de cartas: pode repetir sempre, não repetir no mesmo minitorneio (o baralho volta inteiro a cada
    minitorneio) ou não repetir na copa toda; sem repetir, se o baralho acabar as cartas voltam a poder sair.
- **Roda do Destino:** roleta animada com as capas, que sorteia o jogo do próximo minitorneio. Dá para girar de novo
  ou escolher na mão.
- **Chaveamento:**
  - dupla eliminação com repescagem e grande final com reset opcional;
  - ou eliminação simples com disputa de 3º lugar;
  - os confrontos podem ser trocados clicando em dois guerreiros, aleatorizados com animação, ou montados como cabeças
    de chave pelo ranking da copa (1º e 2º só se cruzam na final);
  - número de guerreiros qualquer: os BYEs entram sozinhos.
- **Partidas:**
  - clique em quem venceu, com placar opcional;
  - ↺ desfaz um resultado (e o que dependia dele);
  - ordem de jogo sugerida, com destaque para a próxima partida.
- **Ordem das partidas:** sempre que houver uma partida da repescagem com os dois lados definidos, ela é a próxima,
  antes de voltar à chave superior: o melhor fica para o fim. Depois vêm a disputa de 3º e a grande final.
- **Palco VS:** tela cheia de "fulano VS ciclano" para a TV, aberta pela barra da próxima partida. Ela fica na tela
  a partida inteira: mostra a carta do caos (botão de puxar só no modo manual; nos modos "toda partida" e "por chance"
  ela sai sozinha, e a chance é sorteada uma vez por partida) e é nela que se marca o vencedor, com placar opcional.
  ✕ ou Esc saem sem resultado.
- **Pontuação automática:** colocação mais bônus por vitória, inclusive na repescagem e na final de reset. É a chance
  de ouro do underdog que volta pela lower e faz o comeback. Avanço por BYE não conta vitória.
- **Ranking:**
  - aparece com revelação dramática (do último ao líder) ao fim de cada minitorneio e pode ser aberto a qualquer hora;
  - mostra pontos por jogo, quantos subiu ou desceu e ajustes manuais com motivo (punições, apostas, efeitos de carta etc.);
  - **⚡ ao vivo:** durante um minitorneio, as vitórias já garantidas aparecem ao lado de cada um (no ranking e no
    telão). A colocação entra quando ele termina.
- **Celebrações:**
  - campeão do minitorneio, com destaque especial para quem veio da repescagem: *COMEBACK DA REPESCAGEM!*;
  - alerta de **zebra** quando alguém lá de baixo derruba alguém do topo;
  - **coroação do God Gamer da temporada** com pódio.
- **Roleta livre:** sorteia qualquer coisa (guerreiros, jogos ou opções escritas à mão). Com "tirar quem saiu", monta uma ordem
  (quem escolhe primeiro, ordem de jogo...). Espaço ou Enter giram a roda.
- **Compartilhar o ranking:** 📋 *Copiar* gera um texto com medalhas pronto para colar no grupo; 📊 *Planilha* baixa um
  CSV (colocação, vitórias e pontos por minitorneio, ajustes e total) que abre no Excel ou LibreOffice.
- **Hall da Fama:** todas as copas e o placar eterno de títulos.
- **Estatísticas:**
  - confronto direto entre todos e as maiores rivalidades;
  - recordes ("Rei da repescagem", "Rei das finais"...);
  - perfil de cada guerreiro com carrasco, freguês e jogo forte.
- **Telão (📺 no painel da copa):** abre uma janela para a TV com a próxima batalha em tamanho grande e o ranking. Ela se
  atualiza sozinha conforme os resultados são registrados no notebook. Arraste para a TV e aperte F11.
- **Várias janelas:** dá para deixar o app aberto em duas janelas (uma na TV, outra no notebook). O que muda numa aparece
  na outra, sem uma sobrescrever a outra.
- **Clima:** brasas no fundo, explosões de fogo, sons sintetizados na hora (acordes distorcidos, explosões, roleta)
  e tela cheia (⛶). Em *Ajustes* dá para reduzir as animações e regular o volume.

## Regras do chaveamento

- **Dupla eliminação:** perdeu uma vez, cai na repescagem; perdeu duas, está fora. O campeão da repescagem enfrenta o
  da chave superior na grande final. Com o reset ligado, se quem veio da repescagem vencer, joga-se uma segunda final,
  porque aí os dois têm uma derrota.
  - **Colocações:** 1º e 2º saem da final; o 3º é quem perde a final da repescagem; depois vêm os eliminados em cada
    rodada da repescagem (eliminados na mesma rodada empatam).
- **Eliminação simples:** a disputa de 3º, se ligada, define 3º e 4º. Sem ela, os semifinalistas empatam em 3º.
- **Empates de colocação:** por padrão, todos levam os pontos do melhor lugar do grupo. Dá para trocar por média ou
  pelo pior lugar.
- **Desempate no ranking:** pontos, depois minitorneios vencidos, depois vitórias em partidas, depois a melhor
  colocação média.

## Para quem mexe no código

HTML, CSS e JavaScript puros, sem dependências nem etapa de build.

- `js/bracket.js`: motor do chaveamento, sem DOM.
- `js/store.js`: dados (IndexedDB, exportar/importar), baralho padrão e migrações.
- `js/caos.js`: cartas do caos: sorteio, revelação, palpites, roleta, sorteios e pontos automáticos.
- `js/sfx.js`, `js/fx.js`: som e efeitos.
- `js/ui.js`: utilitários de interface.
- `js/app.js`: rotas, salão, ajustes e ranking.
- `js/views-*.js`: as telas.

Testes:

- `cjs tests/bracket_test.js` (ou `tests/index.html` no navegador): simula ~400 torneios aleatórios nos dois
  formatos, de 2 a 33 guerreiros, e confere as regras (31.951 verificações).
- `tests/cenas.html?cena=<nome>`: abre o app numa situação pronta (`chave`, `ranking`, `coroacao`, `roleta`...).
  - `cena=e2e` faz um teste de ponta a ponta pela interface: cria a copa no formulário, clica os vencedores de dois
    minitorneios até o fim e desfaz resultados.
  - `sh tests/shot.sh <cenas>` captura as cenas com o Firefox headless em `tests/_capturas/`.
- `tests/cenas.html?cena=cartaslogica`: regras das cartas: baralho, migração do baralho antigo, 1º minitorneio, uma
  carta por partida e os pontos de Profecia, Pacto Sombrio e Ira dos Deuses (inclusive desfazendo resultados).
- `tests/cenas.html?cena=chancelogica`: chance por tipo de partida e repescagem primeiro na próxima partida.
- `tests/cenas.html?cena=palcologica`: chave sem botões, carta conforme o modo, vencedor marcado no palco.
- `sh tests/auditar-rolagem.sh [cenas]`: abre as cenas com as animações ligadas, avança cada efeito (tremor, carta
  virando, título da roleta, coroa, entradas) quadro a quadro e falha se algum fizer uma barra de rolagem piscar.
  Confere também que a página longa rola e o topo fica grudado. Rode com `W=1920 H=1400` para simular uma tela alta,
  onde as páginas são curtas e o problema aparece mais.
- `tests/abas.html` (servido por `python3 tests/servidor.py . 8644`): confere que duas janelas abertas ao mesmo tempo
  ficam sincronizadas, sem uma apagar o que a outra fez.

Fontes (licença SIL OFL, textos em `assets/fonts/`): Pirata One, Cinzel, Metal Mania e Barlow Condensed.

## Licença

Copyright (C) 2026 carlosEcl06

Este programa é software livre: você pode redistribuí-lo e/ou modificá-lo sob os termos da
[GNU General Public License versão 3](LICENSE), publicada pela Free Software Foundation, ou (a seu critério) de
qualquer versão posterior. Em resumo: pode usar, copiar e modificar à vontade, mas quem distribuir uma versão
modificada precisa publicá-la com o código aberto, sob a mesma licença.

Este programa é distribuído na esperança de que seja útil, mas SEM NENHUMA GARANTIA. Veja o arquivo `LICENSE`.

As fontes em `assets/fonts/` têm licença própria (SIL Open Font License), com os textos ao lado de cada uma.
