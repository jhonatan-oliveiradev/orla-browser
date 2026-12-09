import * as T from 'three';

export const colors={ dark:0x202a30, plate:0x88948f, pale:0xc2d1c8, warm:0xe5a664, blue:0x66888b };
type MaterialSet=ReturnType<typeof machinedMaterials>;
export function machinedMaterials() {
  const size=128,pixels=new Uint8Array(size*size*4);
  let seed=13243;
  const sample=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let y=0;y<size;y++){
    const grain=sample();
    for(let x=0;x<size;x++){
      const at=(y*size+x)*4;
      const value=Math.round(130+(grain-.5)*67+(sample()-.5)*48+(sample()<.011?-71:0));
      pixels.set([value,value,value,255],at);
    }
  }
  const finish=new T.DataTexture(pixels,size,size,T.RGBAFormat);
  finish.wrapS=finish.wrapT=T.RepeatWrapping;finish.repeat.set(1.4,1.4);
  finish.generateMipmaps=true;finish.minFilter=T.LinearMipmapLinearFilter;finish.magFilter=T.LinearFilter;finish.needsUpdate=true;
  const metal=(color:number, roughness:number,metalness:number)=>new T.MeshStandardMaterial({
    color,roughness,metalness,envMapIntensity:1.08,bumpMap:finish,bumpScale:metalness>.55?.028:.013,
  });
  return {dark:metal(colors.dark,.53,.72),plate:metal(colors.plate,.31,.82),pale:metal(colors.pale,.28,.7),
    warm:metal(colors.warm,.34,.71),blue:metal(colors.blue,.42,.64), ceramic:metal(0x283f3e,.55,.22),
    lamp:new T.MeshStandardMaterial({color:0xe2d3a4,emissive:0xb56f24,emissiveIntensity:.85,roughness:.36}),
    lens:new T.MeshPhysicalMaterial({color:0x799e97,roughness:.13,metalness:.55,clearcoat:1,clearcoatRoughness:.18,envMapIntensity:2}) };
}
function mesh(geo:T.BufferGeometry,mat:T.Material, group:T.Group,x=0,y=0,z=0){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);group.add(m);return m;
}
function slab(w:number,h:number,d:number,b:number){
  const s=new T.Shape(),x=w/2,y=h/2;
  s.moveTo(-x+b,-y);s.lineTo(x-b,-y);s.lineTo(x,-y+b);s.lineTo(x,y-b);s.lineTo(x-b,y);
  s.lineTo(-x+b,y);s.lineTo(-x,y-b);s.lineTo(-x,-y+b);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSegments:2,bevelSize:b*.21,bevelThickness:b*.25,curveSegments:1});
  g.translate(0,0,-d/2);return g;
}
function arc(r0:number,r1:number,a:number,b:number,d:number){
  const s=new T.Shape();
  const steps= Math.max(7,Math.ceil((b-a)*21));
  for(let i=0;i<=steps;i++){const q=a+(b-a)*i/steps;i===0?s.moveTo(r1*Math.cos(q),r1*Math.sin(q)):s.lineTo(r1*Math.cos(q),r1*Math.sin(q));}
  for(let i=steps;i>=0;i--){const q=a+(b-a)*i/steps;s.lineTo(r0*Math.cos(q),r0*Math.sin(q));}
  s.closePath();return new T.ExtrudeGeometry(s,{depth:d,bevelThickness:.045,bevelSize:.033,bevelSegments:2,curveSegments:1});
}
const TAU=Math.PI*2;
export function objective(m:MaterialSet) {
  const model=new T.Group(),plates:T.Mesh[]=[];
  for(let i=0;i<9;i++){
    const a=i*TAU/9,b=(i+1)*TAU/9;
    const part=mesh(arc(1.28,2.05,a+.029,b-.029,.35),i===1||i===6?m.blue:i===8?m.warm:m.plate,model,0,0,-.24);
    plates.push(part);
    mesh(arc(1.7,2.09,a+.055,b-.068,.06),m.pale,model,0,0,.13);
    mesh(arc(2.12,2.25,a+.13,b-.13,.22),m.dark,model,0,0,-.20);
    const c=(a+b)/2;
    const fastener=mesh(new T.CylinderGeometry(.08,.08,.08,6),m.dark,model,1.92*Math.cos(c),1.92*Math.sin(c),.24);
    fastener.rotation.x=Math.PI/2;
    mesh(new T.BoxGeometry(.09,.016,.015),m.pale,model,fastener.position.x,fastener.position.y,.29).rotation.z=c;
    for(let j=0;j<4;j++){
      const l=a+.12+j*.055;
      mesh(new T.BoxGeometry(.13,.025,.014),m.dark,model,1.81*Math.cos(l),1.81*Math.sin(l),.212).rotation.z=l;
    }
  }
  const barrel=new T.LatheGeometry([
    new T.Vector2(.92,-.54),new T.Vector2(1.17,-.54),new T.Vector2(1.29,-.42),new T.Vector2(1.29,.14),
    new T.Vector2(1.22,.33),new T.Vector2(.97,.33),new T.Vector2(.91,.19),new T.Vector2(.88,-.41),
  ],72);barrel.rotateX(Math.PI/2);
  mesh(barrel,m.dark,model);
  const lens=new T.SphereGeometry(.96,42,18,0,TAU,0,Math.PI/2);
  lens.rotateX(Math.PI/2);lens.scale(1,1,.29);
  mesh(lens,m.lens,model,0,0,.04);
  for(let j=0;j<4;j++){
    mesh(new T.TorusGeometry(1.02+j*.062,.016,7,90),j===1?m.warm:m.plate,model,0,0,.25+j*.022);
  }
  for(let i=0;i<7;i++){
    const a=i*TAU/7;
    const iris=mesh(arc(.51,.79,a+.04,a+.67,.031),i%2?m.dark:m.ceramic,model,0,0,.21);
    iris.rotation.z=.16;
  }
  const ring=mesh(new T.TorusGeometry(.41,.027,8,72),m.warm,model,0,0,.34);ring.rotation.y=.10;
  mesh(new T.CircleGeometry(.39,48),m.dark,model,0,0,.32);
  mesh(new T.CircleGeometry(.10,24),m.lamp,model,-.12,.08,.324);
  const ticks=new T.Group();model.add(ticks);
  const markers = new T.InstancedMesh(new T.BoxGeometry(.064,.011,.018),m.warm,60);
  const marker = new T.Object3D();
  for(let i=0;i<60;i++){
    const a=i*TAU/60;marker.position.set(2.47*Math.cos(a),2.47*Math.sin(a),-.12);
    marker.rotation.z=a;marker.scale.x=i%5===0?2:1;marker.updateMatrix();markers.setMatrixAt(i,marker.matrix);
  }
  ticks.add(markers);
  return {model,plates};
}
// Station props have their own silhouettes and repeat the optical head's hardware vocabulary.
export function instrument(index:number,m:MaterialSet){
  const g=new T.Group();
  if(index===0||index===1){
    const stack=index===0?3:2;
    for(let i=0;i<stack;i++){
      const board=new T.Group();
      board.position.set(index===0?(i-1)*.36:(i-.5)*1.4,index===0?(i-1)*.30:0,index===0?(i-1)*.4:0);
      board.rotation.y=index===0?-.14:-.10; g.add(board);
      const w=index===0?2.53:1.33,h=1.55;
      mesh(slab(w,h,.14,.10),m.plate,board);mesh(slab(w-.12,h-.13,.045,.08),m.ceramic,board,0,0,.10);
      mesh(slab(w-.26,.08,.025,.025),m.blue,board,0,.54,.15);
      for(let j=0;j<3;j++)mesh(slab(w*(.62-j*.09),.044,.016,.018),j===0?m.pale:m.blue,board,-.09,.26-j*.21,.155);
      mesh(slab(w*.28,.085,.025,.028),m.warm,board,-w*.22,-.44,.15);
    }
    if(index===1)mesh(slab(.10,1.82,.10,.04),m.warm,g,0,0,.21);
  }else if(index===2||index===3||index===4){
    const n=index===2?6:index===3?5:4;
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      mesh(arc(index===2?.64:.37,1.62,a+.08,a+TAU/n-.08,.23),i===0?m.warm:i%2?m.blue:m.plate,g,0,0,-.16);
    }
    mesh(new T.TorusGeometry(1.80,.033,9,88),m.pale,g,0,0,-.16);
    if(index===2){
      mesh(new T.SphereGeometry(.59,42,32).scale(1,1,.41),m.lens,g);
      [-.4,.4].forEach(x=>mesh(new T.BoxGeometry(.12,1.8,.04),m.warm,g,x,0,.14).rotation.z=x*.5);
    }else if(index===3){
      for(let i=0;i<5;i++)mesh(new T.TorusGeometry(.47+i*.099,.027,9,64),i===4?m.lamp:m.plate,g,0,0,.21+ i*.041);
      mesh(new T.CylinderGeometry(.19,.19,.42,8),m.dark,g,0,0,.14).rotation.x=Math.PI/2;
    }else{
      mesh(slab(.22,1.78,.15,.07),m.warm,g,0,0,.42).rotation.z=-.77;
      mesh(new T.TorusGeometry(.53,.095,11,48),m.lens,g,-.34,.38,.46);
    }
  }else{
    mesh(slab(2.95,1.76,.24,.22),m.ceramic,g);
    mesh(slab(1.1,.81,.13,.07),m.pale,g,.3,-.03,.19);
    mesh(slab(.95,.63,.06,.04),m.dark,g,.3,-.03,.28);
    for(let i=0;i<8;i++){
      const x=-1.11+i*.31;
      mesh(slab(.115,.25,.04,.03),m.warm,g,x,-.64,.18);
      mesh(slab(.115,.25,.04,.03),m.plate,g,x,.65,.18);
      if(i<4)mesh(slab(.41,.05,.016,.014),m.blue,g,-.79,.34-i*.22,.16);
    }
  }
  return g;
}
export function scanGeometry(model:T.Group){
  const positions:number[]=[], margins:number[]=[];
  const a=new T.Vector3(),b=new T.Vector3();
  model.updateMatrixWorld(true);
  model.traverse(o=>{
    if(!(o instanceof T.Mesh)||o instanceof T.InstancedMesh)return;
    const e=new T.EdgesGeometry(o.geometry,22);const p=e.getAttribute('position');
    for(let i=0;i<p.count;i+=2){
      a.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(p,i+1).applyMatrix4(o.matrixWorld);
      positions.push(a.x,a.y,a.z,b.x,b.y,b.z);
      const phase=T.MathUtils.clamp((Math.max(a.y,b.y)+2.4)/4.8,0,1);
      margins.push(phase,phase);
    }
    e.dispose();
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('phase',new T.Float32BufferAttribute(margins,1));
  return g;
}
