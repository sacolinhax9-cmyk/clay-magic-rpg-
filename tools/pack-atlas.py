"""Pack only the 49 original mobile terrain tiles from the supplied Clay Magic Atlas."""
from zipfile import ZipFile
from pathlib import Path
import gzip,hashlib,sys,json
with ZipFile(sys.argv[1]) as z:
    sums={name.removeprefix('./'):digest for digest,name in (row.split(maxsplit=1) for row in z.read('SHA256SUMS').decode().splitlines())}
    def validated(path):
        b=z.read(path)
        assert hashlib.sha256(b).hexdigest()==sums[path]
        return b
    assert json.loads(validated('mapa/manifest.json'))['head']=='632aec78657541f12c83305a99875b80385e4c2c'
    data=b''.join(validated(f'mapa/low{x}{y}.glb') for y in range(7) for x in range(7))
    Path('assets/atlas-low.bin').write_bytes(gzip.compress(data,mtime=0))
