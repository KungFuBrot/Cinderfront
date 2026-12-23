// Close-up surfaces: small tiles that the graphics chip draws once at the start. Red and green hold the slope of the surface, blue the
// brightness and alpha the height. Each tile repeats without a seam.
import * as THREE from 'three';

const TOOLS = `precision highp float;
varying vec2 vUv;
vec2 h2(vec2 p,float n){p=mod(p,n);vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h1(vec2 p,float n){return h2(p+7.,n).x;}
float vn(vec2 p,float n){
  vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h1(i,n),h1(i+vec2(1,0),n),f.x),mix(h1(i+vec2(0,1),n),h1(i+vec2(1,1),n),f.x),f.y);
}
float fbm(vec2 p,float n){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p,n);p=p*2.+3.;n*=2.;a*=.5;}return s/.985;}
// nearest and second nearest point, number of the nearest
vec3 cells(vec2 p,float n){
  vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y),o=h2(i+g,n),r=g+o*.9+.05-f;float d=dot(r,r);
    if(d<a){b=a;a=d;id=h1(i+g+31.,n);}else if(d<b)b=d;
  }
  return vec3(sqrt(a),sqrt(b),id);
}
// round pebbles of one size; k: how many of the places are taken
vec2 stones(vec2 p,float n,float k){
  p+=(vec2(vn(p*3.,n*3.),vn(p*3.+9.,n*3.))-.5)*.35;
  vec3 c=cells(p,n);float r=.2+.24*fract(c.z*7.3);
  return c.z<k?vec2(sqrt(max(0.,1.-c.x*c.x/(r*r)))*r*2.2,fract(c.z*17.7)):vec2(0.);
}
// round billows on several scales
float puff(vec2 p){float s=0.,a=.52;for(int i=0;i<4;i++){vec3 c=cells(p,64.);s+=a*(1.-c.x*c.x*1.25);p=p*2.03+3.7;a*=.5;}return s;}
float cracks(vec2 p,float n,float w){p+=(vec2(fbm(p*2.,n*2.),fbm(p*2.+5.,n*2.))-.5)*.7;vec3 c=cells(p,n);return smoothstep(w,0.,c.y-c.x);}
// blades of grass: thousands of short strokes that lie over each other
vec2 blades(vec2 p,float n,float len,float wide,float seed){
  vec2 i=floor(p),best=vec2(0.);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)for(int k=0;k<3;k++){
    vec2 g=i+vec2(x,y),o=h2(g+float(k)*13.7+seed,n),q=h2(g+float(k)*5.1+seed+3.,n);
    float a=q.x*6.283;vec2 d=vec2(cos(a),sin(a)),r=p-g-o;float t=clamp(dot(r,d)/len,0.,1.),bend=(q.y-.5)*.5*t*t*len;
    float s=abs(dot(r-d*t*len,vec2(-d.y,d.x))-bend)+max(0.,abs(dot(r,d)-t*len));
    float w=wide*(1.-t*.85),h=smoothstep(w,w*.35,s)*(.35+.65*t)*(.6+.4*q.y);
    if(h>best.x)best=vec2(h,fract(q.y*9.1)*.6+t*.4);
  }
  return best;
}
`;

// Every surface returns height and brightness
const SURFACES = {
  // packed earth with pebbles, grit and hairline cracks
  dirt: `float g=fbm(p*8.,8.),h=g*.3+vn(p*200.,200.)*.05;float b=.3+g*.42+(vn(p*220.,220.)-.5)*.16;
    float c=cracks(p*7.,7.,.035)*smoothstep(.42,.6,fbm(p*3.+2.,3.));h-=c*.16;b-=c*.26;
    for(int i=0;i<4;i++){float n=i==0?13.:i==1?27.:i==2?52.:96.;vec2 s=stones(p*n+float(i)*3.,n,i==0?.16:i==1?.22:i==2?.3:.42);
      float k=s.x*(i==0?.62:i==1?.42:i==2?.26:.15);if(s.x>0.){h=max(h,h*.4+.12+k);b=mix(b,.36+s.y*.6,.75);}}
    return vec2(h,b);`,
  // dried mud: plates with raised edges and chips
  plates: `vec2 q=p*6.+(vec2(fbm(p*9.,9.),fbm(p*9.+4.,9.))-.5)*1.1;vec3 c=cells(q,6.);float e=c.y-c.x,k=smoothstep(.02,.1,e);
    float f=cracks(p*19.,19.,.05)*.5*step(.35,c.z),g=fbm(p*24.,24.);
    float h=k*(.45+c.z*.2+.2*smoothstep(.4,.05,e))+g*.14-f*.16;
    return vec2(h,.16+k*(.24+c.z*.26)+g*.24-f*.24+(vn(p*230.,230.)-.5)*.14);`,
  // short grass on dark soil
  grass: `float g=fbm(p*7.,7.),h=g*.16,b=.12+g*.18;
    for(int i=0;i<3;i++){float n=i==0?22.:i==1?30.:38.;vec2 s=blades(p*n,n,1.5,.1,float(i)*7.);
      if(s.x>0.){h=max(h,.12+float(i)*.1+s.x*.5);b=mix(b,.28+s.y*.62+float(i)*.05,smoothstep(0.,.25,s.x));}}
    return vec2(h,b);`,
  // fallen leaves and twigs on wet soil
  litter: `float g=fbm(p*9.,9.),h=g*.2,b=.1+g*.2;
    for(int i=0;i<4;i++){float n=i<3?15.+float(i)*4.:12.;vec2 s=i<3?blades(p*n,n,.62,.17,float(i)*7.):blades(p*n,n,1.4,.035,41.);
      if(s.x>0.){h=max(h,.14+float(i)*.09+s.x*.34);b=mix(b,i<3?.16+s.y*.72:.4,smoothstep(0.,.2,s.x));}}
    return vec2(h,b);`,
  // cold stone slabs with frost in the joints
  slab: `vec2 q=p*5.;q.x+=.5*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q);float id=h1(vec2(mod(i.x,5.),mod(i.y,5.))+3.,5.),e=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
    e+=(fbm(p*30.,30.)-.5)*.07;float k=smoothstep(.0,.035,e),g=fbm(p*11.,11.),c=cracks(p*8.,8.,.03)*step(.45,id);
    float h=k*(.45+id*.22)+g*.16-c*.2;return vec2(h,.14+k*(.2+id*.26)+g*.28-c*.2+(1.-k)*.3*vn(p*90.,90.));`,
  // broken rock with layers
  rock: `vec2 w=(vec2(fbm(p*4.,4.),fbm(p*4.+8.,4.))-.5);float l=fbm(vec2(p.x*3.,p.y*14.)+w*3.,14.),s=0.;vec3 c=cells(p*vec2(5.,8.)*1.+w*2.4,40.);
    vec3 c1=cells(p*7.+w*1.8,7.),c2=cells(p*17.+w*2.,17.);float a=c1.y-c1.x,b=c2.y-c2.x;
    s=.3*smoothstep(0.,.25,a)+.18*c1.z+.14*smoothstep(0.,.22,b)+.12*c2.z+abs(fract(l*5.)-.5)*.24;
    return vec2(s+fbm(p*40.,40.)*.14,.14+s*.72+(vn(p*210.,210.)-.5)*.12-smoothstep(.05,0.,a)*.16);`,
  // the overgrowth: swollen skin with veins and pores
  growth: `vec2 w=(vec2(fbm(p*5.,5.),fbm(p*5.+8.,5.))-.5);vec3 c=cells(p*8.+w*2.,8.),d=cells(p*23.+w*3.,23.);float v=smoothstep(.14,0.,c.y-c.x);
    float h=.55*(1.-c.x*c.x)+.16*(1.-d.x)+v*.12;return vec2(h,.2+.42*(1.-c.x)+.2*d.z*(1.-d.x)-v*.05+(vn(p*200.,200.)-.5)*.1);`,
};
// Sprites for effects, 8 x 8 pictures: 32 steps of a fireball that opens and falls apart, 16 clouds of smoke, 16 tongues of flame.
// The height is what covers, the brightness is the heat.
SURFACES.fx = `vec2 g=floor(p*8.),q=fract(p*8.)*2.-1.;float id=g.x+g.y*8.,l=length(q);
    if(id<32.){
      float f=id/31.,R=.46+.46*sqrt(f);vec2 u=q/(.52+.5*f)*1.35+vec2(3.7,9.1-f*.5);u+=(vec2(fbm(u*1.3,64.),fbm(u*1.3+9.,64.))-.5)*.8;
      float n=puff(u),e=1.-l/R,d=smoothstep(0.,.42,e+(n-.6)*.8)*(1.-smoothstep(.5,1.05,f+(.62-n)*.9));
      return vec2(d*(.3+.7*n),clamp((e*.85+(n-.5)*1.7+.42)*(1.22-f*1.55),0.,1.)*step(.01,d));
    }
    if(id<48.){
      vec2 u=q*1.35+id*5.3;u+=(vec2(fbm(u*.9,64.),fbm(u*.9+9.,64.))-.5)*.8;float n=puff(u)*.75+fbm(u*1.6,64.)*.25,d=smoothstep(0.,.8,1.-l/.95+(n-.6)*.6);return vec2(d*(.35+.65*n),0.);
    }
    float s=id*3.7;vec2 u=vec2(q.x*1.5+(fbm(vec2(q.y*1.3+s,s),64.)-.5)*1.1*(q.y+1.),q.y);float h=(q.y+1.)*.5,w=.5*pow(max(0.,1.-h),.65)*smoothstep(-.02,.2,h);
    float n=fbm(vec2(u.x*3.,q.y*1.6)+s,64.),d=smoothstep(0.,.3,w-abs(u.x)*.8+(n-.5)*.62*(.3+h));
    return vec2(d*(.45+.55*n),clamp((w*2.4-abs(u.x)*1.1+.18)*(1.15-h*.6)+(n-.5)*.7,0.,1.));`;
// For units, four independent patterns: red scratches and grain of metal, green dirt and worn paint, blue woven cloth, alpha pores and
// creases
const WEAR = `float sc=0.;for(int i=0;i<4;i++){float a=float(i)*.9+.35,n=9.+float(i)*4.;vec2 q=p*n,g=floor(q),o=h2(g+float(i)*5.,n),d=vec2(cos(a+o.x*2.4),sin(a+o.x*2.4)),r=fract(q)-.5-(o-.5)*.5;
      float t=clamp(dot(r,d),-.42,.42);sc=max(sc,smoothstep(.022,.0,length(r-d*t))*step(.4,o.y)*(1.-abs(t)*2.));}
    float grain=vn(p*250.,250.)*.5+vn(p*125.,125.)*.5,f=fbm(p*9.,9.),e=fbm(p*37.+3.,37.);
    float dirt=smoothstep(.38,.62,f*.62+e*.38);vec2 q=p*64.;float wv=mod(floor(q.x)+floor(q.y),2.);vec2 u=fract(q)-.5;
    float cloth=mix(1.-abs(u.x)*1.8,1.-abs(u.y)*1.8,wv)*(.75+.5*(e-.5));
    vec3 c=cells(p*46.,46.);float fold=abs(fbm(p*vec2(13.,13.)+f*2.,13.)-.5)*2.,pore=.2+smoothstep(.0,.34,c.x)*.38+smoothstep(0.,.2,c.y-c.x)*.1+(e-.5)*.5-(1.-smoothstep(0.,.1,fold))*.22;
    gl_FragColor=clamp(vec4(.35+grain*.3+sc*.6,dirt,cloth,pore),0.,1.);`;

const FULL = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
// Two steps: first height and brightness, then the slope between neighbouring heights
export function bake(r, name, size, depth = 1) {
  const g = new THREE.BufferGeometry(), q = new THREE.Mesh(g), cam = new THREE.Camera(),
    was = r.getRenderTarget(), wrap = THREE.RepeatWrapping;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  q.frustumCulled = false;
  const pass = (fragmentShader, target, uniforms = {}) => {
    const m = q.material = new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false });
    r.setRenderTarget(target);
    r.render(q, cam);
    m.dispose();
  };
  const t = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap,
    wrapT: wrap, anisotropy: 4,
  });
  if (name === 'wear') pass(TOOLS + `void main(){vec2 p=vUv;${WEAR}}`, t);
  else {
    const h = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, wrapS: wrap,
      wrapT: wrap,
    });
    pass(TOOLS + `vec2 surf(vec2 p){${SURFACES[name]}}\nvoid main(){gl_FragColor=vec4(surf(vUv),0.,1.);}`, h);
    pass(
      `varying vec2 vUv;uniform sampler2D tH;
      float at(float x,float y){return texture2D(tH,vUv+vec2(x,y)/${size}.).x;}
      void main(){
        vec2 a=texture2D(tH,vUv).xy,s=vec2(at(-1.,0.)-at(1.,0.),at(0.,-1.)-at(0.,1.))*${(size * .0085 * depth).toFixed(3)};
        s/=sqrt(1.+dot(s,s));
        gl_FragColor=vec4(s*.5+.5,clamp(a.y,0.,1.),clamp(a.x,0.,1.));
      }`,
      t, { tH: { value: h.texture } }
    );
    h.dispose();
  }
  r.setRenderTarget(was);
  g.dispose();
  return t.texture;
}
