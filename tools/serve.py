"""Small local web server for trying the page out: nothing is cached, only this computer can reach it."""
import http.server, os, sys

os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, *a):
        pass


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
print(f'http://localhost:{port}/')
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
