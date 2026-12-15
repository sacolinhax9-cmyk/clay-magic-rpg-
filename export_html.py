"""Export the game as one offline HTML without changing the project assets."""
from pathlib import Path
import base64
import json
import gzip
import mimetypes
import re
import sys

root = Path(__file__).resolve().parent
modules = {}
assets = {}
enc = lambda b: base64.b64encode(b).decode('ascii')
asset_refs = re.compile(r"(['\"])(\./assets/[^'\"]+)\1")
module_refs = re.compile(r"(from\s+['\"])\./([a-z0-9_-]+\.js)(['\"])")
for path in sorted((root/'src').glob('*.js')):
    source = module_refs.sub(r'\1@clay/\2\3', path.read_text())
    def embed(m):
        url=m[2]
        if url not in assets:
            raw=(root/url).read_bytes()
            assets[url] = (mimetypes.guess_type(url)[0] or 'application/octet-stream', enc(raw))
        return f"globalThis.clayAsset({json.dumps(url)})"
    source=asset_refs.sub(embed,source)
    modules['@clay/'+path.name]='data:text/javascript;base64,'+enc(source.encode())
html=(root/'index.html').read_text().replace(
    '<link rel="stylesheet" href="./styles.css" />',
    '<style>'+ (root/'styles.css').read_text()+'</style>')
loader = '''<script>
(() => {
  const files = __FILES__;
  const urls = Object.create(null);
  globalThis.clayAsset = key => {
    if (urls[key]) return urls[key];
    const [mime, base64] = files[key];
    let bytes;
    if(typeof Uint8Array.fromBase64==="function") bytes=Uint8Array.fromBase64(base64);
    else {
      const binary=atob(base64);
      bytes=new Uint8Array(binary.length);
      for(let i=0;i<bytes.length;i++) bytes[i]=binary.charCodeAt(i);
    }
    delete files[key];
    return urls[key] = URL.createObjectURL(new Blob([bytes],{type:mime}));
  };
})();
</script>'''.replace('__FILES__',json.dumps(assets,separators=(',',':')))
html=html.replace(
    '<script type="module" src="./src/main.js"></script>',
    loader+'\n<script type="importmap">'+json.dumps({'imports':modules},separators=(',',':'))+
    '</script><script type="module">import "@clay/main.js";</script>')
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'Clay_Magic_Beta_0_10.html'
if len(sys.argv)>2:
    mobile = len(sys.argv)>3 and sys.argv[3] == "--mobile"
    profile = ' data-profile="mobile"' if mobile else ""
    compressed=gzip.compress(Path(sys.argv[2]).read_bytes(),compresslevel=4,mtime=0)
    with out.open('w') as stream:
        prefix,end=html.split('</body>',1)
        stream.write(prefix)
        for offset in range(0,len(compressed),768*1024):
            stream.write('<script type="application/octet-stream" class="nexus-embedded"'+profile+'>'+enc(compressed[offset:offset+768*1024])+'</script>\n')
        stream.write('</body>'+end)
else:
    out.write_text(html)
print(f'{out}: {out.stat().st_size:,} bytes; {len(modules)} modules; {len(assets)} bundled assets')
