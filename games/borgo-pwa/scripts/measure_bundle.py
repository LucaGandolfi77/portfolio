"""Measure PWA precache and optional assets from a Vite production build."""
import argparse, gzip, json, re
from pathlib import Path

def measure(root):
    worker=(root/'sw.js').read_text()
    def manifest(name):
        match=re.search(r'const '+name+r' = (\[.*?\]);',worker)
        return json.loads(match.group(1)) if match else []
    initial=manifest('BUNDLE')
    streamed=manifest('STREAM_MODELS')
    lazy=manifest('LAZY_ASSETS')
    def size(files):
        return sum((root/f).stat().st_size for f in files if (root/f).is_file())
    js=[root/f for f in initial if f.endswith('.js')]
    return {'precacheFiles':len(initial),'precacheBytes':size(initial),
            'bootJsBytes':sum(f.stat().st_size for f in js),
            'bootJsGzipBytes':sum(len(gzip.compress(f.read_bytes(),mtime=0)) for f in js),
            'onDemandCodeBytes':size(lazy),'onDemandModelsBytes':size(streamed),
            'totalBuildBytes':sum(f.stat().st_size for f in root.rglob('*') if f.is_file())}

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('build',type=Path,nargs='?',default=Path('dist'))
    parser.add_argument('--compare',type=Path)
    args=parser.parse_args()
    result={'build':measure(args.build)}
    if args.compare: result['baseline']=measure(args.compare)
    print(json.dumps(result,indent=2))
