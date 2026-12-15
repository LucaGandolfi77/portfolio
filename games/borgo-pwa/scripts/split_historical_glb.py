"""Partition the Blender historical GLB into independently loadable period packs.

Run from the project root after build_historical_eras.py. The source contains
only vertex-coloured meshes and a shared untextured material. Unsupported
features are rejected to prevent silently dropping data.
"""
import argparse, copy, json, struct
from pathlib import Path

def read_glb(path):
    data=path.read_bytes()
    magic,version,total=struct.unpack_from('<4sII',data)
    assert magic==b'glTF' and version==2 and total==len(data)
    length,kind=struct.unpack_from('<II',data,12)
    assert kind==0x4e4f534a
    doc=json.loads(data[20:20+length])
    offset=20+length
    size,kind=struct.unpack_from('<II',data,offset)
    assert kind==0x004e4942
    return doc,data[offset+8:offset+8+size]

def write_pack(doc,binary,names,out):
    assert not any(doc.get(k) for k in ('skins','animations','images','textures','extensionsUsed'))
    roots={doc['nodes'][i]['name']:i for i in doc['scenes'][doc.get('scene',0)]['nodes']}
    result={'asset':copy.deepcopy(doc['asset']),'scene':0,'scenes':[{'nodes':[]}],
            'nodes':[],'meshes':[],'materials':copy.deepcopy(doc['materials']),
            'accessors':[],'bufferViews':[],'buffers':[{'byteLength':0}]}
    payload=bytearray()
    maps={k:{} for k in ('nodes','meshes','accessors','bufferViews')}
    def view(i):
        if i in maps['bufferViews']:return maps['bufferViews'][i]
        v=copy.deepcopy(doc['bufferViews'][i]);assert v['buffer']==0
        start=v.get('byteOffset',0);length=v['byteLength']
        payload.extend(b'\0'*(-len(payload)%4))
        v['byteOffset']=len(payload);v['buffer']=0
        payload.extend(binary[start:start+length])
        n=len(result['bufferViews']);result['bufferViews'].append(v);maps['bufferViews'][i]=n
        return n
    def accessor(i):
        if i in maps['accessors']:return maps['accessors'][i]
        a=copy.deepcopy(doc['accessors'][i]);assert 'sparse' not in a
        if 'bufferView' in a:a['bufferView']=view(a['bufferView'])
        n=len(result['accessors']);result['accessors'].append(a);maps['accessors'][i]=n
        return n
    def mesh(i):
        if i in maps['meshes']:return maps['meshes'][i]
        m=copy.deepcopy(doc['meshes'][i])
        for p in m['primitives']:
            p['attributes']={k:accessor(v) for k,v in p['attributes'].items()}
            if 'indices' in p:p['indices']=accessor(p['indices'])
            for target in p.get('targets',[]):
                for key in target:target[key]=accessor(target[key])
        n=len(result['meshes']);result['meshes'].append(m);maps['meshes'][i]=n
        return n
    def node(i):
        if i in maps['nodes']:return maps['nodes'][i]
        n=copy.deepcopy(doc['nodes'][i]);assert 'skin' not in n
        k=len(result['nodes']);result['nodes'].append(n);maps['nodes'][i]=k
        if 'mesh' in n:n['mesh']=mesh(n['mesh'])
        if 'children' in n:n['children']=[node(c) for c in n['children']]
        return k
    for name in names:result['scenes'][0]['nodes'].append(node(roots[name]))
    result['buffers'][0]['byteLength']=len(payload)
    encoded=json.dumps(result,separators=(',',':')).encode()
    encoded+=b' '*(-len(encoded)%4);payload.extend(b'\0'*(-len(payload)%4))
    total=12+8+len(encoded)+8+len(payload)
    out.write_bytes(struct.pack('<4sII',b'glTF',2,total)+struct.pack('<II',len(encoded),0x4e4f534a)+encoded+
                    struct.pack('<II',len(payload),0x004e4942)+payload)

def partition(source,output):
    packs=json.loads(Path('src/data/historicalPacks.json').read_text())
    doc,binary=read_glb(source);output.mkdir(parents=True,exist_ok=True)
    for era,pack in packs.items():
        names=['hist_'+m for m in pack['models']]
        names += ['hist_person_'+p+suffix for p in pack['people'] for suffix in ('','_alt')]
        write_pack(doc,binary,names,output/(era+'.glb'))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('source',type=Path)
    parser.add_argument('--output',type=Path,default=Path('public/models/history'))
    args=parser.parse_args()
    partition(args.source,args.output)
if __name__=='__main__':main()
