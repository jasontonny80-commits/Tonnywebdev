// Consumer unit (fuse box) model.
import * as THREE from 'three';
import { addWire, breakerTex, canvasTex, darkPlasticMat, greySwitchMat, headerTex, metalScrewMat, plasticInnerMat, plasticWhiteMat, testTex, warnTex } from './textures.js';

export function makeConsumerUnit() {
const unitGroup = new THREE.Group();

const boxW=6.4, boxH=7.2, boxD=1.4;

const backPlate = new THREE.Mesh(new THREE.BoxGeometry(boxW,boxH,.25), plasticInnerMat);
backPlate.position.z=-.45; backPlate.castShadow=true; backPlate.receiveShadow=true; unitGroup.add(backPlate);

const wt=.42;
const frameTop = new THREE.Mesh(new THREE.BoxGeometry(boxW,wt,boxD), plasticWhiteMat);
frameTop.position.set(0,boxH/2-wt/2,0); frameTop.castShadow=true; frameTop.receiveShadow=true; unitGroup.add(frameTop);
const frameBottom = new THREE.Mesh(new THREE.BoxGeometry(boxW,wt,boxD), plasticWhiteMat);
frameBottom.position.set(0,-boxH/2+wt/2,0); frameBottom.castShadow=true; frameBottom.receiveShadow=true; unitGroup.add(frameBottom);
const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(wt,boxH,boxD), plasticWhiteMat);
frameLeft.position.set(-boxW/2+wt/2,0,0); frameLeft.castShadow=true; frameLeft.receiveShadow=true; unitGroup.add(frameLeft);
const frameRight = new THREE.Mesh(new THREE.BoxGeometry(wt,boxH,boxD), plasticWhiteMat);
frameRight.position.set(boxW/2-wt/2,0,0); frameRight.castShadow=true; frameRight.receiveShadow=true; unitGroup.add(frameRight);

const headerMat = new THREE.MeshStandardMaterial({ map:headerTex(), roughness:.35 });
const headerPlate = new THREE.Mesh(new THREE.BoxGeometry(boxW-.12,1.15,.22),
  [plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,headerMat,plasticWhiteMat]);
headerPlate.position.set(0,boxH/2-.62,boxD/2-.1); headerPlate.castShadow=true; unitGroup.add(headerPlate);

// Corner holes
[[-2.6,2.2],[0,2.2],[2.6,2.2],[-2.6,-3],[0,-3],[2.6,-3]].forEach(([hx,hy])=>{
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.5,16),
    new THREE.MeshStandardMaterial({ color:0x555, roughness:.8 }));
  hole.rotation.x=Math.PI/2; hole.position.set(hx,hy,.25); unitGroup.add(hole);
});

// Door
const doorGroup = new THREE.Group();
doorGroup.position.set(-boxW/2-.05,0,boxD/2-.05);
doorGroup.rotation.y = -Math.PI*0.42; unitGroup.add(doorGroup);
const doorW=5.4, doorH=6.8, doorD=.16;
const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(doorW,doorH,doorD), plasticWhiteMat);
doorMesh.position.set(-doorW/2,0,.05); doorMesh.castShadow=true; doorMesh.receiveShadow=true; doorGroup.add(doorMesh);
const doorLip = new THREE.Mesh(new THREE.BoxGeometry(doorW-.3,doorH-.3,.08), plasticInnerMat);
doorLip.position.set(-doorW/2,0,-.04); doorGroup.add(doorLip);
const warningSticker = new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.2),
  new THREE.MeshStandardMaterial({ map:warnTex(), roughness:.4 }));
warningSticker.position.set(-doorW/2-.3,.2,-.085); warningSticker.rotation.y=Math.PI; warningSticker.scale.x=-1;
doorGroup.add(warningSticker);

// Main Switch 100A
const mainSwitchGroup = new THREE.Group();
mainSwitchGroup.position.set(-1.45,.35,.15); unitGroup.add(mainSwitchGroup);
mainSwitchGroup.add(new THREE.Mesh(new THREE.BoxGeometry(2.45,3.2,.85), plasticInnerMat));
const msBezel = new THREE.Mesh(new THREE.BoxGeometry(2.05,1.65,.25), plasticWhiteMat);
msBezel.position.set(0,.35,.42); mainSwitchGroup.add(msBezel);
const msBlack = new THREE.Mesh(new THREE.BoxGeometry(1.75,1.25,.35), darkPlasticMat);
msBlack.position.set(0,.35,.52); mainSwitchGroup.add(msBlack);

const msLabelMat = new THREE.MeshBasicMaterial({ map:canvasTex(256,128,(ctx,w,h)=>{
  ctx.fillStyle='#18191c'; ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#f0f0f0'; ctx.font='bold 28px Arial'; ctx.textAlign='center';
  ctx.fillText('MAIN SWITCH',w/2,50); ctx.fillText('100A',w/2,88);
})});
const msLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.4,.65), msLabelMat);
msLabel.position.set(0,.62,.71); mainSwitchGroup.add(msLabel);

const mainToggleGroup = new THREE.Group();
mainToggleGroup.position.set(0,.32,.65); mainSwitchGroup.add(mainToggleGroup);
const mainBar = new THREE.Mesh(new THREE.BoxGeometry(.65,.32,.55), darkPlasticMat);
mainBar.position.z=.2; mainBar.castShadow=true; mainToggleGroup.add(mainBar);
for(let i=-1;i<=1;i++){
  const ridge=new THREE.Mesh(new THREE.BoxGeometry(.12,.34,.1), greySwitchMat);
  ridge.position.set(i*.18,0,.48); mainToggleGroup.add(ridge);
}

// Breaker Grid
const breakerGroup = new THREE.Group();
breakerGroup.position.set(1.25,.35,.15); unitGroup.add(breakerGroup);
breakerGroup.add(new THREE.Mesh(new THREE.BoxGeometry(2.6,3.8,.85), plasticInnerMat));

const lightRowGroup = new THREE.Group();
lightRowGroup.position.set(0,1.1,0); breakerGroup.add(lightRowGroup);
[-0.8,0,0.8].forEach(sx=>{
  const s=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.15,14), metalScrewMat);
  s.rotation.x=Math.PI/2; s.position.set(sx,.68,.45); lightRowGroup.add(s);
});
const lightLabelMat = new THREE.MeshStandardMaterial({ map:breakerTex('Lighting Circuit','6A','B6 6A','Type B 6A'), roughness:.4 });
const lightLabel = new THREE.Mesh(new THREE.BoxGeometry(1.65,.68,.1),
  [plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,lightLabelMat,plasticWhiteMat]);
lightLabel.position.set(-.4,.25,.44); lightRowGroup.add(lightLabel);

const testLabelMat = new THREE.MeshStandardMaterial({ map:testTex(), roughness:.4 });
const topTest = new THREE.Mesh(new THREE.BoxGeometry(.72,.68,.1),
  [plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,testLabelMat,plasticWhiteMat]);
topTest.position.set(.82,.25,.44); lightRowGroup.add(topTest);

const lightToggles=[];
[-0.75,-0.03,0.82].forEach(tx=>{
  const tg=new THREE.Group(); tg.position.set(tx,-.18,.48);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(.48,.26,.45), greySwitchMat);
  bar.position.z=.18; bar.castShadow=true; tg.add(bar);
  lightRowGroup.add(tg); lightToggles.push(tg);
});

const socketRowGroup = new THREE.Group();
socketRowGroup.position.set(0,-.85,0); breakerGroup.add(socketRowGroup);
const divider = new THREE.Mesh(new THREE.BoxGeometry(2.55,.06,.1), plasticWhiteMat);
divider.position.set(0,.55,.44); socketRowGroup.add(divider);
const socketLabelMat = new THREE.MeshStandardMaterial({ map:breakerTex('Socket Circuit','32A','B32 32A','Type B 32A'), roughness:.4 });
const socketLabel = new THREE.Mesh(new THREE.BoxGeometry(1.65,.68,.1),
  [plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,socketLabelMat,plasticWhiteMat]);
socketLabel.position.set(-.4,.25,.44); socketRowGroup.add(socketLabel);
const bottomTest = new THREE.Mesh(new THREE.BoxGeometry(.72,.68,.1),
  [plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,plasticWhiteMat,testLabelMat,plasticWhiteMat]);
bottomTest.position.set(.82,.25,.44); socketRowGroup.add(bottomTest);

const socketToggles=[];
[-0.75,-0.03,0.82].forEach(tx=>{
  const tg=new THREE.Group(); tg.position.set(tx,-.18,.48);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(.48,.26,.45), greySwitchMat);
  bar.position.z=.18; bar.castShadow=true; tg.add(bar);
  socketRowGroup.add(tg); socketToggles.push(tg);
});
[-0.8,0,0.8].forEach(sx=>{
  const s=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.15,14), metalScrewMat);
  s.rotation.x=Math.PI/2; s.position.set(sx,-1.45,.45); socketRowGroup.add(s);
});

// Terminal Block
const termBlock = new THREE.Mesh(new THREE.BoxGeometry(2.6,.45,.65),
  new THREE.MeshStandardMaterial({ color:0xaeb2b6, roughness:.5 }));
termBlock.position.set(-1.35,-2.15,.2); unitGroup.add(termBlock);
const earthSticker = new THREE.Mesh(new THREE.BoxGeometry(.35,.38,.05),
  new THREE.MeshStandardMaterial({ color:0xd4c430, roughness:.4 }));
earthSticker.position.set(-1.1,-2.15,.54); unitGroup.add(earthSticker);

addWire(unitGroup,[[-2.1,-2.15,.1],[-2,-2.8,0],[-1.9,-3.4,-.1]],0x7a7d80,.085);
addWire(unitGroup,[[-1.65,-2.15,.1],[-1.4,-2.7,0],[-.8,-3.4,-.1]],0x7a7d80,.085);
addWire(unitGroup,[[-1.1,-2.15,.1],[-.9,-2.6,.05],[-.45,-3.4,-.1]],0xd4a017,.085);
addWire(unitGroup,[[-.6,1.6,-.15],[-.3,2.4,-.2],[.4,2.6,-.25]],0x7a7d80,.09);
addWire(unitGroup,[[.6,1.6,-.15],[.9,2.4,-.2],[1.3,2.6,-.25]],0x1d63b8,.09);
addWire(unitGroup,[[.8,-.9,.1],[.75,-1.7,.05],[.85,-3.4,-.1]],0x7a7d80,.085);
addWire(unitGroup,[[1.45,-.9,.1],[1.55,-1.8,.05],[1.45,-3.4,-.1]],0x1d63b8,.085);
addWire(unitGroup,[[2,-.9,.1],[2.05,-2,0],[1.95,-3.4,-.1]],0x1d63b8,.085);



  return { group: unitGroup, main: mainToggleGroup, light: lightToggles, socket: socketToggles };
}
