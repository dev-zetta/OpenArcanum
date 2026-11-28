// SPDX-License-Identifier: GPL-3.0-only
import type { ChromeTraceDocument } from "./trace";

function escapeEmbeddedJson(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export interface ProfilerHtmlOptions {
  readonly title?: string;
}

/** A dependency-free offline viewer embedded alongside the Chrome trace document. */
export function createProfilerHtml(
  trace: ChromeTraceDocument,
  options: ProfilerHtmlOptions = {},
): string {
  const title = escapeHtml(options.title ?? "SBGame MicroProfiler");
  const documentJson = escapeEmbeddedJson(trace);
  return String.raw`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
:root{color-scheme:dark;font-family:ui-monospace,"Cascadia Mono",monospace;background:#071019;color:#dce9ee}
*{box-sizing:border-box}body{margin:0;background:#071019;color:#dce9ee}header{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;min-height:50px;padding:8px 12px;border-bottom:1px solid #294150;background:#0a1722f5}h1{margin:0 12px 0 0;font:700 15px/1 system-ui,sans-serif;letter-spacing:.05em}button,input,select{border:1px solid #385363;background:#0e202d;color:#dce9ee;padding:6px 9px;font:inherit}button.active{border-color:#39d5ef;color:#74e9fb}input{min-width:170px}.summary{margin-left:auto;color:#8ca2ae;font-size:11px}main{padding:10px}.panel[hidden]{display:none}.canvas-shell{position:relative;overflow:hidden;border:1px solid #294150;background:#050b11}canvas{display:block;width:100%;height:520px}.tip{position:fixed;display:none;z-index:5;max-width:520px;padding:7px 9px;border:1px solid #39d5ef;background:#061019ed;pointer-events:none;white-space:pre-wrap;font-size:11px}table{width:100%;border-collapse:collapse;font-size:12px}th,td{padding:6px 8px;border-bottom:1px solid #1e3441;text-align:left}th{position:sticky;top:50px;background:#0b1a25;color:#8ca2ae}tbody tr:hover{background:#102633}.spark{width:220px;height:38px;background:#050b11}.warn{color:#ffd16c}.error{color:#ff7f73}.muted{color:#768d99}.empty{padding:40px;text-align:center;color:#768d99}
</style>
</head>
<body>
<header><h1>${title}</h1><button data-tab="timeline" class="active">Timeline</button><button data-tab="timers">Timers</button><button data-tab="counters">Counters</button><button data-tab="logs">Logs</button><input id="search" type="search" placeholder="Search events"><select id="thread"><option value="">All threads</option></select><select id="category"><option value="">All categories</option></select><select id="level"><option value="">All levels</option><option>debug</option><option>info</option><option>warn</option><option>error</option></select><span class="summary" id="summary"></span></header>
<main>
<section class="panel" data-panel="timeline"><div class="canvas-shell"><canvas id="timeline"></canvas></div><p class="muted">Wheel: zoom · drag: pan · double-click: reset</p></section>
<section class="panel" data-panel="timers" hidden><table><thead><tr><th>Timer</th><th>Category</th><th>Thread</th><th>Calls</th><th>Inclusive ms</th><th>Exclusive ms</th><th>p95 ms</th><th>Max ms</th></tr></thead><tbody id="timers"></tbody></table></section>
<section class="panel" data-panel="counters" hidden><table><thead><tr><th>Counter</th><th>Category</th><th>Thread</th><th>Samples</th><th>Latest</th><th>Min</th><th>Max</th><th>Unit</th><th>History</th></tr></thead><tbody id="counters"></tbody></table></section>
<section class="panel" data-panel="logs" hidden><table><thead><tr><th>Time</th><th>Level</th><th>Context</th><th>Event</th><th>Fields</th></tr></thead><tbody id="logs"></tbody></table></section>
</main><div class="tip" id="tip"></div>
<script id="trace" type="application/json">${documentJson}</script>
<script>
(()=>{"use strict";
const trace=JSON.parse(document.getElementById("trace").textContent);const events=trace.traceEvents||[];const meta=new Map(),threadNames=new Map();
for(const e of events){if(e.ph!=="M")continue;const key=e.pid+":"+e.tid;if(e.name==="thread_name")threadNames.set(key,e.args?.name||key);if(e.name==="process_name")meta.set(e.pid,e.args?.name||String(e.pid));}
const timed=events.filter(e=>e.ph==="X"&&Number.isFinite(e.ts)&&Number.isFinite(e.dur));const counters=events.filter(e=>e.ph==="C"&&Number.isFinite(e.ts));const logs=events.filter(e=>e.ph==="i"&&e.cat==="log");const starts=events.filter(e=>Number.isFinite(e.ts)).map(e=>e.ts),ends=timed.map(e=>e.ts+e.dur);const globalStart=Math.min(...starts,0),globalEnd=Math.max(...ends,...starts,globalStart+1);let viewStart=globalStart,viewEnd=globalEnd,dragX=null,filter="",threadFilter="",categoryFilter="",levelFilter="";
const summary=document.getElementById("summary");summary.textContent=((globalEnd-globalStart)/1e6).toFixed(2)+" s · "+timed.length+" spans · "+counters.length+" counters · "+logs.length+" logs";
const matches=e=>(!filter||((e.name||"")+" "+(e.cat||"")+" "+(threadNames.get(e.pid+":"+e.tid)||"")+" "+JSON.stringify(e.args||{})).toLowerCase().includes(filter))&&(!threadFilter||e.pid+":"+e.tid===threadFilter)&&(!categoryFilter||e.cat===categoryFilter)&&(!levelFilter||e.args?.level===levelFilter);
document.querySelectorAll("button[data-tab]").forEach(button=>button.addEventListener("click",()=>{document.querySelectorAll("button[data-tab]").forEach(b=>b.classList.toggle("active",b===button));document.querySelectorAll("[data-panel]").forEach(p=>p.hidden=p.dataset.panel!==button.dataset.tab);if(button.dataset.tab==="timeline")draw();}));
document.getElementById("search").addEventListener("input",e=>{filter=e.target.value.trim().toLowerCase();draw();renderTables();});
const addOptions=(id,values,label)=>{const select=document.getElementById(id);for(const value of [...new Set(values)].sort()){const option=document.createElement("option");option.value=value;option.textContent=label(value);select.append(option);}select.addEventListener("change",()=>{if(id==="thread")threadFilter=select.value;else if(id==="category")categoryFilter=select.value;else levelFilter=select.value;draw();renderTables();});};addOptions("thread",events.filter(e=>Number.isFinite(e.pid)&&Number.isFinite(e.tid)).map(e=>e.pid+":"+e.tid),value=>threadNames.get(value)||value);addOptions("category",events.map(e=>e.cat).filter(Boolean),value=>value);document.getElementById("level").addEventListener("change",e=>{levelFilter=e.target.value;draw();renderTables();});
const colors=["#39d5ef","#f0a415","#2dcf9b","#cf71f2","#ff6b63","#62a5ff","#c7e05a","#e07baf"];const color=cat=>{let h=0;for(const c of cat||"")h=(h*31+c.charCodeAt(0))|0;return colors[Math.abs(h)%colors.length];};
const canvas=document.getElementById("timeline"),ctx=canvas.getContext("2d"),tip=document.getElementById("tip");let hit=[];
function resize(){const dpr=devicePixelRatio||1,w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}return {w,h};}
function draw(){const {w,h}=resize();ctx.fillStyle="#050b11";ctx.fillRect(0,0,w,h);hit=[];const lanes=[...new Set(timed.filter(matches).map(e=>e.pid+":"+e.tid))];const laneH=Math.max(34,(h-45)/Math.max(1,lanes.length)),labelW=150,span=Math.max(1,viewEnd-viewStart),x=t=>labelW+(t-viewStart)/span*(w-labelW-8);ctx.strokeStyle="#243b48";ctx.fillStyle="#8ca2ae";ctx.font="10px ui-monospace";for(let ms=0;ms<=Math.ceil(span/1000);ms+=Math.max(1,Math.pow(10,Math.floor(Math.log10(span/1000))-1))){const xx=x(viewStart+ms*1000);ctx.beginPath();ctx.moveTo(xx,24);ctx.lineTo(xx,h);ctx.stroke();ctx.fillText(ms+" ms",xx+2,12);}lanes.forEach((lane,li)=>{const y=28+li*laneH;ctx.fillStyle="#90a8b5";ctx.fillText(threadNames.get(lane)||lane,5,y+13);ctx.strokeStyle="#18303c";ctx.beginPath();ctx.moveTo(0,y+laneH-2);ctx.lineTo(w,y+laneH-2);ctx.stroke();for(const e of timed){if(e.pid+":"+e.tid!==lane||!matches(e)||e.ts+e.dur<viewStart||e.ts>viewEnd)continue;const xx=Math.max(labelW,x(e.ts)),right=Math.min(w,x(e.ts+e.dur)),yy=y+Math.min(20,e.args?.depth||0)*4,width=Math.max(1,right-xx);ctx.fillStyle=color(e.cat);ctx.fillRect(xx,yy,width,Math.max(3,laneH-8-Math.min(20,e.args?.depth||0)*4));if(width>45){ctx.fillStyle="#041018";ctx.fillText(e.name,xx+3,yy+11);}hit.push({x:xx,y:yy,w:width,h:Math.max(3,laneH-8),e});}});}
canvas.addEventListener("wheel",e=>{e.preventDefault();const r=canvas.getBoundingClientRect(),ratio=(e.clientX-r.left)/r.width,center=viewStart+(viewEnd-viewStart)*ratio,factor=e.deltaY>0?1.25:.8,next=Math.max(100,(viewEnd-viewStart)*factor);viewStart=center-next*ratio;viewEnd=viewStart+next;draw();},{passive:false});canvas.addEventListener("pointerdown",e=>{dragX=e.clientX;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect(),localX=e.clientX-r.left,localY=e.clientY-r.top;if(dragX!==null){const delta=(e.clientX-dragX)/r.width*(viewEnd-viewStart);viewStart-=delta;viewEnd-=delta;dragX=e.clientX;draw();return;}const found=hit.findLast(h=>localX>=h.x&&localX<=h.x+h.w&&localY>=h.y&&localY<=h.y+h.h);if(!found){tip.style.display="none";return;}tip.style.display="block";tip.style.left=Math.min(innerWidth-540,e.clientX+12)+"px";tip.style.top=Math.min(innerHeight-150,e.clientY+12)+"px";tip.textContent=found.e.name+"\n"+found.e.cat+" · "+(found.e.dur/1000).toFixed(3)+" ms\n"+JSON.stringify(found.e.args||{},null,2);});canvas.addEventListener("pointerup",()=>dragX=null);canvas.addEventListener("pointerleave",()=>{dragX=null;tip.style.display="none";});canvas.addEventListener("dblclick",()=>{viewStart=globalStart;viewEnd=globalEnd;draw();});addEventListener("resize",draw);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));const pct=(values,p)=>values.slice().sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]||0;
function timerRow(row){const e=row.e,values=row.values;return "<tr><td>"+esc(e.name)+"</td><td>"+esc(e.cat||"")+"</td><td>"+esc(threadNames.get(e.pid+":"+e.tid)||"")+"</td><td>"+values.length+"</td><td>"+values.reduce((a,b)=>a+b,0).toFixed(3)+"</td><td>"+row.exclusive.toFixed(3)+"</td><td>"+pct(values,.95).toFixed(3)+"</td><td>"+Math.max(...values).toFixed(3)+"</td></tr>";}
function spark(values){const width=220,height=38,min=Math.min(...values),max=Math.max(...values),range=Math.max(1e-9,max-min),points=values.map((value,index)=>(index/Math.max(1,values.length-1)*width).toFixed(1)+","+(height-2-(value-min)/range*(height-4)).toFixed(1)).join(" ");return '<svg class="spark" viewBox="0 0 '+width+' '+height+'" preserveAspectRatio="none"><polyline fill="none" stroke="#39d5ef" stroke-width="1.5" points="'+points+'"/></svg>';}
function counterRow(row){const e=row.e,values=row.values;return "<tr><td>"+esc(e.name)+"</td><td>"+esc(e.cat||"")+"</td><td>"+esc(threadNames.get(e.pid+":"+e.tid)||"")+"</td><td>"+values.length+"</td><td>"+values.at(-1)+"</td><td>"+Math.min(...values)+"</td><td>"+Math.max(...values)+"</td><td>"+esc(e.args?.unit||"")+"</td><td>"+spark(values)+"</td></tr>";}
function logRow(e){const level=esc(e.args?.level||"");return '<tr><td>'+((e.ts-globalStart)/1000).toFixed(3)+' ms</td><td class="'+level+'">'+level+'</td><td>'+esc(threadNames.get(e.pid+":"+e.tid)||"")+'</td><td>'+esc(e.name)+'</td><td><code>'+esc(JSON.stringify(e.args||{}))+'</code></td></tr>';}
function renderTables(){const filtered=timed.filter(matches),childUsBy=new Map(),byThread=new Map();for(const e of filtered){const thread=e.pid+":"+e.tid,list=byThread.get(thread)||[];list.push(e);byThread.set(thread,list);}for(const list of byThread.values()){list.sort((a,b)=>a.ts-b.ts||(a.args?.depth||0)-(b.args?.depth||0));const stack=[];for(const e of list){while(stack.length&&stack.at(-1).ts+stack.at(-1).dur<=e.ts)stack.pop();for(let index=stack.length-1;index>=0;index--){const parent=stack[index];if((parent.args?.depth||0)===(e.args?.depth||0)-1&&parent.ts+parent.dur>=e.ts+e.dur){childUsBy.set(parent,(childUsBy.get(parent)||0)+e.dur);break;}}stack.push(e);}}const timersBy=new Map();for(const e of filtered){const key=e.name+"|"+e.cat+"|"+e.pid+":"+e.tid;const row=timersBy.get(key)||{e,values:[],exclusive:0};row.values.push(e.dur/1000);row.exclusive+=Math.max(0,e.dur-(childUsBy.get(e)||0))/1000;timersBy.set(key,row);}document.getElementById("timers").innerHTML=[...timersBy.values()].sort((a,b)=>b.values.reduce((x,y)=>x+y,0)-a.values.reduce((x,y)=>x+y,0)).map(timerRow).join("")||'<tr><td colspan="8" class="empty">No matching timers</td></tr>';
const countersBy=new Map();for(const e of counters.filter(matches)){const key=e.name+"|"+e.cat+"|"+e.pid+":"+e.tid,row=countersBy.get(key)||{e,values:[]};row.values.push(Number(e.args?.value||0));countersBy.set(key,row);}document.getElementById("counters").innerHTML=[...countersBy.values()].map(counterRow).join("")||'<tr><td colspan="9" class="empty">No matching counters</td></tr>';
document.getElementById("logs").innerHTML=logs.filter(matches).map(logRow).join("")||'<tr><td colspan="5" class="empty">No matching logs</td></tr>';}
renderTables();draw();})();
</script></body></html>`;
}
