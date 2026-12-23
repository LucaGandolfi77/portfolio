"""python3 tools/serve.py [port] — local server for the whole repository, with a queue deep enough for parallel loads."""
import http.server, os, socketserver, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
class S(http.server.ThreadingHTTPServer): request_queue_size = 128; daemon_threads = True
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp'}
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
S(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8877), H).serve_forever()
