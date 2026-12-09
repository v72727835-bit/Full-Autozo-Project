/** Terminal / "hacker" look, used only by the white-label pages. Everything is scoped under .hx. */
export const HACKER_CSS = `
.hx{--g:#39ff7a;--g2:#00c853;--r:#ff3860;--bg:#04080a;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--g);background:radial-gradient(ellipse at top,#07140d 0%,#020504 70%);border:1px solid #0f3d22;border-radius:10px;padding:22px;position:relative;overflow:hidden;box-shadow:0 0 40px rgba(57,255,122,.08) inset}
.hx::before{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.25) 0 1px,transparent 1px 3px);opacity:.5}
.hx *{box-sizing:border-box}
.hx h1{margin:0;font-size:22px;letter-spacing:2px;text-transform:uppercase;text-shadow:0 0 10px var(--g)}
.hx h1::after{content:"_";animation:hxb 1s steps(1) infinite}
@keyframes hxb{50%{opacity:0}}
.hx .sub{color:#2fbf64;font-size:12.5px;margin:6px 0 18px;line-height:1.6}
.hx .warn{border:1px solid var(--r);color:var(--r);padding:8px 12px;margin:0 0 16px;font-size:12px;background:rgba(255,56,96,.06)}
.hx fieldset{border:1px solid #0f5a30;margin:0 0 18px;padding:14px 16px;position:relative;background:rgba(0,20,8,.55)}
.hx legend{padding:0 8px;color:var(--g);font-size:12px;letter-spacing:2px;text-transform:uppercase}
.hx legend::before{content:"[+] "}
.hx .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}
.hx label{display:block;font-size:11px;color:#2fbf64;margin-bottom:4px;text-transform:uppercase;letter-spacing:1px}
.hx input,.hx textarea,.hx select{width:100%;background:#010403;border:1px solid #0f5a30;color:var(--g);padding:9px 10px;font:inherit;font-size:13px;border-radius:2px;outline:none}
.hx input:focus,.hx textarea:focus,.hx select:focus{border-color:var(--g);box-shadow:0 0 10px rgba(57,255,122,.35)}
.hx input::placeholder{color:#17703a}
.hx .btn{background:transparent;border:1px solid var(--g);color:var(--g);padding:9px 16px;font:inherit;font-size:12.5px;letter-spacing:1px;text-transform:uppercase;cursor:pointer;border-radius:2px}
.hx .btn:hover{background:var(--g);color:#000;box-shadow:0 0 14px var(--g)}
.hx .btn.red{border-color:var(--r);color:var(--r)}.hx .btn.red:hover{background:var(--r);color:#000;box-shadow:0 0 14px var(--r)}
.hx .btn[disabled]{opacity:.4;cursor:wait}
.hx table{width:100%;border-collapse:collapse;font-size:12.5px}
.hx th{text-align:left;color:#2fbf64;font-weight:400;border-bottom:1px solid #0f5a30;padding:8px;text-transform:uppercase;font-size:11px;letter-spacing:1px}
.hx td{padding:9px 8px;border-bottom:1px dashed #0b3b20;vertical-align:top}
.hx .tag{display:inline-block;border:1px solid var(--g);padding:1px 7px;font-size:11px;text-transform:uppercase}
.hx .tag.bad{border-color:var(--r);color:var(--r)}
.hx .muted{color:#2a8a4c}
.hx .logo{display:flex;gap:10px;align-items:center}
.hx .logo img{width:44px;height:44px;object-fit:contain;border:1px solid #0f5a30;background:#000}
.hx .logo .ph{width:44px;height:44px;border:1px dashed #0f5a30;display:grid;place-items:center;color:#17703a;font-size:10px}
.hx .bar{display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-bottom:6px}
.hx .log{background:#000;border:1px solid #0f5a30;padding:10px;font-size:12px;white-space:pre-wrap;color:#7dffae}
`;
