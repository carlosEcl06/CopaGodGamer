# Servidor de teste local (só 127.0.0.1): arquivos de uma pasta + /lento?ms=N, que responde depois de N ms para segurar o
# evento "load" da página (e a captura do Firefox headless) até um teste assíncrono terminar.
# POST /relatorio: imprime o corpo na saída padrão (a auditoria de rolagem manda o resultado por aqui).
# Uso: python3 tests/servidor.py <pasta do app> <porta>   e abra http://127.0.0.1:<porta>/tests/abas.html
import http.server, sys, time, urllib.parse, functools
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        if u.path == '/lento':
            time.sleep(min(10, int(urllib.parse.parse_qs(u.query).get('ms', ['1000'])[0]) / 1000))
            self.send_response(204); self.end_headers(); return
        return super().do_GET()
    def do_POST(self):
        if urllib.parse.urlparse(self.path).path != '/relatorio':
            self.send_response(404); self.end_headers(); return
        n = int(self.headers.get('Content-Length', 0))
        print(self.rfile.read(n).decode('utf-8', 'replace'), flush=True)
        self.send_response(204); self.end_headers()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')   # sempre a versão atual dos arquivos
        super().end_headers()
    def log_message(self, *a): pass
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[2])), functools.partial(H, directory=sys.argv[1])).serve_forever()
