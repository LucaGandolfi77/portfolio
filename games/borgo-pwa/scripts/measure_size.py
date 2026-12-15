"""Count logical bytes without following symlinks. Run from the project root."""
import argparse, os
from collections import defaultdict

parser=argparse.ArgumentParser()
parser.add_argument('--root',default='.')
parser.add_argument('--build',default='dist')
args=parser.parse_args()
root=os.path.abspath(args.root)
build=os.path.abspath(args.build)
ignored={'.git','node_modules','.cache','dist','__pycache__'}

def count(path,skip):
    sizes=defaultdict(int)
    if not os.path.isdir(path): return sizes
    for base,dirs,files in os.walk(path,followlinks=False):
        dirs[:]=[d for d in dirs if d not in skip and not os.path.islink(os.path.join(base,d))]
        for name in files:
            p=os.path.join(base,name)
            if os.path.islink(p) or name=='.DS_Store': continue
            sizes[os.path.relpath(p,path).split(os.sep)[0]]+=os.path.getsize(p)
    return sizes

def show(label,values):
    n=sum(values.values())
    print(f'{label}: {n:,} bytes ({n/1_000_000:.2f} MB / {n/1048576:.2f} MiB)')

source=count(root,ignored)
show('Sorgente',source)
for key in ('public','art','src','scripts','tests'):
    show('  '+key,{key:source.get(key,0)})
show('Build',count(build,{'.git','node_modules','.cache','__pycache__'}))
for name in ('node_modules','.cache'):
    show(name,count(os.path.join(root,name),{'.git','__pycache__'}))
