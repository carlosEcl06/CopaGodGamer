"""Servidor local da Copa God Gamer (usado pelo abrir.sh).

Igual ao `python3 -m http.server`, mas manda o navegador sempre conferir se o arquivo mudou (Cache-Control:
no-cache). Sem isso, depois de uma atualização o navegador pode misturar arquivos novos com cópias velhas guardadas
e a tela quebra. Quando nada mudou, a conferência custa só uma resposta "304 não modificado".

Uso: python3 servidor.py PORTA PASTA   (só aceita conexões deste próprio PC)
"""
import functools
import http.server
import sys


class SemCacheVelho(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    porta, pasta = int(sys.argv[1]), sys.argv[2]
    handler = functools.partial(SemCacheVelho, directory=pasta)
    http.server.ThreadingHTTPServer(('127.0.0.1', porta), handler).serve_forever()
