"""Membuat suara/cek.html, halaman untuk mendengarkan semua potongan. Buka dengan klik dua kali.
Pakai: python alat/suara/halaman.py <laporan.json> <periksa.json> <catatan.json>"""
import sys, json
from potong import pas, polos
L, P, C = (json.load(open(f, encoding='utf8')) for f in sys.argv[1:4])
D = []
for p in L['potongan']:
    d2 = P.get(p['id'], ''); c = C['kalimat'].get(p['id'], '')
    D.append({'id': p['id'], 'tokoh': p['tokoh'], 'emosi': p['emosi'], 'teks': p['teks'], 'd1': p['dengar'], 'd2': d2, 'detik': round(p['b'] - p['a'], 1), 'ragu': c, 'asal': f"{p['file'].split('_')[4].split(' - ')[0]} {p['a']:.1f}-{p['b']:.1f} dtk"})
H = '''<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Cek suara Warung Madura</title>
<style>:root{color-scheme:dark}body{margin:0;background:#15161c;color:#eee;font:16px/1.45 system-ui,sans-serif}header{position:sticky;top:0;background:#1d1f29;padding:12px 16px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;border-bottom:1px solid #333}
h1{font-size:18px;margin:0 auto 0 0}h2{margin:26px 0 4px;font-size:18px}main{max-width:1000px;margin:auto;padding:0 16px 60px}button,select{font:inherit;color:#eee;background:#2c2f3d;border:1px solid #454a5e;border-radius:6px;padding:6px 12px;cursor:pointer}
button:focus-visible{outline:2px solid #ffc94d}.b{display:grid;grid-template-columns:48px 1fr auto;gap:12px;padding:10px;border-bottom:1px solid #2a2c37;align-items:center}.b.main{background:#26304a}.b small{color:#a9adbd;display:block}.ragu,.masalah{color:#ffc94d}.masalah{margin:4px 0}
.b[data-n=ok] .t{color:#7fdc9a}.b[data-n=ulang] .t{color:#ff8f80}.p[aria-pressed=true]{background:#ffc94d;color:#15161c}@media(max-width:600px){.b{grid-template-columns:48px 1fr}.n{grid-column:2}}</style>
<header><h1>Cek suara</h1><span id="s"></span><select id="f" aria-label="Saring"><option value="">Semua kalimat</option><option value="ragu">Yang meragukan</option><option value="belum">Belum dinilai</option><option value="ulang">Perlu diulang</option></select><button id="semua">Putar berurutan</button><button id="salin">Salin daftar yang perlu diulang</button></header><main id="m"></main>
<script>const D=__D__,T=__T__,N=JSON.parse(localStorage.getItem('cek.suara')||'{}'),$=s=>document.querySelector(s),a=new Audio();let urut=false,kini=null;
const e=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
function putar(id){if(kini)$('#'+kini)?.classList.remove('main');kini=id;const b=$('#'+id);b.classList.add('main');if(urut)b.scrollIntoView({block:'center'});a.src='potongan/'+id+'.mp3';a.play()}
a.onended=()=>{if(!urut)return;const l=[...document.querySelectorAll('.b')],i=l.findIndex(x=>x.id===kini);l[i+1]?setTimeout(()=>urut&&putar(l[i+1].id),350):henti()};
function henti(){urut=false;a.pause();$('#semua').textContent='Putar berurutan'}
function hitung(){const v=D.map(d=>N[d.id]);$('#s').textContent=`${D.length} kalimat, ${v.filter(x=>x==='ok').length} oke, ${v.filter(x=>x==='ulang').length} diulang`}
function gambar(){const f=$('#f').value,m=$('#m');m.replaceChildren();let t='';for(const d of D){if(f==='ragu'&&!d.ragu||f==='belum'&&N[d.id]||f==='ulang'&&N[d.id]!=='ulang')continue;
if(d.tokoh!==t){t=d.tokoh;m.append(e('h2','',t.replaceAll('_',' ')));if(T[t])m.append(e('p','masalah',T[t]))}
const b=e('div','b');b.id=d.id;b.dataset.n=N[d.id]||'';const p=e('button','','▶');p.ariaLabel='Putar '+d.id;p.onclick=()=>{henti();putar(d.id)};const i=e('div');i.append(e('div','t',d.teks),e('small','',`${d.id} | ${d.emosi} | ${d.detik} dtk | ${d.asal}`));if(d.ragu)i.append(e('small','ragu','Cek: '+d.ragu),e('small','',`Mesin 1 mendengar: ${d.d1}`),e('small','',`Mesin 2 mendengar: ${d.d2}`));
const n=e('div','n');for(const[k,x]of[['ok','Oke'],['ulang','Ulang']]){const q=e('button','p',x);q.ariaPressed=N[d.id]===k;q.onclick=()=>{N[d.id]===k?delete N[d.id]:N[d.id]=k;localStorage.setItem('cek.suara',JSON.stringify(N));b.dataset.n=N[d.id]||'';[...n.children].forEach((c,j)=>c.ariaPressed=N[d.id]===['ok','ulang'][j]);hitung()};n.append(q,' ')}
b.append(p,i,n);m.append(b)}hitung()}
$('#f').onchange=()=>{henti();gambar()};$('#semua').onclick=()=>{if(urut)return henti();const b=$('.b');if(b){urut=true;$('#semua').textContent='Berhenti';putar(kini&&$('#'+kini)?kini:b.id)}};
$('#salin').onclick=async()=>{const t=D.filter(d=>N[d.id]==='ulang').map(d=>d.id+' | '+d.teks).join('\\n')||'Belum ada yang ditandai';try{await navigator.clipboard.writeText(t);$('#salin').textContent='Tersalin'}catch{prompt('Salin teks ini:',t)}setTimeout(()=>$('#salin').textContent='Salin daftar yang perlu diulang',1500)};gambar()</script></html>'''
aman = lambda x: json.dumps(x, ensure_ascii=False).replace('<', '\\u003c')
open('suara/cek.html', 'w', encoding='utf8', newline='\n').write(H.replace('__D__', aman(D)).replace('__T__', aman(C['tokoh'])))
print('halaman jadi,', len(D), 'kalimat,', sum(bool(d['ragu']) for d in D), 'meragukan')
