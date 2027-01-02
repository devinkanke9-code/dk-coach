// DK Coach — Haltungen von Coach DK (31.12.2026): dieselben für die fertigen Bilder im Raum (Render-Werkzeug) und für die drehbare 3D-Figur im Status (coach-3d.js).
// t läuft 0..1 und ist überall eine geschlossene Schleife (außer mund, strecken: hin und zurück). m: Maße der Figur, Beine schon gekürzt (COACH.bein)
// Mini (02.01.2027, Devin: „kleiner wirken lassen … dass du richtig Bock hast, den zu füttern“): großer Kopf, große Augen, kurze Arme und Beine, schmale Schultern. Er wird dabei nicht dicker und sieht nach dem Essen nie anders aus
export const COACH = { kopf: 1.75, bein: 0.52, arm: 0.72, rumpf: 0.8, schulter: 0.82, breite: 0.85, dicke: 0.9, mini: 1 };
// Maße für haltungen(): eine Kopie, nichts wird verändert
export const masse = (M) => ({ ...M, oberschenkel: M.oberschenkel * COACH.bein, unterschenkel: M.unterschenkel * COACH.bein, oberarm: M.oberarm * COACH.arm, unterarm: M.unterarm * COACH.arm, rumpf: M.rumpf * COACH.rumpf, schulterBreite: M.schulterBreite * COACH.schulter });
// Dieselben Maße für das eigentliche Bild: gelten nur, während tun() läuft, die Übungsfigur bleibt unberührt
export function mitMassen(B, M, tun) {
  const m = { ...M }, b = { kopf: B.kopf, arm: B.arm, bein: B.bein }, breite = { ...B.breite };
  Object.assign(M, masse(M)); B.kopf *= COACH.kopf; B.arm *= COACH.dicke; B.bein *= COACH.dicke; for (const k in B.breite) B.breite[k] *= COACH.breite;
  try { return tun(); } finally { Object.assign(M, m); Object.assign(B, b); Object.assign(B.breite, breite); }
}
// Licht: kräftig von links oben, wenig von vorn, helle Kanten hinten. So sieht man die Muskeln und er hebt sich vom dunklen Raum ab. Nimmt vorhandene Lichter der Szene heraus
export const HELL = 1.36;
export function licht(THREE, szene) {
  for (const o of szene.children.filter((x) => x.isLight)) szene.remove(o);
  const hemi = new THREE.HemisphereLight(0xdfe8ec, 0x54483e, 1.1), haupt = new THREE.DirectionalLight(0xfff0dc, 2.7), fuell = new THREE.DirectionalLight(0xffe9d6, 0.42), links = new THREE.DirectionalLight(0xdff6f4, 1.7), rechts = new THREE.DirectionalLight(0xffffff, 2.1);
  haupt.position.set(-2.4, 4.2, 3.4); fuell.position.set(2.6, 1.2, 3.4); links.position.set(-3, 2.6, -2.8); rechts.position.set(3, 3.2, -2.6);
  haupt.castShadow = true; haupt.shadow.normalBias = 0.04; haupt.shadow.bias = -0.001; haupt.shadow.mapSize.set(2048, 2048); haupt.shadow.radius = 3; Object.assign(haupt.shadow.camera, { left: -1.2, right: 1.2, top: 1.6, bottom: -1.2, near: 0.5, far: 10 });
  haupt.target.position.set(0, 0.9, 0); szene.add(hemi, haupt, haupt.target, fuell, links, rechts); return haupt;
}
export function haltungen(THREE, m) {
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180, T2 = Math.PI * 2;
const FY=0.08, SB=m.schulterBreite, ARM=m.oberarm+m.unterarm+m.griff, seiten=(f)=>({l:f('l',1),r:f('r',-1)});
const HOCH=FY+(m.oberschenkel+m.unterschenkel)*1.0056, LB=(m.oberschenkel+m.unterschenkel)/0.7654;   // LB: Schritte, Knie und Sprünge passen zur Beinlänge
const basis=(tief=0.012)=>({becken:V(0,HOCH-tief,0),fuss:seiten((_,s)=>V(s*0.14,FY,0)),fussRicht:seiten((_,s)=>V(s*0.24,0,1)),kniePol:seiten((_,s)=>V(s*0.22,0,1)),neigung:0,kopfN:0,kopfD:0,dreh:0,wdreh:0,locker:1,spann:0.1});
const ober=(p)=>p.becken.y+m.rumpf-0.03;
const armL=(p,s)=>{const w=0.27;return V(s*(SB+ARM*.97*w),ober(p)-ARM*.97*Math.sqrt(1-w*w),0.03)};
const ruhe=()=>{const p=basis();return Object.assign(p,{hand:seiten((_,s)=>armL(p,s)),pol:seiten((_,s)=>V(s*.5,0,-1)),flaeche:seiten((_,s)=>V(-s*.75,0,.65)),knick:{l:6,r:6}})};
const POSEN = {
  ruhe:(t)=>{const p=ruhe(),s=Math.sin(t*T2);p.becken.x=0.012*s;p.hand.l.y+=.006*s;p.hand.r.y+=.006*s;p.kopfD=5*s;p.kopfN=-1+1.2*Math.cos(t*T2);p.atem=.5+.5*Math.sin(t*T2*2);p.bl=Math.max(0,1-Math.abs(t-.62)/.035);return p},
  gehen:(t)=>{const ph=t*T2,S=0.27*LB,s1=Math.sin(ph),c1=Math.cos(ph),p=ruhe();
    p.becken.y=HOCH-.03+.012*Math.cos(2*ph);p.becken.x=-.012*c1;p.neigung=4;
    p.fuss=seiten((_,s)=>{const q=((ph+(s>0?0:Math.PI))%T2+T2)%T2,am=q>=Math.PI/2&&q<=1.5*Math.PI;return V(s*.095,FY+(am?0:.085*LB*Math.max(0,Math.cos(q))**2),am?S*(1-2*(q-Math.PI/2)/Math.PI):S*Math.sin(q))});
    p.fussRicht=seiten((_,s)=>V(s*.1,0,1));p.kniePol=seiten((_,s)=>V(s*.08,0,1));
    p.hand=seiten((_,s)=>{const sw=-s*s1;return V(s*(SB+.085-.012*Math.max(0,sw)),ober(p)-ARM*.93+.075*Math.max(0,sw)**2,.04+(sw>0?.24:.17)*sw)});
    p.pol=seiten((_,s)=>V(s*.3,0,-1));p.flaeche=seiten((_,s)=>V(-s,0,.12));p.dreh=-3*s1;p.wdreh=6*s1;return p},
  // Joggen auf der Startseite (31.12.2026, Coach DK als Scrollbalken): Flugphase, Ferse hoch, Ellbogen gebeugt
  joggen:(t)=>{const ph=t*T2,S=0.36*LB,s1=Math.sin(ph),c1=Math.cos(ph),p=ruhe();
    p.becken.y=HOCH-.055+.032*Math.cos(2*ph+.5);p.becken.x=-.008*c1;p.neigung=9;
    p.fuss=seiten((_,s)=>{const q=((ph+(s>0?0:Math.PI))%T2+T2)%T2,am=q>=Math.PI*.6&&q<=1.4*Math.PI,k=Math.cos(q);return V(s*.075,FY+(am?0:.2*LB*Math.max(0,Math.cos(q+.55))**1.5+.035*Math.max(0,k)),am?S*.8*(1-2*(q-Math.PI*.6)/(Math.PI*.8)):S*Math.sin(q))});
    p.fussRicht=seiten((_,s)=>V(s*.06,0,1));p.kniePol=seiten((_,s)=>V(s*.06,0,1));
    p.hand=seiten((_,s)=>{const sw=-s*s1;return V(s*(SB+.035-.06*Math.max(0,sw)),ober(p)-ARM*.52+.12*Math.max(0,sw),.17+.2*sw)});
    p.pol=seiten((_,s)=>V(s*.35,-.25,-1));p.flaeche=seiten((_,s)=>V(-s,0,.1));p.knick={l:-14,r:-14};p.dreh=-4*s1;p.wdreh=9*s1;return p},
  // Hält den Menü-Knopf auf der linken Hand hin: Handfläche nach oben
  halten:(t)=>{const p=ruhe(),s=Math.sin(t*T2);p.becken.x=.006*s;p.hand.l=V(SB+.3,ober(p)+.1+.006*s,.16);p.pol.l=V(.35,-1,-.2);p.flaeche.l=V(-.1,1,.25);p.knick.l=-20;p.locker=0;p.kopfN=-2;p.kopfD=5+2*s;p.atem=.5+.5*s;p.bl=Math.max(0,1-Math.abs(t-.7)/.05);return p},
  winken:(t)=>{const p=ruhe();p.hand.r=V(-(SB+.2+.075*Math.sin(t*T2)),ober(p)+.33,.12);p.pol.r=V(-1,-.7,-.1);p.flaeche.r=V(0,.05,1);p.knick.r=0;p.kopfN=-3;p.kopfD=-5;return p},
  stark:(t)=>{const p=basis(),u=.012*Math.sin(t*T2);p.fuss=seiten((_,s)=>V(s*.18,FY,0));p.hand=seiten((_,s)=>V(s*(SB+.075+u),ober(p)+.345-u,.05));p.pol=seiten((_,s)=>V(s,-.08,-.1));p.flaeche=seiten((_,s)=>V(-s*.9,.05,.42));p.knick={l:-38,r:-38};p.locker=0;p.spann=1;p.kopfN=-2;p.kopfD=7*Math.sin(t*T2);return p},
  jubel:(t)=>{const p=basis(),l=Math.max(0,Math.sin((t-.25)/.75*Math.PI))*(t>.25?1:0),b=t<.25?Math.sin(t/.25*Math.PI)*.08:0,h=.12*l;p.becken.y+=h-b;p.fuss.l.y+=h;p.fuss.r.y+=h;p.hand=seiten((_,s)=>V(s*(SB+.17),ober(p)+.47,.05));p.pol=seiten((_,s)=>V(s,-.2,-.2));p.flaeche=seiten(()=>V(0,0,1));p.knick={l:0,r:0};p.kopfN=-7;p.locker=0;return p},
  knie:(t)=>{const p=basis(),u=.5-.5*Math.cos(t*T2);p.fuss=seiten((_,s)=>V(s*.17,FY,0));p.fussRicht=seiten((_,s)=>V(s*.4,0,1));p.kniePol=seiten((_,s)=>V(s*.45,0,1));p.becken.y-=.33*LB*u;p.becken.z=-.17*LB*u;p.neigung=30*u;
    const q=new THREE.Vector3(0,m.rumpf-.03,0).applyAxisAngle(V(1,0,0),p.neigung*RAD).add(p.becken),L=armL(basis(),1),z=V(.13,q.y+.01,q.z+ARM*.9);p.hand=seiten((_,s)=>V(s*(L.x+(z.x-L.x)*u),L.y+(z.y-L.y)*u-0*u,L.z+(z.z-L.z)*u));p.pol=seiten((_,s)=>V(s*.7,-.5,-.6));p.flaeche=seiten((_,s)=>V(-s,-.2,.1));p.knick={l:0,r:0};p.kopfN=-20*u;return p},
  mund:(t)=>{const p=ruhe(),u=Math.min(1,Math.sin(Math.PI*t)*1.6),A=armL(p,-1),z=V(-.045,ober(p)+.105,.265);p.hand.r=A.clone().lerp(z,u);p.hand.r.z+=.12*Math.sin(Math.PI*u);p.pol.r=V(-.7,-1,.05);p.flaeche.r=V(.75,.1,-.5);p.knick.r=0;p.kopfN=-6*u;p.locker=1-.6*u;p.ding=u;return p},
  // Mini (02.01.2027): Hände nach dem Essen ausstrecken und dabei wippen
  bitte:(t)=>{const p=ruhe(),h=Math.abs(Math.sin(t*T2)),s=Math.sin(t*T2*2);p.becken.y+=.03*h-.012;p.fuss=seiten((_,q)=>V(q*.13,FY+.026*h,0));p.hand=seiten((_,q)=>V(q*(.15+.008*s),ober(p)-.07+.02*s*q,.34));p.pol=seiten((_,q)=>V(q*.8,-1,-.2));p.flaeche=seiten((_,q)=>V(-q*.25,1,.3));p.knick={l:-12,r:-12};p.locker=0;p.kopfN=-7;p.kopfD=3*s;p.an=-1.3;p.la=1.5;p.mund=.35;return p},
  // Posen wie auf der Bühne (02.01.2027, Devin: „Side Chest, Double Biceps, Back Double Biceps und seine Beine flexen … Biceps Curls“). Dreht er sich dabei, macht das coach-3d.js
  seite:(t)=>{const p=ruhe(),u=.5-.5*Math.cos(t*T2*3),h=ober(p);p.neigung=-5;p.fuss.l=V(.07,FY+.055,.05);p.fussRicht.l=V(.1,-.55,1);p.fuss.r=V(-.1,FY,-.03);p.hand.l=V(.035,h-.235-.008*u,.235);p.hand.r=V(-.035,h-.225-.008*u,.225);p.pol=seiten((_,s)=>V(s*1,-.15,-.55));p.flaeche.l=V(-.3,-.8,-.5);p.flaeche.r=V(.3,.8,-.5);p.knick={l:0,r:0};p.locker=0;p.spann=.75+.25*u;p.atem=.8+.2*u;p.kopfD=34;p.kopfN=-3;p.la=1.7;return p},
  hinten:(t)=>{const p=POSEN.stark(t*2%1);p.fuss.l=V(.15,FY+.05,-.13);p.fussRicht.l=V(.15,-.5,1);p.fuss.r=V(-.14,FY,.03);p.neigung=-4;p.kopfD=0;return p},
  beine:(t)=>{const p=basis(.02),u=.5-.5*Math.cos(t*T2*4),b=p.becken.y;p.becken.x=.03;p.fuss.r=V(-.17,FY,.17);p.fussRicht.r=V(-.55,0,1);p.fuss.l=V(.11,FY,-.05);p.hand=seiten((_,s)=>V(s*.155+.03,b+.115,.035));p.pol=seiten((_,s)=>V(s,0,-.25));p.flaeche=seiten((_,s)=>V(-s,-.1,-.2));p.knick={l:-20,r:-20};p.locker=0;p.spann=.6+.4*u;p.becken.y-=.004*u;p.neigung=5;p.kopfN=9;p.kopfD=-9;p.la=1.7;return p},
  // Hanteln: im Wechsel beugen, ganz hoch, langsam runter. Ellbogen bleiben am Körper
  curl:(t)=>{const p=basis(),o=m.oberarm,f=m.unterarm+m.griff,h=ober(p),w=(s)=>{const q=((s>0?t:t+.5)%1+1)%1,z=q<.25?q/.25:q<.32?1:q<.62?1-(q-.32)/.3:0,e=z*z*(3-2*z);return (14+124*e)*RAD};
    p.hand=seiten((_,s)=>{const a=w(s);return V(s*(SB+.055),h-o*.985-f*Math.cos(a),.005+f*Math.sin(a))});p.pol=seiten((_,s)=>V(s*.06,-1,-.4));p.flaeche=seiten((_,s)=>{const a=w(s);return V(-s*.12,Math.sin(a),Math.cos(a))});p.knick={l:0,r:0};p.locker=0;p.spann=.35+.6*Math.max(w(1),w(-1))/2.4;p.becken.x=.008*Math.sin(t*T2);p.kopfD=7*Math.sin(t*T2);p.kopfN=3;p.la=1.5;return p},
  // Hanteln vom Boden nehmen (t 0..1: runter und wieder hoch)
  buecken:(t)=>{const p=basis(),q=Math.min(1,Math.sin(Math.PI*t)*1.25),u=q*q*(3-2*q),A=armL(p,1);p.fuss=seiten((_,s)=>V(s*.17,FY,0));p.fussRicht=seiten((_,s)=>V(s*.4,0,1));p.kniePol=seiten((_,s)=>V(s*.5,0,1));p.becken.y-=.215*u;p.becken.z=-.09*u;p.neigung=50*u;const z=V(.105,.075,.235);p.hand=seiten((_,s)=>V(s*(A.x+(z.x-A.x)*u),A.y+(z.y-A.y)*u,A.z+(z.z-A.z)*u));p.pol=seiten((_,s)=>V(s*.7,0,-1));p.flaeche=seiten((_,s)=>V(-s*(1-u),-.2*u,-.9*u-.1));p.knick={l:0,r:0};p.locker=0;p.greift=true;p.kopfN=-22*u;return p},
  // Satt und zufrieden: eine Hand kreist auf dem Bauch, Augen fast zu
  bauch:(t)=>{const p=ruhe(),w=t*T2*2;p.hand.r=V(-.025+.045*Math.cos(w),p.becken.y+.17+.04*Math.sin(w),.2);p.pol.r=V(-1,-.35,-.15);p.flaeche.r=V(.15,.05,-1);p.knick.r=0;p.kopfD=6*Math.sin(t*T2);p.kopfN=2;p.becken.x=.014*Math.sin(t*T2);p.la=1.8;p.bl=.72;p.an=-.9;p.locker=.4;return p},
  // Kleiner Freudensprung
  huepf:(t)=>{const p=ruhe(),l=Math.abs(Math.sin(t*T2)),h=.075*l;p.becken.y+=h-.018*(1-l);p.fuss=seiten((_,q)=>V(q*.13,FY+h,0));p.hand=seiten((_,q)=>V(q*(SB+.13+.03*l),ober(p)-.02+.1*l,.16));p.pol=seiten((_,q)=>V(q,-.7,-.3));p.flaeche=seiten((_,q)=>V(-q*.5,.1,1));p.knick={l:0,r:0};p.locker=0;p.kopfN=-5;p.la=1.8;p.an=-1.2;p.mund=.5;return p},
  muede:(t)=>{const p=ruhe(),s=Math.sin(t*T2);p.la=0;p.bl=.28;p.an=-.5;p.neigung=9+.8*s;p.kopfN=17+1.5*s;p.becken.y-=.02;p.hand=seiten((_,q)=>V(q*(SB+.05),ober(p)-ARM*.93,.13+.01*s));p.pol=seiten((_,q)=>V(q*.5,0,-1));return p},
  umsehen:(t)=>{const p=ruhe(),s=Math.sin(t*T2),c=Math.sin(t*T2*2);p.kopfD=40*s;p.wdreh=13*s;p.kopfN=-3+4*c;p.becken.x=.02*s;p.hand.l.z+=.03*s;p.hand.r.z-=.03*s;p.atem=.5+.5*c;return p},
  strecken:(t)=>{const p=ruhe(),q=Math.min(1,Math.sin(Math.PI*t)*1.25),u=q*q*(3-2*q),A=armL(p,1),w0=Math.atan2(A.x-SB,ober(p)-A.y),w=w0+(2.36-w0)*u,L=ARM*.965;
    p.hand=seiten((_,s)=>V(s*(SB+L*Math.sin(w)-.03*u),ober(p)-L*Math.cos(w),.03+.05*u));p.pol=seiten((_,s)=>V(s*.6,-.2*u,-1));p.flaeche=seiten((_,s)=>V(-s*(.75-.5*u),.1*u,.65));p.knick={l:6,r:6};p.kopfN=-13*u;p.becken.y+=.004*u;p.atem=u;p.locker=1-u;return p}
};
const nachPose=(p)=>{const X=new THREE.Quaternion().setFromAxisAngle(V(1,0,0),p.neigung*RAD);
  const pose={becken:p.becken,rumpf:{basis:X,drehung:p.dreh},kopf:{neigung:p.kopfN,dreh:p.kopfD},hand:p.hand,fuss:p.fuss,fussRicht:p.fussRicht,kniePol:p.kniePol,ellbogenPol:p.pol,handflaeche:p.flaeche,handKnick:p.knick,zehen:{},greift:p.greift?{l:true,r:true}:undefined,flach:{l:null,r:null},handAuf:p.locker>.5?{locker:true}:undefined,spann:p.spann,atem:p.atem||0,mimik:{an:p.an==null?-.95:p.an,bl:p.bl||0,mund:p.mund||0,bx:p.bx||0,by:p.by||0,la:p.la==null?1.4:p.la}};
  if(p.wdreh)pose.wirbel={dreh:p.wdreh};return pose};
return { POSEN, nachPose, ruhe, HOCH, ober, ARM, SB, V };
}
// Essen in die rechte Hand legen: Trinken kippt mit, die Keule zeigt mit dem Fleisch zum Mund. u = 0 unten, 1 am Mund
export function inHand(ding, art, hand, u) {
  const trinken = art === 'glas' || art === 'shake';
  if (trinken) { ding.position.set(hand.x + 0.02, hand.y + 0.045, hand.z + 0.035); ding.rotation.set(-0.15 - 0.85 * u, 0, 0); }
  else if (art === 'fleisch') { ding.position.set(hand.x + 0.055 * u, hand.y + 0.05 + 0.02 * u, hand.z + 0.045 - 0.02 * u); ding.rotation.set(-0.35 * u, 0, -0.35 - 0.75 * u); }
  else { ding.position.set(hand.x + 0.03 * u, hand.y + 0.06, hand.z + 0.045); ding.rotation.set(-0.35 * u, 0, -0.3 * u); }
}
// Kleine Hantel, Griff quer (x), Mitte im Ursprung
export function hantel(THREE) {
  const g = new THREE.Group(), dunkel = new THREE.MeshStandardMaterial({ color: 0x3a3f42, roughness: 0.5 }), metall = new THREE.MeshStandardMaterial({ color: 0xc9ced0, roughness: 0.3, metalness: 0.7 }), farbe = new THREE.MeshStandardMaterial({ color: 0x5cc9c2, roughness: 0.45 });
  const teil = (r, l, x, m) => { const e = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 32), m); e.rotation.z = Math.PI / 2; e.position.x = x; e.castShadow = true; g.add(e); };
  teil(0.011, 0.11, 0, metall); for (const s of [1, -1]) { teil(0.043, 0.04, s * 0.072, dunkel); teil(0.0435, 0.008, s * 0.072, farbe); } return g;
}
// Was er essen kann, etwa so groß wie echt (Meter), Mitte im Ursprung. Für die Symbole zum Ziehen, die Bilder im Raum und die 3D-Figur
export function speisen(THREE) {
  const M = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }), N = (g, m, x = 0, y = 0, z = 0) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.castShadow = true; return e; };
  const dreh = (pkt, n = 40) => new THREE.LatheGeometry(pkt.map((a) => new THREE.Vector2(...a)), n), gruppe = (...t) => { const g = new THREE.Group(); g.add(...t); return g; };
  // knusprige Haut: Punkte leicht versetzt, Farbe von goldbraun bis dunkel
  const knusprig = (g, stark, hell, dunkel) => {
    const q = g.attributes.position, f = new Float32Array(q.count * 3), a = new THREE.Color(hell), b = new THREE.Color(dunkel), c = new THREE.Color();
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), w = Math.sin(x * 190 + 1.3) * Math.sin(y * 150 + z * 60) + 0.6 * Math.sin(z * 260 + y * 90), l = Math.hypot(x, z) || 1; q.setXYZ(i, x + x / l * w * stark, y, z + z / l * w * stark); c.copy(a).lerp(b, Math.min(1, Math.max(0, 0.42 + 0.34 * w))); f.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(f, 3)); g.computeVertexNormals(); return g;
  };
  const S = {};
  { const pkt = Array.from({ length: 25 }, (_, i) => { const u = i / 24, y = -0.055 + 0.115 * u; return [i === 24 ? 0 : 0.0135 + 0.0275 * Math.sin(Math.PI * Math.min(1, u ** 1.35 * 1.02)) ** 0.8 * (0.55 + 0.45 * u) + (u < 0.1 ? 0.002 : 0) - (u > 0.9 ? (u - 0.9) * 0.13 : 0), y]; });
    const kn = M(0xf3ead8, 0.55); S.fleisch = gruppe(N(knusprig(dreh(pkt, 56), 0.0009, 0xd98a3a, 0x9a4a18), M(0xffffff, 0.42, { vertexColors: true })), N(new THREE.CylinderGeometry(0.0072, 0.0082, 0.05, 20), kn, 0, -0.072), N(new THREE.SphereGeometry(0.0118, 20, 16), kn, 0.0068, -0.1), N(new THREE.SphereGeometry(0.0118, 20, 16), kn, -0.0068, -0.1)); }
  { const ei = (y) => Array.from({ length: 21 }, (_, i) => { const w = Math.PI * i / 20; return [Math.max(0, 0.031 * Math.sin(w) * (1 + 0.1 * Math.cos(w))), y - 0.04 * Math.cos(w)]; });
    const ganz = N(dreh(ei(0)), M(0xe9c7a2, 0.5), -0.03, 0.004, -0.02), halb = new THREE.Group(), g = dreh(ei(0)); g.scale(1, 1, 0.5); const w = N(g, M(0xfffaf0, 0.35)); halb.add(w); const d = N(new THREE.SphereGeometry(0.0165, 28, 20), M(0xf4a92a, 0.55), 0, -0.004, 0.0085); d.scale.z = 0.55; halb.add(d); halb.position.set(0.028, -0.004, 0.022); halb.rotation.set(-0.15, -0.2, -0.22); ganz.rotation.z = 0.14; S.ei = gruppe(ganz, halb); }
  { const schale = N(dreh([[0, -0.03], [0.026, -0.03], [0.03, -0.026], [0.048, 0], [0.056, 0.022], [0.0535, 0.0225], [0.046, 0.002], [0, -0.02]], 56), M(0x3f8f8b, 0.35, { side: THREE.DoubleSide })), berg = N(dreh([[0.0535, 0.014], [0.046, 0.021], [0.034, 0.026], [0.026, 0.033], [0.016, 0.037], [0.008, 0.044], [0, 0.049]], 48), M(0xfffdf7, 0.5));
    const beere = (x, y, z, f) => N(new THREE.SphereGeometry(0.0088, 20, 16), M(f, 0.4), x, y, z); S.quark = gruppe(schale, berg, beere(0.028, 0.034, 0.02, 0x2f3f86), beere(0.014, 0.038, 0.03, 0xc22b3a), beere(-0.022, 0.035, 0.024, 0x2f3f86), beere(0.034, 0.031, 0.002, 0xc22b3a)); }
  { const w = (x, y, z, r, k = 0.036) => { const e = N(new THREE.BoxGeometry(k, k * 0.8, k, 6, 6, 6), M(0xffffff, 0.7, { vertexColors: true }), x, y, z), q = e.geometry.attributes.position, f = new Float32Array(q.count * 3), a = new THREE.Color(0xf6ead0), b = new THREE.Color(0xc98d45), c = new THREE.Color(); for (let i = 0; i < q.count; i++) { const m = [q.getX(i) / k, q.getY(i) / k / 0.8, q.getZ(i) / k].map((v) => Math.abs(v) * 2).sort(); c.copy(a).lerp(b, Math.max(0, m[1] - 0.55) * 1.6); f.set([c.r, c.g, c.b], i * 3); const l = 1 - 0.06 * m[1] ** 6; q.setXYZ(i, q.getX(i) * l, q.getY(i) * l, q.getZ(i) * l); } e.geometry.setAttribute('color', new THREE.BufferAttribute(f, 3)); e.geometry.computeVertexNormals(); e.rotation.y = r; return e; };
    const bohne = (x, y, z, r) => { const e = N(new THREE.CapsuleGeometry(0.0075, 0.013, 8, 18), M(0x6fa344, 0.45), x, y, z); e.rotation.set(1.3, 0, r); return e; }; S.tofu = gruppe(w(-0.022, -0.016, 0, 0.25), w(0.024, -0.016, -0.008, -0.3), w(0.001, 0.014, -0.002, 0.7), bohne(-0.006, -0.022, 0.034, 0.4), bohne(0.02, -0.022, 0.03, -0.6), bohne(0.046, -0.022, 0.018, 0.9), bohne(-0.036, -0.022, 0.03, 1.4)); }
  { const b = N(dreh([[0, -0.085], [0.036, -0.085], [0.039, -0.08], [0.047, 0.05], [0, 0.05]], 48), M(0xe9e3d6, 0.4)), deckel = N(new THREE.CylinderGeometry(0.049, 0.049, 0.03, 48), M(0x23282b, 0.45), 0, 0.064), tuelle = N(new THREE.CylinderGeometry(0.013, 0.015, 0.02, 24), M(0x5cc9c2, 0.4), 0.018, 0.088), ring = N(new THREE.CylinderGeometry(0.0445, 0.0433, 0.022, 48), M(0x5cc9c2, 0.45), 0, -0.012); S.shake = gruppe(b, deckel, tuelle, ring); }
  { const glas = N(dreh([[0, -0.066], [0.034, -0.066], [0.037, -0.06], [0.044, 0.07], [0.042, 0.07], [0.035, -0.056], [0, -0.058]], 48), M(0xe8f6fb, 0.06, { transparent: true, opacity: 0.38, side: THREE.DoubleSide })), wasser = N(dreh([[0, -0.056], [0.0345, -0.056], [0.0405, 0.042], [0, 0.042]], 48), M(0x57b9e6, 0.12, { transparent: true, opacity: 0.8 })); glas.renderOrder = 2; S.glas = gruppe(wasser, glas); }
  return S;
}
