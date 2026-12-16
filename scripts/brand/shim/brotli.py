"""Minimal brotli shim for fontTools: decompress through Node's built-in zlib."""
import subprocess
_JS = "const z=require('zlib');const c=[];process.stdin.on('data',d=>c.push(d));process.stdin.on('end',()=>process.stdout.write(z.brotliDecompressSync(Buffer.concat(c))))"
def decompress(data):
    return subprocess.run(["node", "-e", _JS], input=data, capture_output=True, check=True).stdout
def compress(data, **kw):
    raise NotImplementedError
