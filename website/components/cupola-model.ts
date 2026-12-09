import * as T from 'three';

/** Visual reconstruction, not a structural or engineering model of the ISS Cupola. */
export function createCupola() {
  const cabin=new T.Group();
  const ceramic=new T.MeshStandardMaterial({color:0xb7bfc3,roughness:.66,metalness:.34,side:T.DoubleSide});
  const aluminum=new T.MeshStandardMaterial({color:0x798892,roughness:.42,metalness:.55,side:T.DoubleSide});
  const seal=new T.MeshStandardMaterial({color:0x161e25,roughness:.88,side:T.DoubleSide});
  const trim=new T.MeshStandardMaterial({color:0xabbfc5,roughness:.33,metalness:.56,side:T.DoubleSide});
  const shadow=new T.MeshStandardMaterial({color:0x313a42,roughness:.7,side:T.DoubleSide});
  const glass=new T.MeshBasicMaterial({color:0x8ebfd6,transparent:true,opacity:.10,side:T.DoubleSide,depthWrite:false});
  const amber=new T.MeshBasicMaterial({color:0xd99256});
  // A tiny shared brushed-aluminum map breaks up panels without adding a network asset.
  const grit=new Uint8Array(128*128*4);
  let random=98761;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    random=(Math.imul(random,1103515245)+12345)>>>0;
    const shade=110+Math.floor(12*Math.sin(y*7.3)+24*(random/4294967296));
    const index=(y*128+x)*4;grit[index]=grit[index+1]=grit[index+2]=shade;grit[index+3]=255;
  }
  const brushed=new T.DataTexture(grit,128,128,T.RGBAFormat);
  brushed.wrapS=brushed.wrapT=T.RepeatWrapping;brushed.repeat.set(1.7,1.7);
  brushed.magFilter=T.LinearFilter;brushed.minFilter=T.LinearMipmapLinearFilter;brushed.generateMipmaps=true;brushed.needsUpdate=true;
  aluminum.bumpMap=brushed;aluminum.bumpScale=.017;ceramic.bumpMap=brushed;ceramic.bumpScale=.008;
  const s=(r:number,a:number)=>new T.Vector2(r*Math.cos(a),r*Math.sin(a));

  function metalRing(inner:number,outer:number,z:number,depth:number,material:T.Material,segments=72) {
    const shape=new T.Shape();
    shape.absarc(0,0,outer,0,Math.PI*2,false);
    const aperture=new T.Path();aperture.absarc(0,0,inner,0,Math.PI*2,true);shape.holes.push(aperture);
    const mesh=new T.Mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.033,bevelSize:.029,bevelSegments:2,curveSegments:segments/2}),material);
    mesh.position.z=z;cabin.add(mesh);
  }
  metalRing(1.03,1.44,0,.17,ceramic);
  metalRing(1.025,1.17,.17,.08,aluminum);
  metalRing(1.015,1.075,.23,.064,seal);
  metalRing(1.079,1.10,.302,.014,trim);
  metalRing(1.44,1.49,.045,.10,shadow);
  metalRing(1.256,1.267,.205,.009,shadow);
  const pane=new T.Mesh(new T.RingGeometry(1.005,1.032,72),glass);pane.position.z=.25;cabin.add(pane);
  const bolts=new T.InstancedMesh(new T.CylinderGeometry(.032,.032,.021,6).rotateX(Math.PI/2),trim,30);
  const bolt=new T.Matrix4();
  for(let i=0;i<30;i++){const p=s(1.335,i*Math.PI/15);bolt.makeTranslation(p.x,p.y,.213);bolts.setMatrixAt(i,bolt);}
  cabin.add(bolts);

  // Six lateral panes between machined ribs; bevel and offset put the metal in relief.
  const face=(vertices:T.Vector3[])=>{
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices.flatMap(v=>[v.x,v.y,v.z]),3));geo.setIndex([0,1,2,0,2,3]);geo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));geo.computeVertexNormals();return geo;
  };
  const width=Math.PI/3;
  const ring=(r:number,a:number,z:number)=>new T.Vector3(r*Math.cos(a),r*Math.sin(a),z);
  const ribGeometry=new T.BoxGeometry(1,1,1);
  function rib(a:T.Vector3,b:T.Vector3,w:number,thickness:number,material:T.Material){
    const mesh=new T.Mesh(ribGeometry,material);mesh.position.copy(a).lerp(b,.5);
    mesh.scale.set(w,thickness,a.distanceTo(b));mesh.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),b.clone().sub(a).normalize());
    cabin.add(mesh);return mesh;
  }
  for(let j=0;j<6;j++){
    const mid=j*width+Math.PI/6, a=mid-width/2,b=mid+width/2;
    const paneVertices=[ring(1.50,a+.083,.075),ring(1.50,b-.083,.075),ring(3.13,b-.079,1.48),ring(3.13,a+.079,1.48)];
    const gl=new T.Mesh(face(paneVertices),glass);cabin.add(gl);
    const backing=[ring(3.12,a,1.45),ring(3.12,b,1.45),ring(4.42,b,2.92),ring(4.42,a,2.92)];
    cabin.add(new T.Mesh(face(backing),ceramic));
    const pillar=rib(ring(1.415,a,.06),ring(3.22,a,1.63),.26,.23,aluminum);
    pillar.rotateZ(a);
    rib(ring(1.46,a,.19),ring(3.25,a,1.75),.077,.092,seal).rotateZ(a);
    rib(ring(1.62,a+.047,.28),ring(3.18,a+.026,1.66),.034,.041,trim).rotateZ(a);
    for(const r of [1.85,2.25,2.67,3.02]){
      const p=ring(r,a-.036,.29+(r-1.46)*.91);
      rib(p,p.clone().add(new T.Vector3(.05*Math.sin(a),-.05*Math.cos(a),.016)),.05,.055,trim).rotateZ(a);
    }
    rib(backing[0],backing[1],.14,.20,shadow);
    rib(ring(3.25,a+.09,1.62),ring(3.25,b-.09,1.62),.10,.13,trim);
    rib(backing[0],backing[3],.22,.18,shadow).rotateZ(a);
    rib(ring(3.35,mid-.11,1.80),ring(3.71,mid-.11,2.22),.041,.061,amber).rotateZ(mid);
  }
  return cabin;
}
