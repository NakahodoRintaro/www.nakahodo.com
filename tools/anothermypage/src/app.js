// nakahodo.com/anothermypage/ の3D。ページのスクロール位置を時刻 T に変えて、1つの舞台を動かす
// 5と6の間に、CM本編の区画(3Dは隠れる)がある
// T: 0 テレビ → 1 部品が集まる → 2 言葉 → 3 遊び → 4 現場 → 5 全身 → 6 作品のテレビ → 7 ロゴ
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import GLYPHS from './glyphs.json';

const $ = s => document.querySelector(s), root = document.documentElement, D2R = Math.PI / 180;
const cl = x => Math.min(1, Math.max(0, x)), seg = (x, a, b) => cl((x - a) / (b - a)), mix = (a, b, k) => a + (b - a) * k;
const io = x => x * x * (3 - 2 * x), out = x => 1 - (1 - x) ** 3, rnd = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SUN = 0xffc64a, PAPER = 0xecece8, BLUE = 0x1433ff;

const canvas = $('#stage');
let gl;
try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { root.classList.add('nogl'); }
if (gl) start();

function start() {
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1; gl.setClearColor(0x000000);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .05, 60); scene.add(cam);

  // ---- 映り込み用の小さなスタジオ。金属の見え方はこれで決まる ----
  {
    const s = new THREE.Scene(), panel = (col, k, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color(0x05070d);
    panel('#fff1de', 8, 5, 2.2, [-5, 4, 4]); panel('#b9c8ff', 6, 1.2, 6, [6, 1, 1]); panel('#ffffff', 5, 7, .7, [0, 6, 1]); panel('#ffb35c', 7, 1, 5, [-6, 0, -3]); panel('#3a52ff', 4, 6, 2, [3, -3, -6]); panel('#ffffff', 2, .5, 4, [2.6, 1, 6]);
    const p = new THREE.PMREMGenerator(gl); scene.environment = p.fromScene(s, .03).texture; p.dispose();
  }
  const key = new THREE.DirectionalLight(0xfff3e2, 2.0), rim = new THREE.DirectionalLight(0x6f8cff, 2.4), fill = new THREE.HemisphereLight(0xdfe4ff, 0x14100c, .3);
  key.position.set(-3, 4, 5); rim.position.set(4, 3, -4); scene.add(key, rim, fill);

  // ---- 星 ----
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [.12, .75], [.3, .3], [.6, .07], [1, 0]].forEach(([p, a]) => q.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const N = 1500, P = new Float32Array(N * 3), C = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const a = rnd(i) * 6.283, y = rnd(i + .3) * 2 - 1, r = 16 + 16 * rnd(i + .7), q = Math.sqrt(1 - y * y), b = .25 + .75 * rnd(i + .9) ** 3; P.set([Math.cos(a) * q * r, y * r, Math.sin(a) * q * r], i * 3); C.set(i % 11 ? [b * .86, b * .9, b] : [b, b * .78, b * .35], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: .26, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(stars);
  const halo = (col, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return m; };

  // ---- 3Dの文字。1文字ずつ別の部品 ----
  const shapesOf = d => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap(p => p.toShapes());
  const face = new THREE.MeshStandardMaterial({ color: PAPER, metalness: .15, roughness: .38 }), side = new THREE.MeshStandardMaterial({ color: SUN, metalness: .55, roughness: .3 });
  function word(id, depth = .2, gap = 0) {
    const g = new THREE.Group(), { w, g: list } = GLYPHS[id]; g.userData.w = w + gap;
    for (const [d, x] of list) {
      const geo = new THREE.ExtrudeGeometry(shapesOf(d), { depth: depth * 1000, bevelThickness: 14, bevelSize: 9, bevelSegments: 3, curveSegments: 10 }); geo.scale(.001, .001, .001); geo.computeBoundingBox();
      const cx = (geo.boundingBox.min.x + geo.boundingBox.max.x) / 2, m = new THREE.Mesh(geo, [face, side]); geo.translate(-cx, -.36, -depth / 2); m.position.set(x + cx - w / 2, .36, 0); if (gap) { m.position.x += (g.children.length ? .5 : -.5) * gap; } m.userData.x = m.position.x; g.add(m);
    }
    return g;
  }

  // ---- テレビ ----
  const tv = new THREE.Group(), shell = new THREE.MeshStandardMaterial({ color: 0xdedcd4, metalness: .05, roughness: .42 }), dark = new THREE.MeshStandardMaterial({ color: 0x0c0d11, metalness: .3, roughness: .45 }), gold = new THREE.MeshStandardMaterial({ color: SUN, metalness: .7, roughness: .28 });
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const SW = 1.6, SH = .9;
  add(tv, new RoundedBoxGeometry(2.16, 1.2, .62, 6, .13), shell, .14, 0, 0);
  add(tv, new RoundedBoxGeometry(1.5, .92, .4, 5, .16), shell, .14, 0, -.42);
  add(tv, new RoundedBoxGeometry(SW + .13, SH + .13, .08, 5, .04), dark, -.08, 0, .3);
  add(tv, new RoundedBoxGeometry(.25, 1.0, .05, 4, .024), dark, .98, 0, .3);
  const knob = new THREE.Group(); { const k = new THREE.CylinderGeometry(.085, .095, .08, 40); k.rotateX(Math.PI / 2); add(knob, k, gold); add(knob, new THREE.BoxGeometry(.018, .075, .02), dark, 0, .035, .045); } knob.position.set(.98, .33, .36); tv.add(knob);
  const knob2 = knob.clone(); knob2.scale.setScalar(.72); knob2.position.y = .1; tv.add(knob2);
  for (let i = 0; i < 7; i++) add(tv, new RoundedBoxGeometry(.16, .018, .02, 2, .008), shell, .98, -.1 - i * .052, .325);
  for (const x of [-.62, .9]) for (const z of [-.18, .18]) { const l = add(tv, new THREE.CylinderGeometry(.034, .02, .26, 20), gold, x, -.7, z); l.rotation.set(z * .8, 0, x < 0 ? -.16 : .16); }
  for (const s of [-1, 1]) { const a = new THREE.CylinderGeometry(.008, .008, .85, 10); a.translate(0, .425, 0); const m = add(tv, a, new THREE.MeshStandardMaterial({ color: 0xcfd2da, metalness: 1, roughness: .2 }), .14 + s * .05, .58, -.05); m.rotation.z = -s * .55; const b = add(m, new THREE.SphereGeometry(.026, 20, 14), gold, 0, .86, 0); b.name = 'tip'; }
  add(tv, new THREE.CylinderGeometry(.13, .17, .06, 40), dark, .14, .61, -.05);

  const tex = (src, fit) => { const t = new THREE.TextureLoader().load(src, i => { t.userData.a = i.image.width / i.image.height; ask(); }); t.colorSpace = THREE.SRGBColorSpace; t.userData = { a: 16 / 9, fit }; return t; };
  const poster = tex('loop.jpg', 1), video = $('#loop'), film = new THREE.VideoTexture(video); film.colorSpace = THREE.SRGBColorSpace; film.userData = { a: 16 / 9, fit: 1 };
  const works = [...document.querySelectorAll('.work')], pics = [];
  const scr = new THREE.ShaderMaterial({
    uniforms: { map: { value: poster }, a: { value: 16 / 9 }, fit: { value: 1 }, t: { value: 0 }, noise: { value: 0 }, dive: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;vec3 p=position;vec2 q=uv*2.-1.;p.z+=.05*(1.-q.x*q.x)*(1.-q.y*q.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    // 画面: 角の丸み、走査線、砂嵐、縦の流れ、ガラスのつや
    fragmentShader: `uniform sampler2D map;uniform float a,fit,t,noise,dive;varying vec2 u;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=u*2.-1.;vec2 e=abs(q)*vec2(1.7778,1.);float r=.13*(1.-dive);vec2 d=max(e-vec2(1.7778-r,1.-r),0.);if(length(d)>r&&dive<.98)discard;
        vec2 v=u;v.y=fract(v.y+noise*.35*sin(t*3.));v.x+=noise*.05*(h(vec2(floor(v.y*90.),floor(t*30.)))-.5);
        float k=a/1.7778;vec2 s=v-.5;if(fit>.5){s*=k>1.?vec2(1./k,1.):vec2(1.,k);}else{s*=k>1.?vec2(1.,k):vec2(1./k,1.);}s+=.5;
        vec3 c=(s.x<0.||s.x>1.||s.y<0.||s.y>1.)?vec3(.012,.014,.022):texture2D(map,s).rgb;
        c=mix(c,vec3(h(floor(u*vec2(320.,180.))+floor(t*24.))),noise*.85);
        float lines=mix(.9+.1*sin(u.y*560.),1.,dive);float vig=mix(1.-.35*dot(q*q,q*q)*.5,1.,dive);
        c*=lines*vig*1.12;c+=(1.-dive)*.05*smoothstep(.25,1.,u.y+u.x*.35-.35);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` });
  const screen = add(tv, new THREE.PlaneGeometry(SW, SH, 40, 24), scr, -.08, 0, .345), spill = halo(0x5570ff, 5); spill.position.set(-.08, 0, -1.1); spill.material.opacity = .07; tv.add(spill); scene.add(tv);
  const show = (t, noise = 0) => { const u = scr.uniforms; u.map.value = t; u.a.value = t.userData.a; u.fit.value = t.userData.fit; u.noise.value = noise; };
  const n1 = word('name1'), n2 = word('name2'), name = new THREE.Group(); name.add(n1, n2); scene.add(name);

  // ---- 章の後ろに立つ大きな言葉。カメラについて動き、ロボットの奥に見える ----
  const big = ['kotoba', 'asobi', 'genba'].map(id => { const w = word(id, .16, .3); w.visible = false; cam.add(w); return w; });

  // ---- ロゴ(円と弧と太陽) ----
  const logo = new THREE.Group(); {
    const ex = (d, m) => { const g = new THREE.ExtrudeGeometry(shapesOf(d), { depth: 22, bevelThickness: 2.4, bevelSize: 1.6, bevelSegments: 4, curveSegments: 60 }); g.scale(.01, -.01, .01); g.translate(0, 0, -.11); const i = g.index; const a = g.attributes.position; if (!i) { for (const k of ['position', 'normal', 'uv']) { const v = g.attributes[k], s = v.itemSize, A = v.array; for (let q = 0; q < A.length; q += 3 * s) for (let j = 0; j < s; j++) { const z = A[q + j]; A[q + j] = A[q + s + j]; A[q + s + j] = z; } } g.computeVertexNormals(); } logo.add(new THREE.Mesh(g, m)); };
    const lm = new THREE.MeshStandardMaterial({ color: PAPER, metalness: .25, roughness: .3 });
    ex('M-70.162 71.256A100 100 0 0 1 48.324 -87.549A46.200 46.200 0 0 0 27.515 0.983A169.800 169.800 0 0 0 -70.162 71.256Z', lm); ex('M-64.166 76.699A161.8 161.8 0 0 1 99.836 5.729A100 100 0 0 1 -64.166 76.699Z', lm);
    const s = add(logo, new THREE.SphereGeometry(.365, 48, 32), new THREE.MeshBasicMaterial({ color: SUN, toneMapped: false }), .45871, .41414, 0); { const g = halo(0xffa640, 2.6); g.material.opacity = .3; s.add(g); }; logo.visible = false; scene.add(logo);
  }

  // ---- ロボット ----
  const bot = new THREE.Group(), parts = [], joints = {}; let botReady = false; bot.visible = false; scene.add(bot);
  const M = (o) => new THREE.MeshStandardMaterial(o), mats = {
    'R2.WhiteCloth.Generic': M({ color: 0xd9dbe0, roughness: .5, metalness: .02 }), 'R2.WhiteCloth.Arm': M({ color: 0xc4c7cf, roughness: .62, metalness: .02 }), 'R2.ChestCover': M({ color: 0xe4e5e8, roughness: .38, metalness: .05 }), 'R2.Backpack': M({ color: 0x5b5f69, roughness: .5, metalness: .2 }),
    'R2.GoldMetal': M({ color: 0xb9802f, roughness: .26, metalness: 1 }), 'R2.GoldMetal.Head': M({ color: 0xd09a45, roughness: .2, metalness: 1 }), 'Visor.001': M({ color: 0x030304, roughness: .05, metalness: .7 }), BlueLights: M({ color: 0x050a20, emissive: 0x2f55ff, emissiveIntensity: 1, toneMapped: false }),
    BlackMetal: M({ color: 0x15161a, roughness: .35, metalness: .8 }), GreyMetal: M({ color: 0x8b8d95, roughness: .3, metalness: .9 }), 'Chrome.Rough': M({ color: 0xd5d7dd, roughness: .2, metalness: 1 }), WhitePlastic: M({ color: 0xe8e8ea, roughness: .35 }) }, joint = M({ color: 0x24262c, roughness: .4, metalness: .6 });
  const orb = new THREE.Group(); { add(orb, new THREE.SphereGeometry(.075, 40, 28), new THREE.MeshBasicMaterial({ color: 0xffd47a, toneMapped: false })); { const g = halo(0xff9c3a, 1.0); g.material.opacity = .32; orb.add(g); } orb.visible = false; scene.add(orb); }
  const dawn = halo(0xff9440, 7); dawn.position.set(0, 1.4, -3); dawn.material.opacity = 0; scene.add(dawn);
  const orbLight = new THREE.PointLight(0xffb45c, 0, 4, 1.6); orb.add(orbLight);
  // 部位の名前 → 紹介の区分
  const body = {}, skins = {}, keyOf = n => /Backpack/.test(n) ? 'back' : /Foot|EndEffector/.test(n) ? 'foot' : /Knee|Hips/.test(n) ? 'leg' : /Head|Neck/.test(n) ? 'head' : /(Bicep|Elbow|HandCover)R/.test(n) ? 'right' : /(Bicep|Elbow|HandCover)L/.test(n) ? 'left' : 'chest';
  // [見る点(ロボット座標), 距離, 体の向き]
  const LOOK = { head: [[0, 2.24, 0], 2.3, 0], eye: [[0, 2.22, .1], 1.7, .12], ear: [[.1, 2.24, 0], 1.9, -1.15], chest: [[0, 1.76, 0], 2.9, 0], right: [[-.45, 1.5, .1], 2.9, .45], left: [[.45, 1.5, .1], 2.9, -.45], back: [[0, 1.8, 0], 3.1, Math.PI], leg: [[0, .85, 0], 3.7, .2], foot: [[0, .22, .05], 2.3, .35] };
  let pick = null, hover = null, amt = 0, dist2 = 4, yaw = 0, yawTo = 0, party = 0, drag = null; const focus = new THREE.Vector3(0, 1.2, 0), found = new Set(), glow = {};
  let asked = false;
  function loadBot() {
    if (asked) return; asked = true;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('robot.glb', g => {
      const inner = g.scene; inner.rotation.y = Math.PI; bot.add(inner); inner.updateMatrixWorld(true);   // モデルは奥を向いているので正面へ回す
      const top = [...inner.children]; inner.traverse(o => { if (o.isMesh) { const n = o.material.name.replace('Generic.001', 'Generic'); o.material = mats[n] || joint; } });
      const pivot = (at, parent) => { const p = new THREE.Group(); parent.add(p); p.position.copy(at); return p; }, V = (x, y, z) => new THREE.Vector3(x, y, z);
      const core = halo(0x3a5cff, 1.1); core.position.set(0, 1.78, -.2); inner.add(core); joints.core = core; const cl2 = new THREE.PointLight(0x5c7dff, 0, 1.6, 1.4); cl2.position.set(.1, 1.8, -.42); inner.add(cl2); joints.cl = cl2;
      joints.head = pivot(V(0, 2.12, .0), inner);
      for (const [s, x] of [['R', 1], ['L', -1]]) { const a = joints[s] = pivot(V(.33 * x, 1.94, -.045), inner); joints['e' + s] = pivot(V(.31 * x, -.1, -.1), a); }
      inner.updateMatrixWorld(true);
      for (const o of top) {
        const n = o.name.replace(/[._]/g, ''), bb = new THREE.Box3().setFromObject(o), c = inner.worldToLocal(bb.getCenter(new THREE.Vector3())), sd = /L$/.test(n) ? 'L' : 'R';
        const host = /^R2(Head|NeckYaw)/.test(n) ? joints.head : /Bicep/.test(n) ? joints[sd] : /Elbow|HandCover/.test(n) ? joints['e' + sd] : inner;
        const h = new THREE.Group(); inner.add(h); h.position.copy(c); h.updateMatrixWorld(true); h.attach(o); host.attach(h);
        const i = parts.length, dir = c.clone().sub(V(0, 1.55, 0)); dir.y *= .62; dir.multiplyScalar(1.15); dir.add(V((rnd(i) - .5) * 1.1, (rnd(i + 3) - .5) * .8, (rnd(i + 7) - .5) * 2.2)); if (/ChestCover/.test(n)) dir.set(0, .1, -1.5); if (/Head/.test(n)) dir.set(.1, .55, -.7); if (/Backpack/.test(n)) dir.set(-.5, .3, 1.2);
        parts.push({ h, n, p: h.position.clone(), dir, r: V((rnd(i + 11) - .5) * 3.4, (rnd(i + 13) - .5) * 3.4, (rnd(i + 17) - .5) * 2.4), d: rnd(i + 23) * .45, chest: /ChestCover/.test(n) });
      }
      for (const p of parts) { const k = keyOf(p.n); p.k = k; (body[k] ||= []).push(p); p.h.traverse(o => { if (o.isMesh && o.material !== mats.BlueLights) { const id = k + o.material.uuid; o.material = skins[id] ||= Object.assign(o.material.clone(), { userData: { k, base: o.material.emissive.clone() } }); } }); }
      botReady = true; makeSparks(); gl.compile(scene, cam); ask();
    }, undefined, () => { asked = false; });
  }
  // 腕の角度。a=肩の上げ下げ, f=前後, e=ひじ
  function pose(e, h, l, r, lid) {
    for (const p of parts) { const k = io(cl((e - p.d * (1 - e)) * 1)); p.h.position.copy(p.p).addScaledVector(p.dir, k); p.h.rotation.set(p.r.x * k, p.r.y * k, p.r.z * k); if (p.chest) { const L = io(lid); p.h.position.x += L * .56; p.h.position.z -= L * .3; p.h.rotation.y += L * -.9; } }
    joints.head.rotation.set(h[0], h[1], 0); joints.core.material.opacity = .1 * lid; joints.cl.intensity = 2.6 * lid;
    for (const [s, x, q] of [['R', 1, r], ['L', -1, l]]) { joints[s].rotation.set(q[1], 0, -x * q[0]); joints['e' + s].rotation.set(0, x * q[2], x * (q[3] || 0)); }
  }

  // ---- 章ごとの世界 ----
  const GL_NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}';
  // 言葉: 物語の波形が光の海になる
  const wave = (() => {
    const X = 190, Z = 64, a = new Float32Array(X * Z * 3); for (let z = 0, i = 0; z < Z; z++) for (let x = 0; x < X; x++) { a[i++] = (x / (X - 1) - .5) * 15; a[i++] = 0; a[i++] = -1.3 - z * .13; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: 0 }, px: { value: 1 } },
      vertexShader: `uniform float t,on,px;varying vec3 c;void main(){vec3 p=position;float d=(-p.z-1.3)/8.2;float w=sin(p.x*1.1+t*.7+d*5.)*.22+sin(p.x*2.7-t*1.1+d*9.)*.12+sin(p.x*.45+t*.35)*.34;float peak=pow(max(0.,sin(p.x*.8+t*.25+d*2.)),6.)*.9;p.y=(w+peak*(.35+d))*on;float e=clamp((w+peak)*.75+.3,0.,1.);
        c=mix(vec3(.05,.13,1.),mix(vec3(.55,.62,1.),vec3(1.,.62,.16),smoothstep(.55,1.,e)),e)*(.35+1.5*e*e)*(1.-d*.72)*on*smoothstep(7.5,5.,abs(p.x));vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=px*(.013+.02*e)/-q.z;}`,
      fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;gl_FragColor=vec4(c*smoothstep(.5,.15,r),1.);}' })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
  // 遊び: ブロックが太陽のまわりを回る
  const BN = 84, blocks = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 3, .14), new THREE.MeshStandardMaterial({ roughness: .32, metalness: .1 }), BN), dummy = new THREE.Object3D(); blocks.frustumCulled = false; blocks.visible = false; scene.add(blocks);
  for (let i = 0; i < BN; i++) blocks.setColorAt(i, new THREE.Color([SUN, PAPER, BLUE, 0x7f93ff][i % 7 < 3 ? 0 : i % 7 < 5 ? 1 : i % 7 < 6 ? 2 : 3]));
  function spin(t, on, T) { for (let i = 0; i < BN; i++) { const r = .75 + 2.1 * rnd(i + 2) ** .8, a = rnd(i + 5) * 6.283 + (t * .22 + T * 2.2) / Math.sqrt(r), u = out(cl(on * 1.6 - rnd(i + 8) * .6)), y = (rnd(i + 11) - .5) * .5 * r; dummy.position.set(Math.cos(a) * r * (2 - u), 1.75 + y + Math.sin(a) * r * .34, Math.sin(a) * r - .9); dummy.rotation.set(a * 2 + i, a * 1.3, i); dummy.scale.setScalar(Math.max(1e-4, u * (.035 + .1 * rnd(i + 14) ** 2) * (1 - .62 * cl(Math.sin(a) * r * .8)))); dummy.updateMatrix(); blocks.setMatrixAt(i, dummy.matrix); } blocks.instanceMatrix.needsUpdate = true; }
  // 現場: 夜の街
  const CN = 420, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.ShaderMaterial({ uniforms: { on: { value: 0 }, t: { value: 0 } },
    vertexShader: 'uniform float on;varying vec3 l,n;varying float id,far;void main(){vec4 o=instanceMatrix*vec4(0.,0.,0.,1.);id=fract(sin(o.x*91.7+o.z*37.3)*4375.5);vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));float k=clamp(on*1.7-id*.7,0.,1.);k=1.-pow(1.-k,3.);vec3 p=position;p.y*=k;l=p*s;n=normal;vec4 q=viewMatrix*vec4((instanceMatrix*vec4(p,1.)).xyz,1.);far=-q.z;gl_Position=projectionMatrix*q;}',
    fragmentShader: `uniform float t;varying vec3 l,n;varying float id,far;${GL_NOISE}void main(){float u=abs(n.x)>.5?l.z:l.x;vec2 g=vec2(u*17.+id*9.,l.y*15.);vec2 c=floor(g),f=fract(g);float lit=step(.64,h(c+id*50.))*step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.78)*(1.-abs(n.y));float tw=.75+.25*sin(t*.8+h(c)*40.);vec3 w=mix(vec3(1.,.62,.22),vec3(.35,.5,1.),step(.74,h(c.yx+id)));vec3 col=vec3(.006,.009,.022)*(1.+l.y)+w*lit*tw*1.05;gl_FragColor=vec4(col*smoothstep(19.,5.,far),1.);
      #include <colorspace_fragment>
    }` }), CN); city.frustumCulled = false; city.visible = false; scene.add(city);
  for (let i = 0; i < CN; i++) { const x = (Math.round((rnd(i) - .5) * 34)) * .56, z = -2.6 - Math.round(rnd(i + .5) * 22) * .56, w = .3 + .18 * rnd(i + 1.5); dummy.position.set(x, -1.9, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(w, 1.1 + 3.5 * rnd(i + 2.5) ** 2.4 + (-z) * .1, w); dummy.updateMatrix(); city.setMatrixAt(i, dummy.matrix); }
  // 火花: 部品がはまる時刻を先に計算しておくので、スクロールを戻しても正しく動く
  let sparks = null;
  function makeSparks() {
    const S = 34, n = parts.length * S, P = new Float32Array(n * 3), V = new Float32Array(n * 3), Q = new Float32Array(n * 2), w = new THREE.Vector3(); pose(0, ...poseAt(1.8)); bot.updateMatrixWorld(true);
    parts.forEach((p, i) => { const e = p.d / (1 + p.d), dock = 1.14 + .66 * invIO(1 - e); p.h.getWorldPosition(w); for (let j = 0; j < S; j++) { const o = i * S + j, a = rnd(o) * 6.283, y = rnd(o + .4) * 2 - 1, q = Math.sqrt(1 - y * y), v = .25 + 1.1 * rnd(o + .8) ** 2; P.set([w.x, w.y, w.z], o * 3); V.set([Math.cos(a) * q * v, y * v, Math.sin(a) * q * v], o * 3); Q.set([dock - .012, rnd(o + .2)], o * 2); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('v', new THREE.BufferAttribute(V, 3)); g.setAttribute('q', new THREE.BufferAttribute(Q, 2));
    sparks = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { T: { value: 0 }, px: { value: 1 } },
      vertexShader: 'uniform float T,px;attribute vec3 v;attribute vec2 q;varying vec3 c;void main(){float a=(T-q.x)/(.05+.09*q.y);float k=1.-pow(1.-clamp(a,0.,1.),2.5);vec3 p=position+v*(.12+k*.75);p.y-=.35*a*a*q.y;float b=a<0.||a>1.?0.:pow(1.-a,1.5);c=mix(vec3(1.,.42,.08),vec3(1.,.9,.7),b)*b*3.;vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=b>0.?max(1.,px*(.01+.03*q.y)*(.4+b)/-e.z):0.;}',
      fragmentShader: 'varying vec3 c;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(c*smoothstep(.5,0.,r),1.);}' })); sparks.frustumCulled = false; scene.add(sparks);
  }
  const invIO = v => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; io(m) < v ? a = m : b = m; } return a; };

  // ---- 仕上げ: 明るいところの光のにじみ、フィルムの粒子、四隅の落ち込み ----
  let fx = true, comp = null, bloom, last2;
  const finish = { uniforms: { tDiffuse: { value: null }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float t;varying vec2 u;${GL_NOISE}
      vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24;float n=1.-d*d/(p+d-.76);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}
      void main(){vec3 c=texture2D(tDiffuse,u).rgb;vec2 q=u-.5;c=neutral(c)*(1.-.45*dot(q,q));c=mix(c*12.92,1.055*pow(max(c,0.),vec3(.41666))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy+fract(t)*91.7)-.5)*.035;gl_FragColor=vec4(c,1.);}` };
  function setFx() {
    if (!fx) { comp?.dispose(); comp = null; return; }
    if (!comp) { comp = new EffectComposer(gl, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tall ? 2 : 4 })); comp.addPass(new RenderPass(scene, cam)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .6, 1); comp.addPass(bloom); last2 = new ShaderPass(finish); comp.addPass(last2); }
    comp.setPixelRatio(gl.getPixelRatio()); comp.setSize(W, H);
  }

  // ---- カメラの道。[T, 位置, 見る先, 主役の横位置(画面幅の割合), 縦(縦長画面のとき)] ----
  const K = [
    [1, [0, 1.5, 7.4], [0, 1.45, 0], .13, .1], [1.75, [1.1, 1.75, 5.0], [0, 1.5, 0], .17, .12], [1.98, [1.0, 2.1, 2.6], [0, 2.05, 0], .17, .12],
    [2.22, [.62, 2.3, 1.75], [0, 2.22, .02], .19, .15], [2.85, [-.75, 2.36, 1.6], [0, 2.22, .02], .19, .15],
    [3.25, [-.55, 2.1, 2.9], [-.12, 1.98, .3], .18, .15], [3.85, [.35, 2.0, 2.6], [-.1, 1.98, .3], .18, .15],
    [4.25, [.75, 1.95, 3.3], [0, 1.88, .1], .18, .15], [4.62, [-.35, 1.85, 3.1], [0, 1.88, .1], .18, .15],
    [4.99, [0, 1.3, 5.15], [0, 1.2, 0], .15, .13], [5.12, [0, 1.3, 5.15], [0, 1.2, 0], .15, .13], [5.4, [0, .7, 6.0], [0, 1.0, 0], 0, 0], [6, [0, .5, 6.8], [0, 1.0, 0], 0, 0]];
  const lerpK = (T) => { let i = 1; while (i < K.length - 1 && T > K[i][0]) i++; const a = K[i - 1], b = K[i], k = io(seg(T, a[0], b[0])); return [a[1].map((v, j) => mix(v, b[1][j], k)), a[2].map((v, j) => mix(v, b[2][j], k)), mix(a[3], b[3], k), mix(a[4], b[4], k)]; };
  const POSES = [ // [T, 頭[上下,左右], 左腕, 右腕, 胸のふた]
    [1, [0, 0], [1.2, .1, .25], [1.2, .1, .25], 0], [2.1, [.05, .1], [1.22, .1, .25], [1.22, .1, .25], 0], [2.9, [-.05, -.12], [1.22, .1, .25], [1.22, .1, .25], 0],
    [3.3, [-.05, .2], [1.22, .1, .25], [.35, .15, 1.45, .75], 0], [3.85, [-.08, .22], [1.22, .1, .25], [.3, .15, 1.5, .85], 0], [4.3, [.1, 0], [1.25, .1, .3], [1.25, .1, .3], 1], [4.55, [.05, 0], [1.25, .1, .3], [1.25, .1, .3], .7], [4.98, [0, 0], [1.02, .1, .35], [1.02, .1, .35], 0], [5.12, [0, 0], [1.02, .1, .35], [1.02, .1, .35], 0], [5.3, [-.12, 0], [1.2, .05, .2], [1.2, .05, .2], 0], [6, [-.2, 0], [1.1, .05, .2], [1.1, .05, .2], 0]];
  const poseAt = T => { let i = 1; while (i < POSES.length - 1 && T > POSES[i][0]) i++; const a = POSES[i - 1], b = POSES[i], k = io(seg(T, a[0], b[0])), m = (p, q) => p.map((v, j) => mix(v, q[j] ?? 0, k)), f = q => [...q, 0].slice(0, 4); return [m(a[1], b[1]), m(f(a[2]), f(b[2])), m(f(a[3]), f(b[3])), mix(a[4], b[4], k)]; };

  // 5章は前半が「触れる場面」、後半がひとことの場面
  const TT = (id, p) => id >= 6 || id === 5.5 ? id : id < 5 ? id + p : p < .5 ? 5 + p * .2 : 5.1 + (p - .5) * 1.8, touching = T => T >= 4.98 && T <= 5.12;
  function feel(T, dt) {                             // 触れた部位へ寄る動き
    const live = touching(T), s = calm || !moving ? 1 : 1 - Math.exp(-dt * 5), L = pick && LOOK[pick]; if (!live && pick) choose(null);
    amt = mix(amt, live && L ? 1 : 0, s); if (L) { const c = Math.cos(L[2]), n = Math.sin(L[2]); v3.set(L[0][0] * c + L[0][2] * n, L[0][1], -L[0][0] * n + L[0][2] * c); focus.lerp(v3, s); dist2 = mix(dist2, L[1], s); }
    if (!live) yawTo = Math.round(yaw / 6.283) * 6.283; yaw = mix(yaw, yawTo, s); party = mix(party, live && found.size === 9 ? 1 : 0, s * .6);
    for (const id in skins) { const m = skins[id], k = m.userData.k, w = live && (k === hover || k === pick || (k === 'head' && (pick === 'eye' || pick === 'ear'))) ? (k === hover ? 1 : .35) : 0, g = glow[id] = mix(glow[id] || 0, w, calm || !moving ? 1 : 1 - Math.exp(-dt * 12)); m.emissive.copy(m.userData.base).lerp(sunC, g * .32); }
    if (Math.abs(yaw - yawTo) > .002 || Math.abs(amt - (L ? 1 : 0)) > .002 || party > .01 && party < .99) ask();
  }
  const sunC = new THREE.Color(SUN);
  // ---- 画面の大きさと並べ方 ----
  let W = 1, H = 1, A = 1, tall = false, dpr = Math.min(devicePixelRatio || 1, 2), chs = [], marks = [];
  const measure = () => {
    W = root.clientWidth; H = canvas.clientHeight || innerHeight; A = W / H; tall = A < .95; cam.aspect = A; gl.setPixelRatio(tall ? Math.min(dpr, 1.75) : dpr); gl.setSize(W, H, false); setFx();
    chs = [...document.querySelectorAll('[data-t]')].map(e => { const r = e.getBoundingClientRect(); return { e, t: +e.dataset.t, top: r.top + scrollY, h: r.height, cover: 'cover' in e.dataset, last: 'last' in e.dataset }; }); ask();
  };
  const place = (d, dx, dy) => { cam.setViewOffset(W, H, -dx * W, dy * H, W, H); cam.updateProjectionMatrix(); return 2 * d * Math.tan(cam.fov * D2R / 2); };

  // ---- 1コマ ----
  let sm = -1, px = 0, py = 0, mx = 0, my = 0, dirty = 2, moving = !calm, vis = true, ch = -1, chAt = -9, born = performance.now(), last = born, slow = 0, seen = 0;
  const ask = () => { dirty = 2; };
  const v3 = new THREE.Vector3(), cssv = {}, css = (k, v) => { v = +v.toFixed(3); if (cssv[k] !== v) root.style.setProperty(k, cssv[k] = v); };
  function where() {   // いま見えている章と進み具合
    const y = sm; let c = chs[0]; for (const q of chs) if (y >= q.top - (q.t > 6 ? H * .999 : 0)) c = q;
    const raw = c.last ? cl((y - c.top + H) / (H * 1)) : cl((y - c.top) / Math.max(1, c.h)); return [c, c.t, raw];
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now; if (!chs.length || document.hidden) return;
    const y = scrollY; if (sm < 0 || calm || Math.abs(y - sm) > H * 3) sm = y; else sm += (y - sm) * (1 - Math.exp(-dt * 11)); if (Math.abs(y - sm) > .3) ask(); else sm = y;
    px += (mx - px) * (1 - Math.exp(-dt * 5)); py += (my - py) * (1 - Math.exp(-dt * 5));
    const [c, id, p] = where(), hidden = c.cover && sm > c.top + 4; if (hidden !== !vis) { vis = !hidden; canvas.style.visibility = vis ? '' : 'hidden'; if (!vis) css('--say', 0); }
    playing(id === 0 && vis); if (!vis) return; if (!moving && !dirty) return; dirty = Math.max(0, dirty - 1);
    const t = moving ? (now - born) / 1000 : 3; feel(TT(id, p), dt); draw(TT(id, p), id, p, t);
    if (moving && dt > .001) { slow = mix(slow, dt, .05); if (++seen > 70 && slow > .028 && (fx || dpr > 1)) { seen = 0; if (fx) { fx = false; } else dpr = Math.max(1, dpr * .8); gl.setPixelRatio(tall ? Math.min(dpr, 1.75) : dpr); setFx(); } }
  }
  function draw(T, id, p, t) {
    const inTV = id === 0 || id === 6, inBot = id >= 1 && id <= 5; tv.visible = inTV; name.visible = id === 0; bot.visible = inBot && botReady; logo.visible = id === 7; big.forEach(b => b.visible = false); orb.visible = wave.visible = blocks.visible = city.visible = false; if (sparks) sparks.visible = false; dawn.material.opacity = 0; spill.visible = true;
    cam.fov = 32; cam.up.set(0, 1, 0); let veil = 0; stars.rotation.set(0, t * .006 + T * .12, 0); scr.uniforms.t.value = t % 100; scr.uniforms.dive.value = 0;
    if (id > 0 || p > .1) loadBot();

    if (id === 0) {                                  // テレビ。スクロールで画面の中へ飛び込む
      const k = io(seg(p, .06, .86)), s = tall ? Math.min(.62, .5 * A / .5) : 1, d0 = 6.2, vh = 2 * d0 * Math.tan(16 * D2R), vw = vh * A;
      if (tall) { tv.scale.setScalar(vw * .8 / 2.2); tv.position.set(-.05, -vh * .015, 0); } else { tv.scale.setScalar(Math.min(vw * .4 / 2.2, vh * .58 / 1.75)); tv.position.set(vw * .21, -vh * .06, 0); }
      tv.rotation.set(mix(.07 + py * .1 + Math.sin(t * .7) * .015, 0, k), mix((tall ? -.2 : -.42) + px * .22 + Math.sin(t * .5) * .03, 0, k), mix(Math.sin(t * .6) * .012, 0, k));
      const S = tv.scale.x, sc = screen.getWorldPosition(v3).clone(); sc.z += .05 * S; const need = (SH * S / 2) / Math.tan(16 * D2R) * Math.min(1, (SW / SH) / A) * .96, e = k * k * (2 - k);
      cam.position.set(mix(0, sc.x, k), mix(0, sc.y, k), mix(d0, sc.z + need, e)); cam.rotation.set(0, 0, 0); place(1, 0, 0); scr.uniforms.dive.value = seg(p, .72, .88); veil = seg(p, .9, 1); spill.visible = p < .5;
      show(film.userData.ok ? film : poster, moving ? .9 * (1 - seg(t, .2, 1.1)) : 0);
      const fs = tall ? vw * .86 / GLYPHS.name2.w : Math.min(vw * .43 / GLYPHS.name2.w, vh * .24), left = tall ? -vw * .43 : -vw * .445;
      [n1, n2].forEach((w, r) => { w.scale.setScalar(fs); w.position.set(left + w.userData.w * fs / 2, (tall ? vh * .285 : vh * .12) - r * fs * .98, .25); w.children.forEach((m, i) => { const q = moving ? out(seg(t, .25 + (i + r * 4) * .055, 1.15 + (i + r * 4) * .055)) : 1, gx = (w.position.x + m.userData.x * fs) / (vw / 2), near = Math.exp(-(((gx - px) * 2.6) ** 2)) * (tall ? .3 : 1); m.rotation.set(-.12 + py * .16 + (1 - q) * 1.6 - k * 1.2 * (i % 2 ? 1 : -.6), .3 + px * .28 + near * .5 + Math.sin(t * .8 + i * .5 + r) * .05 + k * 2, 0); m.position.set(m.userData.x * (1 + k * 1.6), .36 + near * .04 + (1 - q) * -.8 + k * (i % 2 ? .8 : -.7), k * 3.2 + near * .1); m.scale.setScalar(Math.max(.001, q)); }); });
    }
    if (inBot) {
      const [cp, ct, sx, sy] = lerpK(T), far = tall ? 1.55 + .5 * seg(T, 2.85, 3.2) - .35 * seg(T, 4.9, 5.4) : 1; cam.position.set(...cp.map((v, i) => ct[i] + (v - ct[i]) * far)); const sway = moving ? 1 : 0; cam.position.x += px * .16 + Math.sin(t * .35) * .04 * sway; cam.position.y -= py * .08; v3.set(...ct); if (amt > .001) { const D = mix(cam.position.distanceTo(v3), dist2 * (tall ? 1.5 : 1), amt); v3.lerp(focus, amt); cam.position.set(mix(cam.position.x, v3.x + px * .12, amt), mix(cam.position.y, v3.y + .12, amt), 0); cam.position.z = v3.z + D; } const dist = cam.position.distanceTo(v3); cam.lookAt(v3);
      const dx = tall ? 0 : sx, dy = tall ? sy * (1 + .35 * seg(T, 1.9, 2.1) * (1 - seg(T, 4.9, 5.1))) : 0, vh = place(1, dx, dy), scale = 1; veil = Math.max(1 - seg(T, 1, 1.09), seg(T, 5.72, 6));
      if (botReady) { const e = 1 - io(seg(T, 1.14, 1.8)); { const q = poseAt(T); if (party > .01) { const wv = Math.sin(t * 5) * .12 * sway; q[1] = q[1].map((v, i) => mix(v, [-.75 + wv, .1, .2, .5][i], party)); q[2] = q[2].map((v, i) => mix(v, [-.75 - wv, .1, .2, .5][i], party)); } pose(e, ...q); } bot.rotation.y = e * (.5 + t * .04 * 0) - e * 1.1 + Math.sin(t * .4) * .015 * sway + yaw; bot.position.y = Math.sin(t * .8) * .012 * sway; }
      mats.BlueLights.emissiveIntensity = .25 + 1.1 * seg(T, 1.78, 1.95) * (1 + .2 * Math.sin(t * 2.4) * sway);
      big.forEach((w, i) => { const q = T - 2 - i, a = seg(q, -.02, .2) * (1 - seg(q, .86, 1.0)); if (a <= 0) return; const D = dist + (i === 0 ? .85 : 1.25), h = 2 * D * Math.tan(cam.fov * D2R / 2), fs = tall ? h * A * .4 : Math.min(h * A * .225, h * .42); w.visible = true; w.scale.setScalar(fs); w.position.set((tall ? 0 : dx * .15 - dx) * h * A * 0 + (tall ? 0 : .02 * h * A) + (.5 - q) * .1 * h * A, -fs * .36 + (tall ? .11 : .13) * h, -D); w.rotation.y = (q - .5) * -.55 + px * .1; w.children.forEach((m, j) => { const u = out(cl(a * 1.25 - j * .25)); m.scale.setScalar(Math.max(.001, u)); m.rotation.y = (1 - u) * 1.6; }); });
      const px1 = H * gl.getPixelRatio() / (2 * Math.tan(cam.fov * D2R / 2));
      if (sparks && T < 2) { sparks.visible = true; sparks.material.uniforms.T.value = T; sparks.material.uniforms.px.value = px1; }
      const wo = seg(T, 1.88, 2.25) * (1 - seg(T, 2.9, 3.12)); if (wo > 0) { const u = wave.material.uniforms; wave.visible = true; u.on.value = io(wo); u.t.value = t + T * 5; u.px.value = px1; wave.position.set(-px * .2, tall ? 1.15 : 1.62, 0); }
      const bo = seg(T, 2.98, 3.4) * (1 - seg(T, 3.84, 4.1)); if (bo > 0 || party > .02) { blocks.visible = true; spin(t, Math.max(bo, party), T); }
      const co = seg(T, 3.9, 4.45) * (1 - seg(T, 4.6, 4.95)); if (co > 0) { city.visible = true; city.material.uniforms.on.value = co; city.material.uniforms.t.value = t; }
      const on = seg(T, 3.08, 3.35) * (1 - seg(T, 3.86, 4.05)); if (on > 0 && botReady) { joints.eR.updateWorldMatrix(true, false); v3.set(.36, .05, -.02).applyMatrix4(joints.eR.matrixWorld); orb.visible = true; orb.position.set(v3.x, v3.y + .23 + Math.sin(t * 1.4) * .02 * sway, v3.z); orb.scale.setScalar(out(on)); orbLight.intensity = .9 * on; }
      dawn.material.opacity = .28 * seg(T, 5.1, 5.6); dawn.position.y = mix(-.6, 1.5, io(seg(T, 5.1, 5.9))); dawn.scale.setScalar(mix(4, 8, seg(T, 5.1, 5.9)));
    }
    if (id === 6) {                                  // 作品のテレビ。スクロールでチャンネルが変わる
      const cv = chs.find(q => q.t === 6), run = cl((sm - cv.top) / Math.max(1, cv.h - H)), n = works.length, i = Math.min(n - 1, Math.max(0, Math.floor(run * n))), d = 6.2, vh = place(1, 0, 0), h = 2 * d * Math.tan(16 * D2R), w = h * A; loadPics();
      if (i !== ch) { ch = i; chAt = t; works.forEach((e, j) => { e.classList.toggle('on', j === i); }); $('#chs').querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-current', j === i)); }
      const nz = moving ? 1 - seg(t - chAt, .08, .42) : 0; show(pics[i] || poster, nz); knob.rotation.z += (-(i / n) * 5.2 - knob.rotation.z) * (moving ? .16 : 1);
      if (tall) { tv.scale.setScalar(Math.min(w * .86 / 2.2, h * .38 / 1.4)); tv.position.set(-.03, h * .13, 0); } else { tv.scale.setScalar(Math.min(w * .46 / 2.2, h * .6 / 1.75)); tv.position.set(w * .19, -h * .1, 0); }
      tv.rotation.set(.05 + py * .08, (tall ? -.1 : -.3) + px * .16 + (run - .5) * .16 + Math.sin(t * .5) * .02, Math.sin(t * 40) * .006 * nz); cam.position.set(0, 0, d); cam.rotation.set(0, 0, 0); veil = 1 - seg(run, 0, .035);
    }
    if (id === 7) {                                  // ロゴ
      const d = 6, h = 2 * d * Math.tan(16 * D2R); cam.position.set(0, 0, d); cam.rotation.set(0, 0, 0); place(1, 0, 0); const s = tall ? Math.min(h * A * .3, h * .15) : h * .27; logo.scale.setScalar(s * mix(.6, 1, out(p))); logo.position.set(tall ? 0 : h * A * .24, tall ? h * .22 : 0, 0); logo.rotation.set(py * .3, mix(-2.6, 0, out(p)) + px * .6 + Math.sin(t * .6) * .35, 0); stars.rotation.set(0, 0, t * .02);
    }
    $('#veil').style.opacity = veil; css('--hero', 1 - seg(T, .22, .42)); css('--say', id !== 5 ? 0 : seg(T, 5.12, 5.3) * (1 - seg(T, 5.55, 5.72))); css('--touch', id === 5 ? 1 - seg(T, 5.1, 5.15) : id === 5.5 ? 0 : 1); css('--works', id < 6 ? 0 : 1 - veil); if (fx && comp) { last2.uniforms.t.value = moving ? t : 0; comp.render(); } else gl.render(scene, cam);
  }
  let picsAsked = false; const loadPics = () => { if (picsAsked) return; picsAsked = true; works.forEach((e, i) => pics[i] = tex(e.dataset.img, 0)); };

  // ---- 動画 ----
  let play = null;
  function playing(on) { on = on && moving && !$('#film').open; if (on === play) return; play = on; if (on) { if (!video.src) video.src = 'loop.mp4'; video.play().catch(() => {}); } else video.pause(); }
  video.addEventListener('playing', () => { film.userData.ok = true; ask(); });

  // ---- 操作 ----
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; ask(); } }, { passive: true });
  addEventListener('scroll', ask, { passive: true }); let rw = 0; addEventListener('resize', () => { if (root.clientWidth !== rw || Math.abs(innerHeight - H) > 120) { rw = root.clientWidth; measure(); } });
  const ray = new THREE.Raycaster(), hit = e => { if (!tv.visible || sm > H * .5) return false; ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); return ray.intersectObject(screen).length > 0; };
  $('#top').addEventListener('click', e => { if (!e.target.closest('a,button') && hit(e)) $('#watch').click(); });
  $('#top').addEventListener('pointermove', e => { $('#top').style.cursor = hit(e) ? 'pointer' : ''; });
  $('#chs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const c = chs.find(q => q.t === 6); scrollTo({ top: c.top + (c.h - H) * ((+b.dataset.i + .5) / works.length), behavior: calm ? 'auto' : 'smooth' }); });
  // 体に触れる: 押す、なぞって回す、下のボタンでも選べる
  const zone = $('#touch'), chips = [...zone.querySelectorAll('[data-k]')], cards = [...zone.querySelectorAll('[data-card]')];
  function choose(k) {
    if (k === pick) return; pick = k; if (k) { found.add(k); if (Math.abs(((yawTo - LOOK[k][2] + 9.4247) % 6.2832) - 3.1416) > .01) yawTo = LOOK[k][2]; }
    chips.forEach(b => { b.setAttribute('aria-pressed', b.dataset.k === k); b.classList.toggle('found', found.has(b.dataset.k)); }); cards.forEach(c => c.hidden = c.dataset.card !== (k || 'intro'));
    $('#count').textContent = found.size === 9 ? '9か所すべて見つけました。ありがとうございます。' : found.size ? `9か所のうち${found.size}か所を見つけました` : ''; ask();
  }
  const touchOn = () => touching(TT(5, cl((sm - chs.find(q => q.t === 5).top) / chs.find(q => q.t === 5).h))) && sm >= chs.find(q => q.t === 5).top - 2;
  const feelAt = e => { if (!botReady || !touchOn()) return null; ray.setFromCamera(new THREE.Vector2(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2), cam); const q = ray.intersectObject(bot, true).find(i => i.object.isMesh); if (!q) return null; let k = null; for (let o = q.object; o && !k; o = o.parent) { const f = parts.find(p => p.h === o); if (f) k = f.k; }
    if (k === 'head') { if (q.object.material.color?.getHex() === 0x030304) return 'eye'; const l = joints.head.worldToLocal(q.point.clone()); if (Math.abs(l.x) > .105 && l.y > .08) return 'ear'; } return k; };
  zone.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) return choose(b.dataset.k); if (e.target.closest('a,button') || drag?.moved) return; const k = feelAt(e); if (touchOn()) choose(k); });
  zone.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: yawTo, moved: false, on: !e.target.closest('a,button') && touchOn() }; });
  addEventListener('pointermove', e => { if (drag?.on && (e.buttons || e.pointerType === 'touch')) { const d = e.clientX - drag.x; if (Math.abs(d) > 7) drag.moved = true; if (drag.moved) { yawTo = drag.y + d / W * (tall ? 5 : 7); ask(); } } }, { passive: true });
  addEventListener('pointerup', () => { if (drag) drag.on = false; }); addEventListener('pointercancel', () => { if (drag) drag.on = false; });
  let hq = 0; zone.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || drag?.on || performance.now() - hq < 45) return; hq = performance.now(); const k = e.target.closest('a,button') ? null : feelAt(e), h = k === 'eye' || k === 'ear' ? 'head' : k; if (h !== hover) { hover = h; ask(); } zone.style.cursor = k ? 'pointer' : ''; }, { passive: true });
  zone.addEventListener('pointerleave', () => { hover = null; ask(); }); zone.addEventListener('keydown', e => { if (e.key === 'Escape') choose(null); });
  const mb = $('#motion'); const setMotion = v => { moving = v; mb.setAttribute('aria-pressed', !v); mb.textContent = v ? '動きを止める' : '動きを再開'; if (v) born = performance.now() - 4000; ask(); }; mb.onclick = () => setMotion(!moving); if (calm) setMotion(false);
  document.addEventListener('film', () => { play = null; ask(); });
  new ResizeObserver(() => measure()).observe(document.body); measure(); root.classList.add('gl'); draw(0, 0, 0, moving ? 0 : 3); requestAnimationFrame(frame); setTimeout(loadBot, 2500);
  window.__shot = (y, t = 6) => { moving = false; scrollTo(0, y); sm = y; measure(); const [, id, p] = where(); if (id === 6) loadPics(); ch = -1; chAt = -9; feel(TT(id, p), 1); draw(TT(id, p), id, p, t); draw(TT(id, p), id, p, t); return [id, +p.toFixed(2), botReady]; };
}
