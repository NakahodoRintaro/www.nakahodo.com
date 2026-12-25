import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {weld,simplifyPrimitive,meshopt,prune,dedup,unpartition} from '@gltf-transform/functions';import {MeshoptSimplifier,MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
await MeshoptSimplifier.ready;await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const d=await io.read('Robonaut2.glb'),r=d.getRoot();
r.listNodes().find(n=>n.getName()==='R2.Hips').dispose();
for(const m of r.listMeshes())for(const p of m.listPrimitives())for(const s of p.listSemantics())if(!['POSITION','NORMAL'].includes(s))p.setAttribute(s,null);
await d.transform(weld());let a=0,b=0;
for(const n of r.listNodes()){const m=n.getMesh();if(!m)continue;const k=n.getName(),ratio=/Hand/.test(k)?.42:/Head|Neck|Chest|Bicep|Elbow|Shoulder/.test(k)?.9:/Torso|Backpack/.test(k)?.5:.22;for(const p of m.listPrimitives()){a+=p.getIndices().getCount()/3;simplifyPrimitive(p,{simplifier:MeshoptSimplifier,ratio,error:.004});b+=p.getIndices().getCount()/3;
 if(k.startsWith('R2_Hand')){// 面の向きを体積の符号で調べ、内向きなら外へ返す
  const i=p.getIndices(),v=i.getArray().slice(),P=p.getAttribute('POSITION').getArray(),N=p.getAttribute('NORMAL'),n=N.getArray().slice();let vol=0,agree=0;
  for(let q=0;q<v.length;q+=3){const [A,B,C]=[v[q]*3,v[q+1]*3,v[q+2]*3],a=[P[A],P[A+1],P[A+2]],e=[P[B]-a[0],P[B+1]-a[1],P[B+2]-a[2]],f=[P[C]-a[0],P[C+1]-a[1],P[C+2]-a[2]],c=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];vol+=a[0]*c[0]+a[1]*c[1]+a[2]*c[2];agree+=c[0]*n[A]+c[1]*n[A+1]+c[2]*n[A+2]}
  console.log(k,'体積',vol.toFixed(4),'法線の一致',agree.toFixed(3),'scale',n.length,'node',d.getRoot().listNodes().find(x=>x.getName()===k).getScale());
  if(vol<0){for(let q=0;q<v.length;q+=3){const t=v[q];v[q]=v[q+1];v[q+1]=t}i.setArray(v)}
  if(agree*vol<0)0;if((vol<0)!==(agree<0)){} if(Math.sign(agree)*Math.sign(vol)*1<0&&vol>0||agree>0&&vol<0){p.getAttribute('NORMAL').setArray(n.map(x=>-x))}}}}
await d.transform(prune(),dedup({propertyTypes:['Accessor','Mesh']}),unpartition(),meshopt({encoder:MeshoptEncoder,level:'high'}));await io.write('out/robot.glb',d);console.log('三角形',a|0,'→',b|0);
