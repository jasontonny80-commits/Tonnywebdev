// Canvas textures, shared plastic materials and wire helper for the drawn models.
import * as THREE from 'three';

// ---------- drawn models: consumer unit and circular joint box ----------
export function canvasTex(w, h, draw){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const ctx=c.getContext('2d'); draw(ctx,w,h);
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t;
}
function plasterTex(){
  return canvasTex(512,512,(ctx)=>{
    ctx.fillStyle='#dedcd6'; ctx.fillRect(0,0,512,512);
    for(let i=0;i<40000;i++){
      const x=Math.random()*512,y=Math.random()*512,r=Math.random()*2+.5;
      const v=205+Math.floor(Math.random()*35);
      ctx.fillStyle=`rgba(${v},${v},${v-2},0.25)`;
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    }
  });
}
function bumpTex(){
  return canvasTex(512,512,(ctx)=>{
    ctx.fillStyle='#808080'; ctx.fillRect(0,0,512,512);
    for(let i=0;i<30000;i++){
      const x=Math.random()*512,y=Math.random()*512,r=Math.random()*3+.5;
      const v=100+Math.floor(Math.random()*60);
      ctx.fillStyle=`rgb(${v},${v},${v})`;
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    }
  });
}
export function headerTex(){
  return canvasTex(1024,160,(ctx,w,h)=>{
    ctx.fillStyle='#f5f6f8'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#d0d4dc'; ctx.lineWidth=6; ctx.strokeRect(4,4,w-8,h-8);
    ctx.fillStyle='#0d2b6b'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.font='900 62px Arial'; ctx.fillText('2 WAY CONSUMER UNIT', w/2, 62);
    ctx.font='700 31px Arial'; ctx.fillStyle='#1a2f5c';
    ctx.fillText('230V ~ 50Hz  |  100A  |  BS EN 61439-3  |  IP2XC', w/2, 120);
  });
}
export function warnTex(){
  return canvasTex(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#f4f5f7'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#111'; ctx.textAlign='left';
    ctx.font='900 34px Arial'; ctx.fillText('WARNING —',25,135);
    ctx.font='700 23px Arial'; ctx.fillText('ELECTRICAL EQUIPMENT.',25,185);
    ctx.font='700 22px Arial';
    ctx.fillText('ISOLATE SUPPLY BEFORE REMOVING COVER.',25,235);
    ctx.fillText('– Ensure periodic testing is carried out.',25,275);
    ctx.fillText('Do not remove this cover unless',25,315);
    ctx.fillText('competent.',25,355);
    ctx.strokeStyle='#ccc'; ctx.lineWidth=2;
    ctx.beginPath(); ctx.moveTo(25,385); ctx.lineTo(380,385); ctx.stroke();
  });
}
export function breakerTex(l1,l2,l3,l4){
  return canvasTex(256,160,(ctx,w,h)=>{
    ctx.fillStyle='#f5f6f8'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#ccc'; ctx.lineWidth=4; ctx.strokeRect(2,2,w-4,h-4);
    ctx.fillStyle='#1a1a1a'; ctx.textAlign='left';
    ctx.font='700 26px Arial'; ctx.fillText(l1,12,38); ctx.fillText(l2,12,68);
    ctx.font='600 20px Arial';
    if(l4){ ctx.fillText(l3,12,105); ctx.fillText(l4,128,105); } else ctx.fillText(l3,12,105);
  });
}
export function testTex(){
  return canvasTex(128,160,(ctx,w,h)=>{
    ctx.fillStyle='#f5f6f8'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#ccc'; ctx.lineWidth=4; ctx.strokeRect(2,2,w-4,h-4);
    ctx.fillStyle='#1a1a1a'; ctx.textAlign='center';
    ctx.font='700 24px Arial'; ctx.fillText('TEST',w/2,38);
    ctx.font='600 20px Arial'; ctx.fillText('6A',w/2,68);
  });
}

// --- Materials ---
export const plasticWhiteMat = new THREE.MeshStandardMaterial({ color:0xeeede8, roughness:.45, metalness:.02 });
export const plasticInnerMat = new THREE.MeshStandardMaterial({ color:0xe3e1da, roughness:.55, metalness:.02 });
export const darkPlasticMat = new THREE.MeshStandardMaterial({ color:0x18191c, roughness:.4, metalness:.1 });
export const greySwitchMat = new THREE.MeshStandardMaterial({ color:0x5a5d62, roughness:.45, metalness:.05 });
export const metalScrewMat = new THREE.MeshStandardMaterial({ color:0xb8bcc0, roughness:.25, metalness:.85 });
export const brassMat = new THREE.MeshStandardMaterial({ color:0xc9a646, roughness:.35, metalness:.8 });


export function addWire(parent, pts, color, r=.075){
  const curve = new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve,24,r,8,false),
    new THREE.MeshStandardMaterial({ color, roughness:.45 }));
  mesh.castShadow=true; parent.add(mesh);
}
