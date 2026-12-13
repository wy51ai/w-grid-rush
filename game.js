import {time,showResults} from './results.mjs'
import * as T from 'three'
import {createOpponents} from './opponents.mjs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
const chinese=document.documentElement.lang==='zh-CN'
const tr=(zh,en)=>chinese?zh:en
const $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.05,1400)
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true})
function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()}
resize();onresize=()=>{resize();dirty=true;gridReady=false}
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
// Both builds use the same decoders. The offline build embeds data URLs.
async function unpack(url){
 const response=await fetch(url)
 if(!response.ok)throw new Error('Resource HTTP '+response.status)
 const stream=response.body.pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).arrayBuffer()
}
let pano
async function loadEnvironment(){
 const hdr=new RGBELoader().parse(await unpack('DATA_zwartkops_start_afternoon_2k'))
 pano=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,hdr.type)
 pano.mapping=T.EquirectangularReflectionMapping;pano.flipY=true
 pano.minFilter=pano.magFilter=T.LinearFilter;pano.needsUpdate=true
 scene.environment=pano
}
scene.environmentIntensity=.71;scene.backgroundIntensity=.59
scene.backgroundRotation.y=scene.environmentRotation.y=1.5
scene.fog=new T.FogExp2(0xafc9e4,.00261)
scene.add(new T.HemisphereLight(0xc5ddff,0x635850,.57))
const daylight=V(-18,29,15),sun=new T.DirectionalLight(0xfff0d8,4.95)
scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
Object.assign(sun.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:76})
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00014;sun.shadow.normalBias=.0036;sun.shadow.intensity=.9
function lightCar(){
 let p=player.root.position
 sun.target.position.copy(p)
 sun.position.copy(p).add(daylight)
}
const trackTextures=[]
function trackTexture(url){
 let texture
 trackTextures.push(new Promise((resolve,reject)=>{
  texture=new T.TextureLoader().load(url,resolve,undefined,reject)
 }))
 return texture
}
function photo(data,srgb=true){
 let tex=trackTexture(data)
 if(srgb)tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8
 return tex
}
function add(g,m,parent=scene){let o=new T.Mesh(g,m);parent.add(o);return o}
const basic=(color,map=null)=>new T.MeshBasicMaterial({color,map,side:T.DoubleSide})
function texture(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
// Align the photographed sun with the track's key light.
const clouds=photo("DATA_kloofendal_sky_4k")
clouds.wrapT=T.ClampToEdgeWrapping
const sky=add(new T.SphereGeometry(950,64,32),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,uniforms:{skyTex:{value:clouds},solar:{value:daylight.clone().normalize()}},
 vertexShader:`varying vec3 look;void main(){look=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D skyTex;uniform vec3 solar;varying vec3 look;
 void main(){
  vec3 v=normalize(look);
  float u=.595+(atan(v.z,v.x)-atan(solar.z,solar.x))*.15915494;
  float h=asin(clamp(v.y,0.,1.))*.3183099;
  vec3 c=texture2D(skyTex,vec2(u,.505+.99*h-.021*sin(6.283185*h))).rgb*vec3(.82,.99,1.16);
  c+=vec3(1.,.93,.8)*2.*smoothstep(.999,.99997,dot(v,solar));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
}))
sky.frustumCulled=false;sky.renderOrder=-10
sky.onBeforeRender=(r,s,cam)=>{cam.getWorldPosition(sky.position);sky.updateMatrixWorld()}

let seed=245
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
let curve=new T.CatmullRomCurve3([[0,-170],[0,190],[52,270],[215,303],[294,247],[245,128],[272,61],[416,9],[452,-101],[345,-213],[203,-191],[124,-282],[23,-265]].map(([x,z])=>V(x,0,z)),true)
curve.arcLengthDivisions=4000
let L=curve.getLength(),base=170
function at(d){let u=((d+base)%L+L)%L/L,p=curve.getPointAt(u),t=curve.getTangentAt(u);return {p,t,n:V(t.z,0,-t.x),yaw:Math.atan2(t.x,t.z)}}
function pos(d,x=0,y=0){let {p,n}=at(d);p.addScaledVector(n,x);p.y=y;return p}
$('lengthText').textContent=(L/1000).toFixed(2)+tr(' 公里   /   3 圈',' KM   /   3 LAPS')
function band(x1,x2,y1,y2,mat,repeat=1,from=0,to=L){
 let points=[],uv=[],idx=[],N=Math.ceil((to-from)/2)
 for(let i=0;i<=N;i++){let d=from+(to-from)*i/N;points.push(...pos(d,x1,y1).toArray(),...pos(d,x2,y2).toArray());if(mat===wall||mat===fence)uv.push(i/N*repeat,0,i/N*repeat,1);else uv.push(0,i/N*repeat,1,i/N*repeat);let j=i*2;if(i)idx.push(j-2,j-1,j,j,j-1,j+1)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return add(g,mat)
}
const asphalt=photo("DATA_asphalt_02_diff_2k"),norm=photo("DATA_asphalt_02_nor_gl_2k",false),rough=photo("DATA_asphalt_02_rough_1k",false)
for(let t of [asphalt,norm,rough])t.repeat.set(2.5,2.5)
let grass=photo("DATA_aerial_grass_rock_diff_1k");grass.repeat.set(188,188)
add(new T.PlaneGeometry(2000,2000),new T.MeshLambertMaterial({color:0x96ad72,map:grass})).rotation.x=-Math.PI/2;scene.children.at(-1).position.y=-.035
const pavement=new T.MeshStandardMaterial({map:asphalt,color:0x888c94,normalMap:norm,normalScale:new T.Vector2(.152,.152),roughnessMap:rough,roughness:.98,side:T.DoubleSide})
// Stable road-space shallow water. One planar capture is shared by all
// patches, and only the main camera samples it (not the mirrors or probes).
const wetView=new T.PerspectiveCamera()
const waterTarget=new T.WebGLRenderTarget(1,1,{
 type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
 minFilter:T.LinearFilter,magFilter:T.LinearFilter
})
const reflectedY=new T.Matrix4().makeScale(1,-1,1)
function roadNoise(){
 const pixels=new Uint8Array(256*256*4)
 let s=1837
 for(let i=0;i<pixels.length;i++){s=s*16807%2147483647;pixels[i]=s%256}
 const t=new T.DataTexture(pixels,256,256,T.RGBAFormat)
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter
 t.generateMipmaps=true;t.needsUpdate=true
 return t
}
function hollow(d){
 const {p,t}=at(d)
 return new T.Vector4(p.x,p.z,t.x,t.z)
}
const wetUniforms={
 roadField:{value:roadNoise()},wetScene:{value:waterTarget.texture},wetPixel:{value:new T.Vector2()},
 hasReflection:{value:0},straightDip:{value:hollow(0)},bendDip:{value:hollow(615)}
}
function reflectRoad(still){
 camera.updateMatrixWorld()
 const canvas=renderer.domElement
 const scale=Math.min(still?.77:.46,(still?1344:800)/Math.max(canvas.width,canvas.height))
 const w=Math.max(1,Math.round(canvas.width*scale)),h=Math.max(1,Math.round(canvas.height*scale))
 waterTarget.setSize(w,h)
 wetUniforms.wetPixel.value.set(1/w,1/h)
 // Reflect the camera about y=0, reversing its local up axis as well to
 // preserve handedness. Invert the off-centre lens shift on the home screen.
 wetView.matrix.copy(reflectedY).multiply(camera.matrixWorld).multiply(reflectedY)
 wetView.matrix.decompose(wetView.position,wetView.quaternion,wetView.scale)
 wetView.projectionMatrix.copy(camera.projectionMatrix)
 wetView.projectionMatrix.elements[9]*=-1
 wetView.projectionMatrixInverse.copy(wetView.projectionMatrix).invert()
 wetView.near=camera.near;wetView.far=camera.far
 const target=renderer.getRenderTarget(),shadows=renderer.shadowMap.enabled
 road.visible=tyreMarks.visible=false
 renderer.shadowMap.enabled=false
 renderer.setRenderTarget(waterTarget)
 try{renderer.render(scene,wetView)}
 finally{
  renderer.setRenderTarget(target)
  road.visible=tyreMarks.visible=true
  renderer.shadowMap.enabled=shadows
 }
}
const wetSurface=`
 uniform sampler2D roadField,wetScene;
 uniform vec2 wetPixel;
 uniform vec4 straightDip,bendDip;
 uniform float hasReflection;
 varying vec3 surfacePoint;
 varying vec4 surfaceClip;
 varying float lateral;
 float rainfall(vec2 p){
  vec2 q=p*vec2(1.4,1.1);
  return .48*texture2D(roadField,q/512.).r
       + .27*texture2D(roadField,q/192.).g
       + .15*texture2D(roadField,q/73.).b
       + .07*texture2D(roadField,q/25.).a
       + .03*texture2D(roadField,q/8.).r;
 }
 float depression(vec4 anchor,vec2 p){
  vec2 v=p-anchor.xy;
  vec2 local=vec2(dot(v,vec2(anchor.w,-anchor.z)),dot(v,anchor.zw));
  vec2 d=(local-vec2(.12,2.64))/vec2(2.55,1.08);
  vec2 e=(local-vec2(-.6,-3.75))/vec2(1.23,1.6);
  return max(0.,1.-min(dot(d,d),dot(e,e))*.59);
 }
`
const wetMix=`
 if(hasReflection>.5){
  vec2 p=surfacePoint.xz;
  float pool=max(depression(straightDip,p),depression(bendDip,p));
  float basin=rainfall(p)+.048*smoothstep(3.,7.5,abs(lateral));
  float edge=basin+.27*pool;
  float width=.022+min(.075,fwidth(edge));
  float water=smoothstep(.684-width,.684+width,edge);
  float damp=smoothstep(.47,.696,edge);
  vec3 eye=cameraPosition-surfacePoint;
  float fade=1.-smoothstep(48.,138.,length(eye));
  float grazing=pow(1.-clamp(normalize(eye).y,0.,1.),4.);
  vec2 ripple=texture2D(roadField,p/31.).gb-.5;
  vec2 ripple2=texture2D(roadField,p/5.).rg-.5;
  vec2 st=surfaceClip.xy/surfaceClip.w*vec2(.5,-.5)+.5;
  st+=(ripple*.0023+ripple2*.0013)*vec2(.55,1.)*(1.6-water*.8);
  vec2 blur=wetPixel*vec2(1.2,2.2)*(1.4-.85*water);
  vec3 mirror=.4*texture2D(wetScene,st).rgb;
  mirror+=.15*(texture2D(wetScene,st+blur).rgb+texture2D(wetScene,st-blur).rgb
              +texture2D(wetScene,st+vec2(blur.x,-blur.y)).rgb
              +texture2D(wetScene,st+vec2(-blur.x,blur.y)).rgb);
  float reflectivity=(.13+.76*grazing)*(.10*damp+.9*water)*fade;
  // Wet aggregate stays visible in the shallows, with a dark damp rim.
  vec3 ground=outgoingLight*(1.-.32*damp-.14*water);
  outgoingLight=mix(ground,mirror*vec3(.94,.98,1.),reflectivity);
 }
 #include <opaque_fragment>
`

// Feather the moving directional shadow map on the long asphalt strip.
pavement.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,wetUniforms)
 shader.vertexShader='varying vec3 surfacePoint;varying vec4 surfaceClip;varying float lateral;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  surfacePoint=position;surfaceClip=gl_Position;lateral=(uv.x-.5)*16.;`)
 shader.fragmentShader=wetSurface+shader.fragmentShader.replace('#include <opaque_fragment>',wetMix)
 const chunk=T.ShaderChunk.shadowmap_pars_fragment.replace('return mix( 1.0, shadow, shadowIntensity );',
  'vec2 edge=abs(shadowCoord.xy-.5);return mix(1.,shadow,shadowIntensity*(1.-smoothstep(.32,.5,max(edge.x,edge.y))));')
 shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',chunk)
}
let road=band(-8,8,0,0,pavement,Math.round(L/40)*2);road.receiveShadow=true
let rubber=texture(1024,2048,(c,w,h)=>{
 for(let i=0;i<780;i++){
 let x=rand()*w
 c.strokeStyle='rgba(15,12,13,'+(.007+rand()*.011)+')'
 c.lineWidth=rand()*11
 c.beginPath()
 for(let y=-10;y<h+20;y+=10)c.lineTo(x+Math.sin(y/h*2*Math.PI)*14,y)
 c.stroke()
 }
 for(let i=0;i<135;i++){
 let x=120+rand()*725,y=rand()*h
 c.strokeStyle='rgba(12,11,10,'+(.006+rand()*.037)+')'
 c.lineWidth=6+rand()*15
 for(let dx of [-46,46]){
 c.beginPath();c.moveTo(x+dx,y);c.quadraticCurveTo(x+dx+13,y-190,x+dx+rand()*27,y-rand()*600);c.stroke()
 }}
})
const tyreMarks=band(-8,8,.002,.002,new T.MeshBasicMaterial({transparent:true,map:rubber,depthWrite:false,side:T.DoubleSide}),Math.round(L/34))
const white=basic(0xc9c7bd),red=basic(0xb4101e),dark=basic(0x182333)
const curb=basic(0xffffff,texture(256,512,c=>{c.fillStyle='#d9d7d3';c.fillRect(0,0,256,512);c.fillStyle='#b3161f';c.fillRect(0,0,256,256)
 for(let i=0;i<512;i+=32){c.fillStyle='#0005';c.fillRect(0,i,256,4);c.fillStyle='#fff4';c.fillRect(0,i+4,256,2)}
 for(let i=0;i<2000;i++){c.fillStyle='#21182115';c.fillRect(rand()*256,rand()*512,rand()*3,rand()*41)}
}))
function sign(words,bg,fg){const m=basic(0xffffff,texture(1024,128,c=>{c.fillStyle=bg;c.fillRect(0,0,1024,128);c.fillStyle=fg;c.textAlign='center';c.font='italic 1000 77px Arial';c.fillText(words,512,94,948)}))
 m.map.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy())
 m.side=T.FrontSide
 return m
}
// Printed faces are part of the solid sign, not separate coplanar decals.
const signEdge=new T.MeshLambertMaterial({color:0x202839})
function signBox(d,x,y,w,h,depth,front,back=front){
 const m=add(new T.BoxGeometry(w,h,depth),[signEdge,signEdge,signEdge,signEdge,back,front])
 m.position.copy(pos(d,x,y));m.rotation.y=at(d).yaw;m.castShadow=true
 return m
}
const ad=sign('ZYNTIQ   /   ORKYNE','#172235','#ffffff')
let batches={}
function block(p,w,h,l,yaw,color,tilt=0){
 let dummy=new T.Object3D();dummy.position.copy(p);dummy.scale.set(w,h,l);dummy.rotation.set(0,yaw,tilt,'YXZ');dummy.updateMatrix();(batches[color]??=[]).push(dummy.matrix)
}
function place(d,x,y,w,h,l,color,tilt=0){block(pos(d,x,y),w,h,l,at(d).yaw,color,tilt)}
const steel=0x747780,concrete=0x89898b
const meshFence=texture(128,128,(c,w,h)=>{
 c.lineWidth=1.1;c.strokeStyle='#46454b'
 for(let i=-128;i<256;i+=16){c.beginPath();c.moveTo(i,0);c.lineTo(i+128,128);c.moveTo(i,0);c.lineTo(i-128,128);c.stroke()}
})
meshFence.repeat.set(3,1)
const fence=new T.MeshBasicMaterial({map:meshFence,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.62})
function span(p,q,w,color){
 let o=new T.Object3D()
 o.position.lerpVectors(p,q,.5);o.scale.set(w,w,p.distanceTo(q));o.lookAt(q);o.updateMatrix()
 ;(batches[color]??=[]).push(o.matrix)
}
const fans=texture(2048,256,(c,w,h)=>{
 for(let k=0;k<46;k++){
  let x=23+43*k+rand()*6,y=85+rand()*28
  let shirt=['#a31c23','#942025','#637486','#172534','#b8bec3','#29232a','#a09174'][Math.floor(rand()*7)]
  c.fillStyle=shirt;c.fillRect(x-17,y,34,57)
  c.beginPath();c.ellipse(x,y,18,8,0,0,7);c.fill()
  let skin=['#b48a70','#865e50','#d4a183'][k%3]
  c.fillStyle=skin;c.fillRect(x-5,y-11,11,11);c.beginPath();c.ellipse(x,y-17,10,13,0,0,7);c.fill()
  c.fillStyle=rand()>.5?shirt:'#21191c';c.beginPath();c.arc(x,y-21,11,Math.PI,2*Math.PI);c.fill()
  c.fillRect(x-12,y-23,24,4)
  for(let s of [-1,1]){
   c.strokeStyle=skin;c.lineWidth=8;c.beginPath();c.moveTo(x+s*17,y+6);c.lineTo(x+s*19,y+22);c.lineTo(x+s*10,y+37);c.stroke()
   c.strokeStyle='#171b22';c.lineWidth=14;c.beginPath();c.moveTo(x+9*s,y+46);c.lineTo(x+s*12,y+112);c.stroke()
  }
  c.fillStyle='#11141f70';c.fillRect(x-15,y+7,8,39)
 }
})
const crowd=new T.MeshBasicMaterial({map:fans,vertexColors:true,side:T.DoubleSide,alphaTest:.37,color:0x9798a8})
const concreteMap=photo('DATA_concrete_wall_007_diff_1k'),concreteNormal=photo('DATA_concrete_wall_007_nor_gl_1k',false)
const cement=(x,y)=>{
 const base=concreteMap.clone(),normal=concreteNormal.clone()
 for(const t of [base,normal]){t.repeat.set(x,y);t.needsUpdate=true}
 return new T.MeshStandardMaterial({map:base,normalMap:normal,normalScale:new T.Vector2(.32,.32),side:T.DoubleSide,color:0xcad7ec,roughness:.8})
}
const grandstand=cement(3,.3),wall=cement(17,.34)
// Use a single curved surface for both concrete and the advertising print.
// Unwrapped coordinates keep mip selection stable across panel boundaries.
wall.onBeforeCompile=shader=>{
 shader.uniforms.printMap={value:ad.map}
 shader.vertexShader='varying vec2 wallUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n wallUV=uv;')
 shader.fragmentShader='uniform sampler2D printMap;varying vec2 wallUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec2 p=vec2(wallUV.x*8.,(wallUV.y-.085)/.86);
  vec3 printColor=texture2D(printMap,p).rgb;
  vec2 edge=abs(vec2(fract(wallUV.x)-.5,p.y-.5));
  vec2 aa=max(fwidth(vec2(wallUV.x,p.y)),vec2(.0001));
  vec2 cover=1.-smoothstep(vec2(.25,.5)-aa,vec2(.25,.5)+aa,edge);
  outgoingLight=mix(outgoingLight,printColor,cover.x*cover.y);
  #include <opaque_fragment>`)
}
const glazed=texture(1536,384,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,0,h)
 g.addColorStop(0,'#425469');g.addColorStop(.1,'#263445');g.addColorStop(1,'#0b111d')
 c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let i=0;i<12;i++){
  const x=i*128
  c.fillStyle=i%3===1?'#111824':'#213345';c.fillRect(x,138,122,220)
  for(let j=0;j<5;j++){c.fillStyle='#05091388';c.fillRect(x,147+j*39,118,4)}
  c.fillStyle='#9bb5c5';c.fillRect(x,120,115,3)
  c.fillStyle=i%5===0?'#1c293a':'#f5f4d6';c.fillRect(x+20,84,90,5)
  c.fillStyle='#0c1017';c.fillRect(x,0,7,h)
  c.fillStyle='#b2d2ff18';c.fillRect(x+7,0,10,h)
  c.fillStyle='#0a1225';c.fillRect(x+5,293,95,80)
 }
})
const glass=new T.MeshStandardMaterial({map:glazed,metalness:.18,roughness:.14,side:T.DoubleSide})
glass.onBeforeCompile=shader=>{
 shader.uniforms.cloudMap={value:clouds}
 shader.fragmentShader='uniform sampler2D cloudMap;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
  vec2 skyUV=vec2(.2055+atan(refl.z,refl.x)*.15915494,.5+asin(clamp(refl.y,0.,1.))*.31831);
  vec3 glassSky=texture2D(cloudMap,skyUV).rgb;
  float glancing=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
  outgoingLight+=glassSky*vec3(.37,.57,.78)*(.35+glancing*.75);
  #include <opaque_fragment>`)
}
const shutters=texture(512,384,(c,w,h)=>{
 let g=c.createLinearGradient(0,0,0,h)
 g.addColorStop(0,'#17232d');g.addColorStop(.24,'#818b94');g.addColorStop(1,'#3c464f')
 c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let y=0;y<h;y+=11){c.fillStyle='#1518279a';c.fillRect(0,y,w,2);c.fillStyle='#ffffff55';c.fillRect(0,y+2,w,1)}
 for(let x=22;x<480;x+=96){c.fillStyle='#242934';c.fillRect(x,138,82,46);c.fillStyle='#3b5363';c.fillRect(x+3,141,76,32)}
 c.fillStyle='#d81d32';c.fillRect(0,h-65,w,9)
})
const shutter=basic(0xbbc3cc,shutters)
const pitLabels=Array.from({length:12},(_,i)=>sign('BOX    /    '+String(i+1).padStart(2,'0')+'        EIRAVON','#171f2a','#f7f8fd'))
const fascia=sign('E I R A V O N     /     P I T    L A N E','#e6e6de','#142233')
const trackside=sign('WEDULAB    RACING     /     07','#990817','#fffbee')
const strip=sign('KELVIXA      •      NEVYQ      •      ORKYNE','#151822','#ffffff')
const facades=new Map()
function facade(d,x,h,l,height,mat,s=1){
 let g=new T.PlaneGeometry(l,height)
 if(mat===crowd){
  const uv=g.attributes.uv,offset=rand(),columns=.85+rand()*.26
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*columns+offset)
  const shade=(.75+.26*rand())*(1.1-.05*h)
  g.setAttribute('color',new T.Float32BufferAttribute(Array(12).fill(shade),3))
 }
 g.rotateY(at(d).yaw-s*Math.PI/2);g.translate(...pos(d,x,h).toArray())
 if(!facades.has(mat))facades.set(mat,[])
 facades.get(mat).push(g)
}
// Orthographic Cycles plates and a photographic conifer atlas. Each tree
// faces the viewer about its own vertical axis, including in cube captures.
function foliageTexture(data){
 const t=trackTexture(data)
 t.colorSpace=T.SRGBColorSpace
 return t
}
const spruce=foliageTexture('DATA_conifers')
const species=[
 [foliageTexture('DATA_island_tree_01_0'),0,1,1.02],
 [foliageTexture('DATA_island_tree_01_1'),0,1,1.02],
 [foliageTexture('DATA_tree_small_02_0'),0,1,1.06],
 [foliageTexture('DATA_tree_small_02_1'),0,1,1.02],
 [spruce,.002,.155,.48],[spruce,.777,.864,.32],[spruce,.87,.997,.42]
].map(([map,u,v,width])=>({map,u,v,width,trees:[]}))
function plant(point,h,kind){
 const type=species[kind],w=h*type.width*(.83+rand()*.44)
 point.y=h*(kind<4?.438:.49)-.08
 const matrix=new T.Matrix4().makeScale(w,h,1).setPosition(point)
 const color=(kind<4?new T.Color(.45,.71,.52):new T.Color(1.02,1.51,1.01)).multiplyScalar(.73+rand()*.49)
 if(h<5)color.multiplyScalar(.67)
 type.trees.push({matrix,color})
}
function growForest(){
 for(const {map,u,v,trees} of species){
  const geo=new T.PlaneGeometry(1,1),uv=geo.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setX(j,u+(v-u)*uv.getX(j))
  const mat=new T.MeshBasicMaterial({map,alphaTest:.31,side:T.DoubleSide,alphaToCoverage:true})
  mat.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    vec3 root=instanceMatrix[3].xyz;
    vec2 facing=normalize(cameraPosition.xz-root.xz+vec2(.0001));
    vec3 offset=vec3(facing.y,0.,-facing.x)*position.x*instanceMatrix[0].x;
    offset.y=position.y*instanceMatrix[1].y;
    vec4 mvPosition=modelViewMatrix*vec4(root+offset,1.);
    gl_Position=projectionMatrix*mvPosition;
    vColor.rgb*=mix(.31,1.16,smoothstep(-.47,.43,position.y));
   `)
  }
  // Project the canopy texture along the sun onto the grass only.
  const shade=new T.InstancedMesh(geo,new T.MeshBasicMaterial({
   map,color:0x091116,transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false
  }),trees.length)
  const across=V(daylight.z,0,-daylight.x).normalize()
  trees.forEach(({matrix},i)=>{
   const p=new T.Vector3().setFromMatrixPosition(matrix)
   const u=across.clone().multiplyScalar(matrix.elements[0])
   const v=daylight.clone().multiplyScalar(-matrix.elements[5]/daylight.y);v.y=0
   p.addScaledVector(daylight,-p.y/daylight.y);p.y=-.027
   shade.setMatrixAt(i,new T.Matrix4().makeBasis(u,v,V(0,1,0)).setPosition(p))
  })
  scene.add(shade)
  const mesh=new T.InstancedMesh(geo,mat,trees.length)
  trees.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
  mesh.renderOrder=3
  scene.add(mesh)
 }
}
// A distant wooded ridge breaks the skyline beyond the stands.
for(let k=0;k<2;k++){
 const pts=[],tints=[],faces=[]
 for(let i=0;i<=480;i++){
  const a=i*Math.PI/240,r=490+170*k+22*Math.sin(6*a)
  const h=18+k*19+8*Math.sin(5*a+2*k)+8*Math.sin(9*a+k)+4*Math.sin(19*a)+rand()*3
  for(let j=0;j<=3;j++){
   const d=r+j*32
   pts.push(220+Math.sin(a)*d,h*j/3-2,Math.cos(a)*d)
   tints.push(...new T.Color(k?0x829fbf:0x617c93).multiplyScalar(.66+.32*j/3+.1*rand()).toArray())
   const n=i*4+j
   if(i&&j)faces.push(n-5,n-4,n,n-5,n,n-1)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('color',new T.Float32BufferAttribute(tints,3));g.setIndex(faces)
 add(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}))
}
// The runoff is continuous across each pair of two-metre track samples.
// Only the width of the gravel trap changes with the local bend.
const shoulder=cement(.23,2.1)
shoulder.color.setHex(0x509487)
const kerbPaint=new T.MeshStandardMaterial({map:curb.map,color:0xc5c5c5,roughness:.77,side:T.DoubleSide,
 normalMap:shoulder.normalMap,normalScale:new T.Vector2(.24,.24)})
const edgeMaps={
 turfColor:{value:photo('DATA_leafy_grass_diff_1k')},
 turfN:{value:photo('DATA_leafy_grass_nor_gl_1k',false)},
 turfARM:{value:photo('DATA_leafy_grass_arm_1k',false)},
 sandColor:{value:photo('DATA_gravelly_sand_diff_1k')},
 sandN:{value:photo('DATA_gravelly_sand_nor_gl_1k',false)},
 sandARM:{value:photo('DATA_gravelly_sand_arm_1k',false)},
 groundNoise:wetUniforms.roadField
}
const vergeMat=new T.MeshStandardMaterial({side:T.DoubleSide})
vergeMat.onBeforeCompile=shader=>{
 Object.assign(shader.uniforms,edgeMaps)
 const vary='varying vec2 terrainUV; varying vec2 vergeBand;\n'
 shader.vertexShader=vary+'attribute float grassWidth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  terrainUV=vec2(position.x,-position.z);
  vergeBand=vec2(uv.x*3.5,grassWidth);`)
 shader.fragmentShader=vary+`
  uniform sampler2D turfColor,turfN,turfARM,sandColor,sandN,sandARM,groundNoise;
 `+shader.fragmentShader.replace('#include <map_fragment>',`
  vec2 p=terrainUV;
  float x=vergeBand.x;
  vec3 patches=texture2D(groundNoise,p/640.).rgb;
  vec3 wear=texture2D(groundNoise,p/91.).rgb;
  vec3 grain=texture2D(groundNoise,p/12.).rgb;
  float mood=patches.r*.53+wear.g*.33+grain.b*.14;
  float border=x-vergeBand.y+(wear.r-.5)*.35+(grain.r-.5)*.16;
  float width=.105+min(.26,fwidth(border));
  float gravel=smoothstep(-width,width,border);
  float bare=1.-smoothstep(.015,.13+.21*wear.b,x+.07*(grain.b-.5));
  float sand=max(gravel,bare*.87);
  vec2 leafUV=p/1.13+.068*patches.rb;
  vec2 stoneUV=p/2.29+.058*patches.gb;
  vec2 rotated=mat2(.8,.6,-.6,.8)*p;
  vec3 sod=texture2D(turfColor,leafUV).rgb;
  vec3 grit=texture2D(sandColor,stoneUV).rgb;
  sod=mix(sod,texture2D(turfColor,rotated/2.61).rgb,.13+.36*patches.b);
  grit=mix(grit,texture2D(sandColor,rotated/3.17).rgb,.18+.25*patches.g);
  vec3 lawn=sod*mix(vec3(.105,.31,.08),vec3(.49,.96,.235),smoothstep(.11,.94,mood));
  vec3 stones=grit*vec3(1.03,1.23,1.45)*(.68+.54*mood)*(.77+.39*grain.r);
  // Break the rake grooves up in disturbed areas and remove them
  // below pixel scale so they stay still on a fast approach.
  float rake=x*54.+.72*wear.r+1.44*patches.r;
  float resolved=1.-smoothstep(.55,2.7,fwidth(rake));
  float grooves=gravel*resolved*smoothstep(.12,.68,patches.b+.18*grain.g);
  stones*=1.-grooves*.23*pow(.5+.5*cos(rake),3.);
  lawn*=1.+.052*sin(x*4.65+wear.g*.18);
  float moisture=smoothstep(.38,.81,.56*patches.g+.29*wear.b+.15*grain.g);
  vec2 arm=mix(texture2D(turfARM,leafUV).rg,texture2D(sandARM,stoneUV).rg,sand);
  float contact=(.56+.44*smoothstep(0.,.13,x))*(.45+.55*smoothstep(0.,.55,3.5-x));
  diffuseColor.rgb=mix(lawn,stones,sand)*contact*(.32+.68*arm.x)*(1.-moisture*.26);
  vec2 slope=mix(texture2D(turfN,leafUV).rg,texture2D(sandN,stoneUV).rg,sand)*2.-1.;
 `).replace('#include <roughnessmap_fragment>',`
  float roughnessFactor=clamp(.43+.58*arm.y-.18*moisture,.54,1.);
 `).replace('#include <normal_fragment_maps>',`
  vec2 across=dFdx(x)*dFdx(p)+dFdy(x)*dFdy(p);
  slope-=.14*grooves*sin(rake)*across/max(length(across),.0000001);
  normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,-slope.y)*.79);
 `)
}
// Small tapered blades and irregular chips break up the flat silhouette in
// low shots. Each chunk has a fixed seed and fades away before culling.
// Detail is visible to the main camera only. Reflections, rear mirrors
// and the environment capture use the underlying material.
camera.layers.enable(1)
const vergeChunks=[]
const stoneContact=new T.MeshBasicMaterial({color:0x3f2f1f,transparent:true,opacity:.58,depthWrite:false,
 map:texture(64,64,c=>{
  const fade=c.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#fff');fade.addColorStop(.45,'#fffc');fade.addColorStop(1,'#fff0')
  c.fillStyle=fade;c.fillRect(0,0,64,64)
 })})
const contactPlane=new T.PlaneGeometry(3.9,3.38).rotateX(-Math.PI/2)
function detailFade(shader){
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   transformed*=1.-smoothstep(12.,36.,distance(cameraPosition,instanceMatrix[3].xyz));`)
}
stoneContact.onBeforeCompile=detailFade
function surfaceDetail(stone){
 const m=new T.MeshLambertMaterial({vertexColors:true,side:stone?T.FrontSide:T.DoubleSide})
 m.onBeforeCompile=shader=>{
  detailFade(shader)
  // A narrow blade transmits sunlight from either side. Bias its normal
  // upwards to keep the thin back faces in the same light as the lawn.
  if(!stone)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
   #include <normal_fragment_begin>
   normal=normalize(mat3(viewMatrix)*vec3(0.,1.,0.)+.39*normal);`)
 }
 const g=stone?new T.IcosahedronGeometry(1,0):new T.BufferGeometry()
 const colors=[]
 if(stone){
  const v=g.attributes.position
  for(let j=0;j<v.count;j++){
   const k=.82+.18*v.getY(j)
   colors.push(k,k,k)
  }
 }else{
  const points=[]
  for(let clump=0;clump<9;clump++){
   const x=Math.cos(clump*2.4)*Math.sqrt(clump)*1.02
   const z=Math.sin(clump*2.4)*Math.sqrt(clump)*1.02
   for(let i=0;i<5;i++){
    const a=i*2.4+clump,b=Math.sin(a),c=Math.cos(a),h=(1.1-i*.12)*(.78+.25*Math.cos(clump*5.7))
    const w=.056+.012*Math.sin(a*13)
    points.push(x+b*.1-c*w,0,z+c*.1+b*w,x+b*.1+c*w,0,z+c*.1-b*w,x+b*(.27+i*.089),h,z+c*(.27+i*.089))
    colors.push(.43,.53,.3,.47,.56,.33,1.4,1.32,1.15)
   }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.computeVertexNormals()
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 return {g,m}
}
const blades=surfaceDetail(false),chips=surfaceDetail(true)
function verge(s){
 const strip=band(9.5*s,13*s,.008,.008,vergeMat)
 strip.receiveShadow=true
 const g=strip.geometry,v=g.attributes.position,N=v.count/2-1,width=[]
 for(let j=0;j<=N;j++){
  const d=L*j/N
  const bend=-s*at(d-28).n.dot(at(d+28).t)
  const span=3.83-3.38*T.MathUtils.smoothstep(bend,.16,.65)
  width.push(span,span)
 }
 g.setAttribute('grassWidth',new T.Float32BufferAttribute(width,1))
 let state=s===1?613:1029
 const random=()=>{state=state*16807%2147483647;return state/2147483647}
 const item=new T.Object3D(),color=new T.Color(),a=V(),b=V(),c=V()
 for(let j=0;j<N;j+=10){
  const end=Math.min(j+10,N)
  const chunk=new T.Group()
  const center=V().fromBufferAttribute(v,2*Math.floor((j+end)/2))
  for(const kit of [blades,chips]){
   const stone=kit===chips,limit=(end-j)*(stone?232:102)
   const batch=new T.InstancedMesh(kit.g,kit.m,limit)
   let count=0
   for(let k=0;k<limit;k++){
    const t=j+(end-j)*random(),i=2*Math.floor(t),f=t%1
    const span=T.MathUtils.lerp(width[i],width[i+2],f)
    const x=.025+3.43*random()
    if(stone?x<span+.018&&x>.11:x<.12||x>span-.045)continue
    a.fromBufferAttribute(v,i).lerp(c.fromBufferAttribute(v,i+2),f)
    b.fromBufferAttribute(v,i+1).lerp(c.fromBufferAttribute(v,i+3),f)
    item.position.copy(a).lerp(b,x/3.5)
    const size=stone?.006+.025*random()**2:.019+.044*random()**2
    item.scale.set(size*(.65+.52*random()),stone?size*.51:size,size*.77)
    item.position.y+=stone?.001:-.002
    item.rotation.y=random()*Math.PI*2
    item.updateMatrix()
    batch.setMatrixAt(count,item.matrix)
    color.setHex(stone?(random()<.34?0x897a6c:0xc2a689):(random()<.3?0x83752d:0x596c2a))
    batch.setColorAt(count++,color.multiplyScalar(.64+.62*random()))
   }
   batch.count=count
   if(count){
    batch.receiveShadow=true;chunk.add(batch)
    if(stone){
     const ao=new T.InstancedMesh(contactPlane,stoneContact,0)
     ao.instanceMatrix=batch.instanceMatrix;ao.count=count
     chunk.add(ao)
    }
   }
  }
  for(const part of chunk.children)part.layers.set(1)
  scene.add(chunk);vergeChunks.push({chunk,center})
 }
}
for(let s of [-1,1]){
 band(7.81*s,8*s,.009,.009,white)
 band(8*s,9.1*s,.008,.064,kerbPaint,Math.round(L/5)).receiveShadow=true
 band(9.1*s,9.5*s,.064,.008,shoulder,Math.round(L/4)).receiveShadow=true
 verge(s)
 band(13*s,13*s,0,1.2,wall,Math.round(L/72)*s)
 band(13*s,13*s,1.2,1.28,red)
 band(13*s,13*s,1.28,4.1,fence,Math.round(L/3))
 for(let d=0;d<L;d+=5){
  place(d,13*s,2.06,.074,4.12,.062,steel)
  place(d,12.79*s,4.37,.067,.703,.064,steel,s*.68)
 }
 for(let y of [1.33,2.6,4.1,4.63])band(13*s,13*s,y,y+.024,dark)
 for(let d=-148;d<182;d+=12){
 if(s===1){
  const bay=(d+148)/12
  place(d,22,5.36,11,10.67,12.2,0x424b55)
  for(let i=0;i<2;i++){
   let y=5.57+i*3.07
   place(d,16.05,y-1.31,2.52,.62,12.1,concrete)
   facade(d,16.32,y,12,2.63,glass)
   for(let j=-6;j<6;j+=1.5){
    place(d+j,16.17,y,.24,2.79,.082,0x222e3a)
    place(d+j,14.89,y-.72,.044,1.18,.05,steel)
   }
   for(let j=0;j<4;j++)place(d,14.89,y-.27-j*.248,.052,.036,12.1,steel)
   place(d,16.115,y+.57,.126,.057,12.1,0x121620)
   place(d,15.4,y+1.28,2.2,.09,12.12,0xe7eaec)
  }
  // Alternating sun shades, deeper service cores and rooftop plant.
  if(bay%4===1){
   place(d,16.1,11.28,4.3,1.52,12.1,0x414854)
   for(let k=0;k<11;k++)place(d,13.94,10.8+k*.103,.095,.039,12,0x8a949b)
   for(let k=0;k<4;k++)place(d+2.8*k-4.2,14.85,7.44,.88,6.38,.16,0xb5bec8,-.085)
  }
  if(bay%5===2){
   place(d,18.3,12.66,5,4.14,10.6,0x252e38)
   facade(d,15.73,13.06,10.65,2.7,glass)
   for(let i=-5;i<=5;i++)place(d+i,15.6,13.06,.17,2.7,.084,steel)
   place(d,17.7,14.68,6.47,.23,11.7,0xb2bdc3)
   place(d-3,17,16,.044,3.6,.044,steel)
  }else{
   place(d+2,18.14,11.22,2.51,1.21,3.66,0x97a0a4)
   for(let j=0;j<5;j++)place(d+2,16.84,10.91+j*.16,.11,.086,3.42,0x39414b)
  }
  place(d,16,10.61,4.13,.27,12.15,0xc6c6c5)
  place(d,13.98,10.5,.11,.42,12.15,0xb21822)
  facade(d,14.55,4.16,11.75,1.06,bay%4===1?fascia:bay%4===3?pitLabels[bay%12]:trackside)
  for(let j=-4;j<=4;j+=4){
   place(d+j,16.33,1.65,.23,3.48,3.81,0x141820)
   place(d+j-1.94,15.99,1.8,.95,3.6,.25,concrete)
   if((bay+j)%3)facade(d+j,16.09,1.69,3.68,3.3,shutter)
   else{
    place(d+j,16.06,2.93,.12,.072,3.2,0xfffcee)
    for(let k=0;k<3;k++)place(d+j-.98+k*.99,16,.57,.29,1.14,.88,k===2?0xa30916:0x292e39)
   }
   place(d+j,15.33,3.52,2.1,.11,4,0x747b80)
  }
  continue
 }
 for(let i=0;i<14;i++){
  let x=s*(16+i*.853),y=1.6+i*.46
  place(d,x,y,.93,.57,12.14,0x242c36)
  facade(d,x,y+.785,10.68,1.85,crowd,s)
  place(d-5.57,x,y+.25,.91,.13,.89,concrete)
  if(i%2===0)place(d-5.1,x,y+.89,.048,1.2,.048,steel)
 }
 place(d,s*27.2,5.36,.31,11.22,.29,steel)
 place(d,s*21.3,10.47,16.2,.135,12.11,0x353843,-s*.09)
 place(d,s*13.28,11.12,.15,.33,12.1,0xb7b8ba)
 place(d,s*13.28,10.92,.15,.09,12.1,0xb7121a)
 span(pos(d,s*27.1,8.68),pos(d,s*13.28,11.02),.126,0x474954)
 for(let j=0;j<7;j++){
  let x=27.1-j*1.97,y=8.68+j*.334
  span(pos(d,s*x,y),pos(d,s*(x-1),9.78+j*.174),.064,steel)
  span(pos(d,s*(x-1),9.78+j*.174),pos(d,s*(x-1.97),y+.334),.064,steel)
  place(d,s*x,9.79+j*.17,.073,.086,12.1,0x181b24)
 }
 span(pos(d-5.1,s*15.6,2.94),pos(d-5.1,s*27.45,9.31),.058,steel)
 for(let k=0;k<9;k++)place(d,s*(13.8+1.56*k),10.99-.14*k,.07,.09,12.2,0x757a82)
 for(let k=0;k<3;k++)place(d,s*15.35,2.2+.25*k,.05,.04,12.06,steel)
 facade(d,s*15.15,1.61,11.75,1.04,strip,s)
 facade(d,s*15.38,.58,12,1.04,grandstand,s)
 }
 for(let d=-125;d<175;d+=42){
  place(d,s*14,7,.12,14,.12,0x383e49)
  place(d,s*14,14,.23,1.45,4.51,0x344054)
  for(let a=-2;a<2.2;a+=.56)for(let h of [13.52,14,14.48])place(d+a,s*13.85,h,.125,.32,.43,0xfffcee)
 }
 // Leave track access gaps and stagger the undergrowth and canopy.
 for(let d=192;d<L-158;d+=3+rand()*4.9){
  const thick=Math.sin(d*.028+s)>-.55
  const size=8+rand()*9
  const x=s*(21+rand()*13)
  if(thick||rand()<.38)plant(pos(d,x),size,Math.floor(rand()*4))
  if(thick)plant(pos(d+4,s*(16+rand()*5)),2.6+rand()*4.2,Math.floor(rand()*4))
  if(rand()<.73)plant(pos(d-3,x+s*6),size*1.36,4+Math.floor(rand()*3))
 }
}
for(const [mat,parts] of facades)add(mergeGeometries(parts),mat)
facades.clear()
for(let j=0;j<650;j++){
 const phi=j*.061,rx=338+rand()*60
 plant(V(216+Math.sin(phi)*rx,0,Math.cos(phi)*(rx+63)),13+rand()*15,Math.floor(rand()*7))
}
growForest()
for(let j=0;j<10;j++){
 let d=8-j*10,x=j%2?2.65:-2.65
 for(let s of [-1,1])place(d,x+s*1.5,.012,.13,.01,2,0xf1f2ef)
 place(d+1,x,.012,3,.01,.14,0xf2f3ef)
}
for(let j=0;j<32;j++)place(26+j%2*.5,-7.75+j*.5,.012,.5,.01,.5,0xffffff)
// Seat the trusses under the bridge. Neither face shares any depth with a post.
const bridgeBase=5.2
for(let x of [-11,11])place(26,x,bridgeBase/2,.48,bridgeBase,.44,0x222834)
signBox(26,0,bridgeBase+1.3,23,2.6,.76,sign('W E D U L A B   /   R A C I N G','#c21127','white'))
for(let [bend,side] of [[213,-1],[560,1],[910,-1],[1210,-1],[1580,1]]){
 for(let meters of [150,100,50]){
  let d=bend-meters,x=side*10.98
  let board=texture(256,128,c=>{
   c.fillStyle='#f5f5ea';c.fillRect(0,0,256,128);c.font='bold 109px Arial';c.textAlign='center';c.fillStyle='#12141a';c.fillText(meters,128,104)
  })
  const face=basic(0xffffff,board);face.side=T.FrontSide
  board.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy())
  signBox(d,x,.86,1.88,.94,.064,face,signEdge)
  for(let u of [-.7,.7])place(d+.02,x+u,.25,.072,.52,.088,steel)
 }
}
// Numbered sectors and track flags
const flagGeo=[],flagMat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.71})
for(let [index,d] of [326,885,1430].entries()){
 let board=sign('E I R A V O N     /     S E C T O R     0'+(index+1),'#15222f','#eeeef5')
 for(let s of [-1,1]){
  place(d,s*11.46,3.1,.215,6.2,.232,steel)
  place(d+.91,s*11.46,3.1,.215,6.2,.232,steel)
  for(let y=0;y<6;y++)span(pos(d,11.46*s,y),pos(d+.91,s*11.46,y+1),.07,steel)
 }
 signBox(d+.48,0,6.38,23.38,1.67,1.05,board)
 for(let j=0;j<10;j++){
  let z=d+j*6.8-29,s=index===1?1:-1,base=pos(z,s*14.2,5.4)
  place(z,s*14.2,3.31,.058,6.62,.058,steel)
  let g=new T.PlaneGeometry(2.6,1.55,24,4),a=g.attributes.position,colors=[]
  for(let i=0;i<a.count;i++){
   let u=(a.getX(i)+1.3)/2.6
   a.setXYZ(i,2.6*u,a.getY(i)+.44-.36*u*u,.27*Math.sin(u*7+j)*u)
   colors.push(...new T.Color(j%3===1?0xb71122:[0x00804b,0xfaf7e9,0xd41c22][Math.min(2,Math.floor(u*3))]).toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.rotateY(at(z).yaw+1.21);g.translate(...base.toArray());g.computeVertexNormals()
  flagGeo.push(g)
 }
}
add(mergeGeometries(flagGeo),flagMat)

// Sparse debris near the outside line; no continuous black bands.
let pieces=[]
for(let i=0;i<2900;i++){
 let d=rand()*L,x=(rand()<.5?1:-1)*(5.7+rand()*2.25)
 let v=pos(d,x,.005+rand()*.003)
 pieces.push(v.x,v.y,v.z)
}
let flecks=new T.BufferGeometry();flecks.setAttribute('position',new T.Float32BufferAttribute(pieces,3))
scene.add(new T.Points(flecks,new T.PointsMaterial({color:0x252329,size:.024,transparent:true,opacity:.54,depthWrite:false})))
// Keep the track and cars in the browser's composited WebGL frame during
// staging. Only the ten projected lights and the HUD change until green.
let gridReady=false,signalPhase=-1
const startLamps=[]
// Lighting bridge and trackside signage
for(let i=-2;i<=2;i++){
 place(26,i*.64,4.73,.61,1.22,.3,0x101117)
 for(let j=0;j<2;j++){
  let lamp=add(new T.SphereGeometry(.196,14,8),basic(0x270403))
  lamp.position.copy(pos(25.817,i*.64,4.47+j*.514));lamp.userData.threshold=(i+2)*.49-3
  const dot=document.createElement('i')
  $('signals').append(dot)
  lamp.userData.dot=dot
  startLamps.push(lamp)
 }
}
for(let x of [-10.84,10.84]){
 for(let z=0;z<5;z++)span(pos(26,x-.38,z),pos(26,x+.38,z+1),.095,steel)
 for(let dx of [-.38,.38])place(26,x+dx,bridgeBase/2,.13,bridgeBase,.56,steel)
}
for(let [color,list] of Object.entries(batches)){let m=new T.InstancedMesh(new T.BoxGeometry(),(+color===0xfffcee?basic(0xfff8de):new T.MeshLambertMaterial({color:+color})),list.length);list.forEach((x,i)=>m.setMatrixAt(i,x));m.castShadow=m.receiveShadow=true;scene.add(m)}
// Photography mode. A depth buffer separates nearby bodywork from distant stands.
const photoTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1)})
const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const lens={
 frame:{value:photoTarget.texture},depth:{value:photoTarget.depthTexture},
 pixel:{value:new T.Vector2()},farFocus:{value:11}
}
add(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:lens,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D frame,depth;uniform vec2 pixel;uniform float farFocus;varying vec2 v;
 float distanceAt(vec2 u){return .05/(1.-.9999642857*texture2D(depth,u).r);}
 void main(){
  float dist=distanceAt(v);
  vec3 col=texture2D(frame,v).rgb;
  float blur=smoothstep(farFocus,farFocus*2.2,dist);
  if(blur>.01){
   float weight=1.;
   for(int i=1;i<=24;i++){
    float ang=float(i)*2.39996;
    vec2 p=v+vec2(cos(ang),sin(ang))*pixel*(blur*sqrt(float(i)));
    float amt=smoothstep(farFocus-.5,farFocus,distanceAt(p));
    col+=min(vec3(5.),texture2D(frame,p).rgb)*amt;weight+=amt;
   }
   col/=weight;
  }
  col*=1.035-.47*dot(v-.5,v-.5);
  gl_FragColor=vec4(max(col,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}),quadScene)
let dirty=true,azimuth=.814,elevation=.18,zoom=1,pivot=V(0,.41,0),distance=8
let photoSpot=0
const stages=[]
function studio(){
 if(!stages[photoSpot]){
  const map=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const capture=new T.CubeCamera(.15,1250,map)
  scene.environment=pano;scene.environmentIntensity=.78;scene.environmentRotation.y=1.5
  capture.position.copy(player.root.position);capture.position.y=.88;player.root.visible=false
  renderer.shadowMap.enabled=false
  capture.update(renderer,scene)
  renderer.shadowMap.enabled=true;player.root.visible=true
  stages[photoSpot]=map.texture
 }
 scene.environment=stages[photoSpot];scene.environmentRotation.y=0;scene.environmentIntensity=.972
}
// Use the playback target's alpha for coverage. Only the visible car
// fragments are stationary, including the mirrors and dashboard. Road,
// shadows and tyre marks stay in the same motion field under the car.
const vehicleAlpha={value:1}
function tagBodywork(root){
 const marked=new Set()
 root.traverse(mesh=>{
  if(!mesh.isMesh||mesh.material.transparent||marked.has(mesh.material))return
  const mat=mesh.material
  marked.add(mat)
  const prepare=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-playbackMask'
  mat.onBeforeCompile=(shader,renderer)=>{
   prepare.call(mat,shader,renderer)
   shader.uniforms.vehicleAlpha=vehicleAlpha
   shader.fragmentShader='uniform float vehicleAlpha;\n'+shader.fragmentShader.replace(/}\s*$/,'gl_FragColor.a=vehicleAlpha;\n}')
  }
 })
}
const movingTarget=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2,depthTexture:new T.DepthTexture(1,1)})
const filmScene=new T.Scene()
const film={
 image:{value:movingTarget.texture},depth:{value:movingTarget.depthTexture},
 toCar:{value:new T.Matrix4()},unproject:{value:new T.Matrix4()},
 resolution:{value:new T.Vector2()},wheelClip:{value:new T.Matrix4()},spin:{value:0},travel:{value:new T.Vector4()},pan:{value:0},focus:{value:0}
}
add(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
 uniforms:film,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 v;
 uniform sampler2D image,depth;
 uniform mat4 toCar,unproject,wheelClip;
 uniform float spin;
 uniform vec4 travel;
 uniform float pan,focus;
 uniform vec2 resolution;
 float distanceAt(vec2 p){return .05/(1.-.9999642857*texture2D(depth,p).r);}
 void main(){
  float d=distanceAt(v);
  vec2 ndc=v*2.-1.;
  vec3 ray=(unproject*vec4(ndc,0.,1.)).xyz;
  vec3 car=(toCar*vec4(ray*d,1.)).xyz;
  vec4 center=texture2D(image,v);
  vec3 col=center.rgb;
  vec2 speed=(travel.xy-travel.w*ndc)*.5/max(.3,mix(d,focus,pan));
  // Limit the sample spacing in pixels to prevent repeated ghost images
  // of the asphalt grains in fast, low tracking shots.
  float pixels=length(speed*resolution);
  vec2 span=speed*min(1.,18./max(.001,pixels));
  // Sample around the axle rather than streaking the wheel with the road.
  vec2 axle=vec2(.36,car.z>0.?1.77:-1.83);
  vec2 radial=car.yz-axle;
  if(center.a<.1 && spin>0. && abs(car.x)>.972 && abs(car.x)<1.024 && length(radial)<.33){
   for(int j=-6;j<=6;j++){
    if(j==0)continue;
    float a=float(j)*spin/12.;
    vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*radial+axle;
    vec4 clip=wheelClip*vec4(car.x,q,1.);
    col+=texture2D(image,clip.xy/clip.w*.5+.5).rgb;
   }
   col/=13.;
  }else if(center.a>.5 && pixels>.6){
   float total=1.;
   for(int i=-8;i<=8;i++){
    if(i==0)continue;
    float u=float(i)/8.;
    vec2 p=v+span*(.5*u);
    vec4 tap=texture2D(image,p);
    // Reject car edges and nearer geometry instead of dragging them
    // across the ground. Renormalise at silhouettes.
    float w=smoothstep(.75,1.,tap.a)*smoothstep(d*.78,d*.98,distanceAt(p))*(1.-.8*u*u);
    col+=tap.rgb*w; total+=w;
   }
   col/=total;
  }
  col*=1.04-.35*dot(v-.5,v-.5);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}),filmScene)
function filmFrame(){
 const w=renderer.domElement.width,h=renderer.domElement.height
 movingTarget.setSize(w,h)
 film.resolution.value.set(w,h)
 renderer.setRenderTarget(movingTarget)
 vehicleAlpha.value=0
 try{renderer.render(scene,camera)}
 finally{vehicleAlpha.value=1;renderer.setRenderTarget(null)}
 film.toCar.value.copy(player.root.matrixWorld).invert().multiply(camera.matrixWorld)
 film.unproject.value.copy(camera.projectionMatrixInverse)
 film.wheelClip.value.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(player.root.matrixWorld)
 film.spin.value=tour.paused?0:player.v/(.36*285)
 const motion=film.travel.value.set(0,0,tour.paused?0:player.v/260,0)
 motion.applyMatrix4(player.root.matrixWorld).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix)
 film.pan.value=+(tour.index===2)
 film.focus.value=camera.position.distanceTo(player.root.position)
 renderer.render(filmScene,quadCam)
}

function display(){
 const still=mode==='home'||mode==='showroom'
 if(still&&!dirty)return
 for(const {chunk,center} of vergeChunks)chunk.visible=camera.position.distanceToSquared(center)<54*54
 const pixels=renderer.domElement.width*renderer.domElement.height
 const floatTarget=renderer.extensions.has('EXT_color_buffer_float')
 const portraitPass=still&&floatTarget&&pixels<4800000
 wetUniforms.hasReflection.value=0
 if(portraitPass)studio()
 reflectRoad(still)
 wetUniforms.hasReflection.value=1
 try{
  if(mode==='playback'&&pixels<3600000&&floatTarget){
   filmFrame()
   return
  }
  if(still)dirty=false
  if(portraitPass){
   let w=renderer.domElement.width,h=renderer.domElement.height
   const blur=mode==='home'?.94:tool==='free'?0:activeDetail===0?.23:.89
   lens.pixel.value.set(blur/900*h/w,blur/900)
   lens.farFocus.value=tool==='free'&&mode==='showroom'?1500:mode==='home'?camera.position.distanceTo(player.root.position)+2.6:camera.position.distanceTo(player.root.position.clone().add(pivot.clone().applyQuaternion(player.root.quaternion)))+1.3
   photoTarget.setSize(w,h)
   renderer.setRenderTarget(photoTarget);renderer.render(scene,camera);renderer.setRenderTarget(null)
   renderer.render(quadScene,quadCam);return
  }
  renderer.render(scene,camera)
 }finally{wetUniforms.hasReflection.value=0}
}
const angles=[
 [0,.575,0,.79,.044,8.17],
 [.18,.22,2.28,.51,.354,3.04],
 [.02,.515,.09,-.92,.92,1.99],
 [.57,.35,.035,1.19,.224,3.51],
 [0,.54,-2.25,2.62,.217,3.31],
 [.83,.36,1.77,1.12,.1,1.86],
 [.414,.326,1.73,.935,.305,1.746]
]
function flapAngle(angle){
 player.root.getObjectByName('Flap').rotation.x=-angle*Math.PI/180;dirty=true
}
$('drs').oninput=e=>{const a=+e.target.value;flapAngle(a);drsNote(a)}
function examine(i){
 if(!player)return
 resetExhaust(player)
 activeDetail=i;tool='orbit';setTool('orbit')
 player.wheels[1].visible=i!==6;$('drsbar').hidden=i!==4;$('drs').value=0;flapAngle(0);mode='showroom';$('home').hidden=true;$('detail').hidden=false
 let [x,y,z,a,e,d]=angles[i]
 pivot.set(x,y,z);azimuth=a;elevation=e;distance=d;zoom=1;dirty=true
 document.querySelectorAll('[data-angle]').forEach((b,j)=>b.classList.toggle('chosen',i===j))
}
$('inspect').onclick=()=>{uiNote('click');examine(0)}
$('close').onclick=()=>{uiNote('click');home()}
document.querySelectorAll('[data-angle]').forEach((b,j)=>b.onclick=()=>{uiNote('click');examine(j)})
const canvas=$('view'),touches=new Map(),freeAngles=new T.Euler(0,0,0,'YXZ')
let tool='orbit',activeDetail=0
$('switchSpot').onclick=()=>{
 uiNote('click')
 photoSpot=1-photoSpot
 player.d=photoSpot?615:0
 locate(player,0)
 player.root.rotation.y=photoSpot?at(player.d).yaw-.665:-.665
 $('switchSpot').textContent=photoSpot?tr('维修直道','Pit straight'):tr('林间弯道','Woodland')
 examine(activeDetail)
}
function setTool(next){
 if(next==='free'&&tool!=='free'){
  cameraUpdate(0)
  freeAngles.setFromQuaternion(camera.quaternion,'YXZ')
  freeAngles.z=0
 }else if(tool==='free'&&next!=='free'){
  // Preserve the viewing direction and eye point on leaving free look.
  const t=camera.getWorldDirection(V())
  const radius=clamp(camera.position.distanceTo(player.root.position),1,10)
  pivot.copy(camera.position).addScaledVector(t,radius).sub(player.root.position).applyQuaternion(player.root.quaternion.clone().invert())
  elevation=-Math.asin(clamp(t.y,-1,1));azimuth=Math.atan2(-t.x,-t.z)-player.root.rotation.y
  distance=radius/Math.max(1,1.49/camera.aspect);zoom=1
 }
 tool=next
 for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',b.dataset.tool===tool)
 $('cameraHint').textContent=tool==='free'?tr('拖动环视 · 滚轮前后 · WASD 移动 · Q / E 升降','Drag to look · Scroll to dolly · WASD to move · Q / E for height'):tool==='pan'?tr('拖动画面平移 · 滚轮或双指缩放','Drag to pan · Scroll or pinch to zoom'):tr('左键旋转 · 右键平移 · 滚轮缩放','Drag to orbit · Right-drag to pan · Scroll to zoom')
 canvas.style.cursor=tool==='pan'?'move':'grab';dirty=true
}
function resetDetail(){
 if(mode!=='showroom')return
 touches.clear()
 if($('workshop').hidden)examine(activeDetail)
 else{examine(0);$('detail').hidden=true;azimuth=1.04;elevation=.238}
}
for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>setTool(b.dataset.tool)
$('resetView').onclick=resetDetail
canvas.ondblclick=resetDetail
canvas.oncontextmenu=e=>{if(mode==='showroom')e.preventDefault()}
function moveView(shift){
 if(tool==='free'){
  camera.position.add(shift)
  camera.position.y=clamp(camera.position.y,.09,36)
  const delta=camera.position.clone().sub(player.root.position).clampLength(0,240)
  camera.position.copy(player.root.position).add(delta)
 }else{
  pivot.add(shift.applyQuaternion(player.root.quaternion.clone().invert()))
  pivot.y=clamp(pivot.y,0,24)
 }
 dirty=true
}
function panView(dx,dy){
 const range=clamp(camera.position.distanceTo(player.root.position),1.5,48)
 const scale=2*(tool==='free'?Math.tan(camera.fov*Math.PI/360)*range:Math.tan(31*Math.PI/360)*distance*zoom*Math.max(1,1.49/camera.aspect))/innerHeight
 moveView(V(-dx,dy,0).multiplyScalar(scale).applyQuaternion(camera.quaternion))
}
function dolly(amount){
 if(tool==='free')moveView(camera.getWorldDirection(V()).multiplyScalar(-amount*clamp(camera.position.distanceTo(player.root.position),1.7,20)))
 else zoom=clamp(zoom*Math.exp(amount),.3/distance,26/distance)
 dirty=true
}
canvas.onpointerdown=e=>{
 if(mode!=='showroom')return
 canvas.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,{x:e.clientX,y:e.clientY,pan:e.button!==0||e.shiftKey})
 canvas.style.cursor='grabbing'
}
canvas.onpointermove=e=>{
 const a=touches.get(e.pointerId)
 if(!a||mode!=='showroom')return
 const x=e.clientX,y=e.clientY,dx=x-a.x,dy=y-a.y
 if(touches.size===2){
  const b=[...touches.values()].find(pt=>pt!==a)
  const old=Math.hypot(a.x-b.x,a.y-b.y),dist=Math.hypot(x-b.x,y-b.y)
  if(Math.min(old,dist)>8)dolly(Math.log(old/dist))
  panView(dx*.5,dy*.5)
 }else if(touches.size===1){
  if(a.pan||e.shiftKey||tool==='pan')panView(dx,dy)
  else if(tool==='free'){
   freeAngles.y-=dx*.004;freeAngles.x=clamp(freeAngles.x-dy*.004,-1.55,1.55)
  }else{
   azimuth-=dx*.007
   const r=distance*zoom*Math.max(1,1.49/camera.aspect)
   const minElevation=Math.asin(clamp((.09-pivot.y)/r,-.999,.999))
   elevation=clamp(elevation+dy*.006,minElevation,1.566)
  }
 }
 a.x=x;a.y=y;dirty=true
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
 touches.delete(e.pointerId)
 if(!touches.size)canvas.style.cursor=mode==='showroom'?(tool==='pan'?'move':'grab'):''
}
canvas.onwheel=e=>{
 if(mode!=='showroom')return
 e.preventDefault()
 dolly(clamp(e.deltaY*(e.deltaMode===1?.04:e.ctrlKey?.012:.0013),-.65,.65))
}
function fly(dt){
 camera.fov=57;camera.rotation.copy(freeAngles)
 const speed=dt*(keys.ShiftLeft?18:5)
 const direction=V(Number(!!keys.KeyD)-Number(!!keys.KeyA),0,Number(!!keys.KeyS)-Number(!!keys.KeyW)).applyQuaternion(camera.quaternion)
 direction.y+=Number(!!keys.KeyE)-Number(!!keys.KeyQ)
 if(direction.lengthSq())moveView(direction.normalize().multiplyScalar(speed))
}

const keys={},cars=[],clamp=T.MathUtils.clamp
let mode='home',player,elapsed=0,clock=0,last=0,lapTimes=[],view=0,sound=true,musicOn=true,ctx,osc,gain,camPos=V(),resetCam=true
const shadow=texture(128,128,c=>{let g=c.createRadialGradient(64,64,14,64,64,64);g.addColorStop(0,'#000f');g.addColorStop(.68,'#000b');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128)})
// Two mirrors share a wide rear-facing capture.
const mirrorTarget=new T.WebGLRenderTarget(640,100)
const rearCamera=new T.PerspectiveCamera(24,6.4,.15,360)
const instruments=texture(384,208,()=>{})
let reflected=-100,lastSpeed=-1,handwheel
function installCockpit(){
 handwheel=player.root.getObjectByName('Handwheel')
 const screen=add(new T.PlaneGeometry(.129,.075),basic(0xffffff,instruments),handwheel)
 screen.rotation.y=Math.PI;screen.position.set(0,.009,-.036)
 for(let i of [-1,1]){
  let g=new T.PlaneGeometry(.157,.039)
  let uv=g.getAttribute('uv')
  for(let j=0;j<uv.count;j++)uv.setX(j,(1-uv.getX(j))*.5+(i>0?.5:0))
  let panel=add(g,new T.ShaderMaterial({uniforms:{rear:{value:mirrorTarget.texture}},side:T.DoubleSide,
   vertexShader:'varying vec2 coords;void main(){coords=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 coords;uniform sampler2D rear;void main(){gl_FragColor=vec4(pow(texture2D(rear,coords).rgb,vec3(.5)),1.);}'}),player.root)
  panel.rotation.y=Math.PI;panel.position.set(i*.531,.648,.46);panel.name='Glass'
 }
}
function cockpit(now){
 const drive=mode!=='home'&&mode!=='showroom',inside=drive&&view
 handwheel.rotation.z=drive?-player.steer*.98:0
 player.root.getObjectByName('Driver').visible=drive&&!inside
 for(let c of player.root.children)if(c.name==='Glass')c.visible=!!inside
 let km=drive?Math.round(3.6*player.v):0
 if(km!==lastSpeed){
  let c=instruments.image.getContext('2d')
  c.fillStyle='#050914';c.fillRect(0,0,384,208)
  c.textAlign='center';c.fillStyle='#fff';c.font='bold 131px Arial';c.fillText(km?gearAt(player.v):'N',190,159)
  c.font='bold 49px Arial';c.fillStyle='#6cffbe';c.fillText(km,70,109)
  c.fillStyle='#fff';c.font='bold 24px Arial';c.fillText('KM/H',70,150);c.fillText('VQ-07',309,144)
  c.fillStyle='#f33';c.font='italic bold 48px Arial';c.fillText('07',309,102)
  for(let i=0;i<19;i++){c.fillStyle=km&&i<player.v%11*1.72?i>12?'#ff3028':'#72f878':'#243442';c.fillRect(4+i*20,7,16,16)}
  instruments.needsUpdate=true;lastSpeed=km
 }
 if(inside&&now-reflected>=42){
  rearCamera.position.copy(player.root.position).add(V(0,1,-2.92).applyQuaternion(player.root.quaternion))
  rearCamera.quaternion.copy(player.root.quaternion);rearCamera.rotateX(-.049)
  player.root.visible=false
  renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(mirrorTarget)
  renderer.render(scene,rearCamera);renderer.setRenderTarget(null)
  renderer.shadowMap.autoUpdate=true;player.root.visible=true;reflected=now
 }
}

const lacquer=photo('DATA_paint_4k',false),twill=photo('DATA_twill_2k',false),rubberMap=photo('DATA_rubber_2k',false),alloy=photo('DATA_brush_2k',false)
// Preserve the original texel density of the shorter seamless repeats.
lacquer.repeat.set(4,4);twill.repeat.set(4,4);rubberMap.repeat.set(2,2)
function setupSurface(mat,geo){
 const tire=['Slick','Sidewall'].includes(mat.name),carbon=['Carbon','Satin'].includes(mat.name),paint=['Rosso','Corsa'].includes(mat.name)
 const metal=['Titanium','Machined aluminium','Exhaust titanium','Heat • straw','Heat • indigo'].includes(mat.name)
 if(!tire&&!carbon&&!paint&&!metal)return
 const tex=tire?rubberMap:paint?lacquer:carbon?twill:alloy,scale=tire?1.58:paint?1.22:carbon?3.79:4
 const p=geo.attributes.position,n=geo.attributes.normal,uv=new Float32Array(2*p.count)
 for(let j=0;j<p.count;j+=3){
  let x=Math.abs(n.getX(j)),y=Math.abs(n.getY(j)),z=Math.abs(n.getZ(j))
  for(let k=j;k<j+3;k++){
   uv[k*2]=(x>y&&x>z?p.getZ(k):p.getX(k))*scale
   uv[k*2+1]=(y>x&&y>z?p.getZ(k):p.getY(k))*scale
  }
 }
 geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 mat.roughness=1;mat.bumpMap=mat.roughnessMap=tex
 mat.bumpScale=tire?.00037:paint?.000024:.00008
 if(carbon){mat.envMapIntensity=.31;mat.color.setRGB(.021,.023,.027)}
 if(tire)mat.color.setRGB(.018,.018,.021)
 if(paint&&mat.name==='Rosso')mat.color.setHex(0xe2070b)
 mat.customProgramCacheKey=()=>tire?'loadedSlick':'microstructure'
 mat.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   diffuseColor.rgb*=texture2D(roughnessMap,vRoughnessMapUv).b;`)
  if(tire)shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 up=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y);
   float altitude=dot(up,transformed)+modelMatrix[3].y;
   transformed.x*=1.+.019*(1.-smoothstep(.0,.094,altitude));
   transformed+=max(.0015-altitude,0.)*up;`)
 }
}


// Shared object-space paint coordinates keep stripes aligned across panels.
const liveries=[
 {name:tr('经典红','Crimson'),base:'#f01934',trim:'#171a29',pattern:2},
 {name:tr('曜黑金','Black gold'),base:'#141829',trim:'#ffc04d',pattern:1},
 {name:tr('冰川白','Glacier'),base:'#eef4fc',trim:'#1365d9',pattern:2},
 {name:tr('极光蓝','Aurora'),base:'#1136ad',trim:'#16ffe1',pattern:3},
 {name:tr('耀阳黄','Solar'),base:'#ffbf00',trim:'#171926',pattern:2},
 {name:tr('星云紫','Nebula'),base:'#5821c4',trim:'#ff4287',pattern:1}
]
const paintKey='wedulab.vq07.livery.v1'
const finishPaint={base:{value:new T.Color()},trim:{value:new T.Color()},pattern:{value:0}}
function readPaint(){
 try{
  const data=JSON.parse(localStorage.getItem(paintKey))
  const valid=c=>typeof c==='string'&&/^#[\da-f]{6}$/i.test(c)
  if(data&&valid(data.base)&&valid(data.trim)&&Number.isInteger(data.pattern)&&data.pattern>=0&&data.pattern<=3)
   return {base:data.base,trim:data.trim,pattern:data.pattern}
 }catch{}
 return {...liveries[0]}
}
let savedPaint=readPaint(),draft
function presetNumber(p){
 return liveries.findIndex(l=>l.base===p.base&&l.trim===p.trim&&l.pattern===p.pattern)
}
function coatProgram(mat,ink,flap){
 const prepare=mat.onBeforeCompile,baseKey=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>baseKey+(ink?'-ink':flap?'-flap':'-livery')
 mat.onBeforeCompile=(shader,renderer)=>{
  prepare.call(mat,shader,renderer)
  Object.assign(shader.uniforms,{carBase:finishPaint.base,carTrim:finishPaint.trim,design:finishPaint.pattern})
  shader.vertexShader='varying vec3 panel;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n panel=position'+(flap?'+vec3(0.,.91,-2.746)':'')+';')
  shader.fragmentShader=`
   varying vec3 panel;
   uniform vec3 carBase,carTrim;
   uniform int design;
   float stripe(float d,float r){
    float aa=clamp(fwidth(d)*.55,.0004,.009);
    return 1.-smoothstep(r-aa,r+aa,abs(d));
   }
   vec3 paintAt(vec3 p){
    float x=abs(p.x),h=p.y,z=p.z;
    float t=0.;
    // The mirrors and the endplates pick up the secondary colour.
    bool trim=(x>.42&&z>.41&&z<.64&&h>.55)||(x>.89&&z>2.)||z< -2.19;
    if(design==1){
     float track=x-(.092+.115*(1.-smoothstep(.55,2.56,z)));
     float ribbon=h-(.254+.094*z+.145*pow(max(0.,-z),1.75));
     float belt=x>.33 ? ribbon : track;
     t=max(stripe(belt,.026),stripe(belt-.045,.005));
     if(z<-.32&&x<.32)t=max(t,stripe(h-.966-.125*z,.024));
    }else if(design==2){
     float sweep=z+1.12*h-.43*x;
     float side=max(stripe(sweep-.79,.168),stripe(sweep-.535,.04));
     float slash=max(stripe(sweep+.62,.23),stripe(sweep+.287,.043));
     float tip=z-.95*x;
     t=max(max(side,slash),max(smoothstep(2.24,2.25,tip),stripe(tip-2.16,.018)));
     // Break the diagonal stripes above and below the driver's signature.
     if(x>.72&&z>.15&&z<.52)t*=smoothstep(.063,.065,abs(h-.458));
    }else if(design==3){
     float f=.47-.28*z-.34*h+.26*x;
     t=smoothstep(.16,1.03,f);
     t=max(t,stripe(f-.32,.013));
    }
    return mix(carBase,carTrim,trim?1.:t);
   }
  `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 surfacePaint=paintAt(panel);
    ${ink?'if(dot(surfacePaint,vec3(.2126,.7152,.0722))>.40)diffuseColor.rgb=vec3(.006,.009,.018);':'diffuseColor.rgb=surfacePaint;'}`)
 }
}
function paintCar(p){
 finishPaint.base.value.set(p.base)
 finishPaint.trim.value.set(p.trim)
 finishPaint.pattern.value=p.pattern
 dirty=true
}
function previewPaint(p){
 draft={...p}
 paintCar(p)
 const index=presetNumber(p)
 $('basePaint').value=p.base;$('trimPaint').value=p.trim
 $('designName').textContent=liveries[index]?.name||tr('自定义','Custom')
 for(const [i,button] of Array.from($('swatches').children).entries())button.setAttribute('aria-pressed',i===index)
 for(const [i,button] of Array.from($('patterns').children).entries())button.setAttribute('aria-pressed',i===p.pattern)
}
function paintChip(button,p){
 button.style.setProperty('--body',p.base)
 button.style.setProperty('--trim',p.trim)
}
for(const p of liveries){
 const b=document.createElement('button')
 b.type='button';paintChip(b,p)
 b.innerHTML='<i></i>'+p.name
 b.onclick=()=>previewPaint(p)
 $('swatches').append(b)
}
$('basePaint').oninput=e=>previewPaint({...draft,base:e.target.value})
$('trimPaint').oninput=e=>previewPaint({...draft,trim:e.target.value})
$('swap').onclick=()=>previewPaint({...draft,base:draft.trim,trim:draft.base})
Array.from($('patterns').children).forEach((button,i)=>button.onclick=()=>{
 const trim=i&&draft.trim===draft.base?(draft.base==='#ffffff'?'#171926':'#ffffff'):draft.trim
 previewPaint({...draft,trim,pattern:i})
})
$('garage').onclick=()=>{
 if(!player)return
 uiNote('click')
 examine(0)
 $('detail').hidden=true;$('workshop').hidden=false
 azimuth=1.04;elevation=.238
 previewPaint(savedPaint)
}
$('discard').onclick=()=>{uiNote('click');home()}
$('applyPaint').onclick=()=>{
 savedPaint={base:draft.base,trim:draft.trim,pattern:draft.pattern}
 try{localStorage.setItem(paintKey,JSON.stringify(savedPaint));$('storageNote').hidden=true}
 catch{$('storageNote').hidden=false}
 uiNote('confirm')
 home()
}

function makeCar(source,color,rival=false,wingSource=source){
 if(color){
  let root=source.clone()
  root.traverse(o=>{
   if(o.isMesh&&o.material.name==='Rosso'){
    o.material=o.material.clone();o.material.bumpMap=null;o.material.roughnessMap=null;o.material.roughness=.31
   }
  })
  root.traverse(o=>{
   if(o.isMesh&&o.material.name==='Rosso'){
    o.material.color.set(color)
   }
  })
  root.traverse(o=>{
   if(o.isMesh)o.castShadow=true
   
  })
  scene.add(root);return {root,wheels:root.children.slice(1,5)}
 }
 let root=new T.Group(),wheels=[]
 for(let group of ['Body','FrontL','FrontR','RearL','RearR','Driver','Handwheel','Flap']){
 let pivot=source.getObjectByName(group),node=new T.Group(),bags={}
 root.add(node);node.name=group
 if(group==='Flap')node.position.set(0,.91,-2.746)
 if(group==='Handwheel')node.position.set(0,.551,.29)
 if(pivot){node.position.copy(pivot.position);wheels.push(node)}
 // Keep the rear lettering and its curved support at matching resolution.
 const parts=group==='Flap'?wingSource:source
 parts.traverse(o=>{
 if(!o.isMesh||(pivot?o.parent!==pivot:o.parent!==parts))return
 const hinge=/^DRS_(script|rear|flap|tip|lip)(\.\d+)?$/.test(o.userData.name||o.name)
 if(hinge!==(group==='Flap'))return
 if(o.name.startsWith('Helmet')!==(group==='Driver'))return
 let m=o.material,g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 for(let attr in g.attributes)if(!['position','normal'].includes(attr))g.deleteAttribute(attr)
 if(!g.attributes.normal)g.computeVertexNormals()
 if(group!=='Flap')g.applyMatrix4(o.matrix)
 g.computeBoundingBox()


 if(group==='Body'||group==='Handwheel'){
  const {min,max}=g.boundingBox
  const grip=min.x>-.16&&max.x<.16&&min.y>.449&&max.y<.65&&min.z>.232&&max.z<.327
  if(grip!==(group==='Handwheel'))return
  if(grip)g.translate(0,-.551,-.29)
 }
 // Keep labels on painted panels separate from white marks on carbon or the steering wheel.
 const label=(o.userData.name||o.name).split('.')[0]
 // Earlier GLBs put the endplate paint exactly on the black badge.
 if(group==='Body'&&label==='Livery'&&m.name==='Rosso'){
  const {min,max}=g.boundingBox
  if(min.z>2 && max.z<2.6 && Math.abs(Math.abs(min.x)-.990)<.00005 && max.x-min.x<.00005)
   g.translate(-Math.sign(min.x)*.001,0,0)
 }
 const paintedLabel=['07','WY','ZYNTIQ','D Y N A M I C S','KELVIXA','WEDULAB'].includes(label)
 const onNose=g.boundingBox.min.x>-.2&&g.boundingBox.max.x<.2
 const ink=!rival&&group==='Body'&&m.name==='Ivory'&&(paintedLabel||
   (label==='ORKYNE'&&(onNose||g.boundingBox.min.y>.4))||(label==='NEVYQ'&&(onNose||g.boundingBox.max.z< -2.19)))
 ;(bags[ink?'BodyInk':m.name]??={m,ink,gs:[]}).gs.push(g)
 })
 for(let {m,ink,gs} of Object.values(bags)){
 m=m.clone()
 if(m.name==='Intake')m.roughness=1
 if(m.name==='Shadow carbon'){m.envMapIntensity=.235;m.roughness=.56}
 if(group==='Flap'&&m.name==='Rosso')m.envMapIntensity=1.25
 if(group==='Flap'&&m.name==='Ivory')m.emissive.setRGB(.24,.23,.22)
 if(m.name==='Wing ivory'){m.emissive.setRGB(.36,.35,.348);m.emissiveIntensity=1;m.envMapIntensity=.42}
 const combined=mergeGeometries(gs)
 if(!rival)setupSurface(m,combined)
 if(!rival&&(ink||m.name==='Rosso'))coatProgram(m,ink,group==='Flap')
 if(m.name==='Tail_LED'||m.name==='Tail LED')m.emissive.setHex(0xf20a00)
 let mesh=add(combined,m,node);mesh.castShadow=mesh.receiveShadow=true
 if(['Ivory','Yellow','Volt','Corsa','Green','Chrome','Magnesium','Titanium'].includes(m.name))mesh.castShadow=false
 }}
 function shade(x,z,w,l,opacity){let o=add(new T.PlaneGeometry(w,l),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity,depthWrite:false}),root);o.rotation.x=-Math.PI/2;o.position.set(x,.028,z)}
 // Compact contact occlusion under the raised diffuser tunnels.
 shade(0,-2.055,1.64,1.14,.91)
 shade(0,-1.87,1.73,1.27,.87)
 shade(0,2.49,2.08,.74,.55);shade(0,-.16,2.28,4.57,.53);shade(0,.62,1.14,3.2,.47)
 for(let w of wheels){shade(w.position.x,w.position.z,.64,.74,.65);shade(w.position.x,w.position.z,.43,.37,.94)}
 scene.add(root);return {root,wheels}
}
// Faceted lenses over the existing 3×6 and 1×8 diode arrays. As cells
// become sub-pixel, integrate their brightness instead of aliasing the grid.
function diodePanel(columns,rows,braking){
 return new T.ShaderMaterial({
  uniforms:{braking,cells:{value:new T.Vector2(columns,rows)}},
  vertexShader:`varying vec2 st;varying float incidence;
   void main(){
    st=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    incidence=dot(normalize(-p.xyz),normalMatrix*normal);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 st;varying float incidence;uniform vec2 cells;uniform float braking;
   void main(){
    vec2 q=st*cells;
    vec2 cell=fract(q)-.5;
    float dist=length(cell*vec2(cells.x>1.5?1.15:.78,1.));
    float aa=max(fwidth(q.x),fwidth(q.y));
    float rim=smoothstep(.29,.345,dist)*(1.-smoothstep(.372,.42,dist));
    float face=1.-smoothstep(.298,.337,dist);
    float bevel=.5+.5*cos(atan(cell.y,cell.x)*12.);
    float core=exp(-dist*dist*55.);
    float lens=exp(-dist*dist*9.);
    float flare=exp(-dot(cell-vec2(-.105,.15),cell-vec2(-.105,.15))*323.);
    vec3 c=vec3(.048,.003,.004)+rim*vec3(.27,.039,.028);
    c+=face*vec3(1.75,.008,.001)*(.63+.37*bevel);
    c+=vec3(2.3,.024,.006)*lens+vec3(5.,.68,.12)*core+vec3(.84,.45,.24)*flare;
    c=mix(c,vec3(1.6,.038,.01),smoothstep(.2,.85,aa));
    c*=.46+.54*smoothstep(0.,.97,incidence);
    c*=mix(.16,2.9,braking);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
}
function lampBloom(braking){
 return new T.ShaderMaterial({
  uniforms:{braking},
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`varying vec2 v;varying float strength;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    strength=smoothstep(.06,.82,dot(normalize(-p.xyz),normalMatrix*normal));
    v=uv-.5;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec2 v;varying float strength;uniform float braking;
   void main(){
    float d=dot(v,v);
    float glow=(.39*exp(-d*32.)+.078*exp(-d*12.))*(1.-smoothstep(.15,.248,d));
    gl_FragColor=vec4(1.,.013,.002,glow*strength*mix(.19,2.9,braking));
    #include <colorspace_fragment>
   }`
 })
}
const tailSpread=new T.PlaneGeometry(.56,.64),wingSpread=new T.PlaneGeometry(.205,.41)
const tailPlate=new T.PlaneGeometry(.09,.156),wingPlate=new T.PlaneGeometry(.012,.144)
function fitLights(car,main){
 const braking={value:0}
 const bloom=lampBloom(braking),wingCore=diodePanel(1,8,braking)
 car.lights={braking,speed:0}
 function rearMesh(geom,mat,x,y,z){
  const part=add(geom,mat,car.root)
  part.rotation.y=Math.PI;part.position.set(x,y,z)
  return part
 }
 function bank(geo,mat,spread,x,y,z){
  rearMesh(geo,mat,x,y,z)
  const halo=rearMesh(spread,bloom,x,y,z-.009)
  halo.renderOrder=5
 }
 bank(tailPlate,diodePanel(3,6,braking),tailSpread,0,.185,-2.310)
 for(let s of [-1,1])bank(wingPlate,wingCore,wingSpread,s*.61,.703,-2.817)
 if(main){
  const spill=new T.PointLight(0xff1003,.035,.85,2)
  car.lights.spill=spill
  spill.position.set(0,.196,-2.405)
  car.root.add(spill)
 }
}

// Sample final velocity after contact and off-track losses. A zero-time
// placement (grid, recovery, replay seek or garage) resets the history.
function updateLights(car,dt){
 const lights=car.lights
 const decel=dt>0?(lights.speed-car.v)/dt:0
 lights.speed=car.v
 const pedal=mode==='race'&&car===player&&(keys.KeyS||keys.ArrowDown)
 const target=pedal?1:decel>.4?clamp(.35+decel/36,0,1):0
 const power=lights.braking
 power.value=dt?T.MathUtils.damp(power.value,target,target>power.value?42:13,dt):0
 if(lights.spill)lights.spill.intensity=.035+power.value*1.5
}

// The outlet is defined by pipe(2.385, .072) in model.py. Work in
// metres along the bore, so the volume also lines up in wet reflections.
const exhaustVolume=new T.BoxGeometry(.414,.414,.84).translate(0,0,.40)
function fitExhaust(car,main){
 const uniforms={field:wetUniforms.roadField,phase:{value:0},decay:{value:0},reach:{value:0},power:{value:0},seed:{value:0}}
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  // Preserve coverage of the body underneath the luminous gas.
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
  vertexShader:`
   varying vec3 entry,eye;
   void main(){
    entry=position;
    eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 entry,eye;
   uniform sampler2D field;
   uniform float phase,decay,reach,power,seed;
   // Interpolate adjacent slices of the repeatable noise table. Explicit
   // LOD keeps the turbulence independent of screen derivatives.
   vec3 turbulence(vec3 p){
    float k=floor(p.z);
    vec2 shift=vec2(37.,17.);
    vec2 uv=p.xy+shift*k;
    float f=fract(p.z);
    return mix(textureLod(field,uv/256.,0.).rgb,textureLod(field,(uv+shift)/256.,0.).rgb,f*f*(3.-2.*f))-.5;
   }
   void main(){
    vec3 ray=normalize(entry-eye);
    vec3 edge=vec3(.207,.207,.42)*sign(ray)+vec3(0.,0.,.4);
    vec3 exitT=(edge-entry)/(ray+vec3(.000001));
    float end=min(exitT.x,min(exitT.y,exitT.z));
    float nearT=0.;
    if(ray.z<-.0001)nearT=max(0.,(reach-entry.z)/ray.z);
    if(ray.z>.0001)end=min(end,(reach-entry.z)/ray.z);
    if(end<=nearT)discard;
    const int steps=40;
    float ds=(end-nearT)/float(steps);
    vec3 heat=vec3(0.);
    float opacity=0.;
    for(int i=0;i<steps;i++){
     vec3 p=entry+ray*(nearT+ds*(float(i)+.5));
     float t=clamp(p.z/reach,0.,1.);
     float flow=p.z*8.-phase*36.+seed;
     vec3 curl=turbulence(vec3(p.xy*14.,flow));
     vec3 detail=turbulence(vec3(p.xy*47.+curl.xy*2.,flow*2.15));
     vec3 streaks=turbulence(vec3(103.*p.xy+2.4*detail.xy,flow*3.67));
     float mixNoise=.72*curl.z+.86*detail.y+.51*streaks.g;
     vec2 lateral=p.xy+(.004+.077*t)*(curl.xy+.63*detail.xz+.23*streaks.xz);
     lateral.y-=.018*t*t;
     float radius=.052*(1.-.78*t*t)+.003*sin(t*6.2);
     float r=length(lateral)/radius;
     float turbulent=r-(.31+1.44*t)*mixNoise;
     float fade=(1.-smoothstep(.49,1.,t+.52*t*detail.z+.27*t*streaks.r))*smoothstep(-.018,.01,p.z);
     float sheet=1.-smoothstep(.05,.37,abs(turbulent-.74));
     fade*=1.-decay*(1.-smoothstep(.04,.62,t+.24*mixNoise));
     float jet=1.-smoothstep(.6,.96,turbulent);
     float hot=1.-smoothstep(.04,.69,turbulent);
     float veil=exp(-r*r*.43);
     float blue=1.-smoothstep(.06,.36,t+.26*mixNoise);
     vec3 color=mix(vec3(6.,.68,.03),vec3(.055,.52,4.4),blue);
     color=mix(color,vec3(7.,4.2,1.62),hot*(1.-smoothstep(.09,.64,t+detail.r*.28))*(1.-.77*blue));
     color=mix(color,vec3(2.7,.13,.003),smoothstep(.36,.86,t+mixNoise*.56));
     float strands=smoothstep(-.27,.41,mixNoise+streaks.x*.46+.45-.83*t);
     float gas=(jet*.72+sheet*.52)*(.085+1.53*strands)*max(.1,.67+detail.x+.61*streaks.r);
     float stepWeight=ds*fade*power*(1.-opacity);
     heat+=stepWeight*(color*gas*7.8+mix(vec3(.49,.046,.005),vec3(.025,.085,.48),blue)*veil);
     opacity+=stepWeight*gas*7.6;
    }
    if(dot(heat,heat)<.0000006)discard;
    gl_FragColor=vec4(heat,min(1.,opacity));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const jet=add(exhaustVolume,mat,car.root)
 jet.name='Exhaust afterfire'
 jet.position.set(0,.516,-2.385)
 jet.rotation.set(.034,Math.PI,0)
 jet.renderOrder=6
 const light=main?new T.PointLight(0xff7228,0,.52,2):null
 if(light)car.root.add(light)
 car.exhaust={jet,light,uniforms,serial:cars.indexOf(car)*7}
 resetExhaust(car)
}
function resetExhaust(car){
 const fx=car.exhaust
 fx.jet.visible=false
 if(fx.light)fx.light.intensity=0
 Object.assign(fx,{age:0,duration:0,cooldown:0,speed:car.v||0,loaded:false})
}
function ignite(fx,energy){
 const variation=Math.sin(++fx.serial*37.19)
 fx.age=0
 fx.duration=.075+.116*energy+.012*variation
 fx.strength=energy*(.94+.06*variation)
 fx.cooldown=fx.duration+.061
 fx.uniforms.seed.value=fx.serial%97
}
function burn(fx,dt){
 fx.cooldown=Math.max(0,fx.cooldown-dt)
 fx.age+=dt
 const active=fx.age<fx.duration
 fx.jet.visible=active
 if(!active){
  if(fx.light)fx.light.intensity=0
  return
 }
 const u=fx.age/fx.duration
 const noise=.9+.065*Math.sin(119*fx.age)+.035*Math.sin(237*fx.age)
 const pulse=(.34+.66*T.MathUtils.smoothstep(u,0,.19))*(1.-T.MathUtils.smoothstep(u,.31,1))
 const strength=fx.strength*noise*pulse
 fx.uniforms.phase.value=fx.age
 fx.uniforms.decay.value=T.MathUtils.smoothstep(u,.46,.95)
 fx.uniforms.reach.value=.094+.69*fx.strength*noise*(.33+.67*T.MathUtils.smoothstep(u,0,.23))
 fx.uniforms.power.value=strength
 if(fx.light){
  fx.light.position.set(0,.518,-2.45-.15*strength)
  fx.light.intensity=.46*strength
 }
}
function gearAt(v){return Math.min(8,1+Math.floor(v/11))}
function updateExhaust(car,dt,throttle,v=car.v){
 const fx=car.exhaust
 if(!dt){resetExhaust(car);fx.speed=v;return}
 const dv=v-fx.speed
 // AI and playback supply a speed curve instead of pedal input.
 const load=throttle===undefined?dv>=-1.5*dt:throttle
 const shift=gearAt(v)-gearAt(fx.speed)
 if(car===player&&sound&&ctx&&shift!==0&&v>6)shiftNote(shift>0)
 if(v>20&&fx.cooldown<=0&&Math.abs(dv)<=55*dt+.03){
  const loadScale=clamp(v/78,.36,1)
  let energy=0
  if(fx.loaded&&!load)energy=.53+.47*loadScale
  else if(shift<0&&!load)energy=.39+.49*loadScale
  else if(shift>0&&load)energy=.23+.29*loadScale
  if(energy){
   ignite(fx,energy)
   if(car===player&&sound&&ctx)exhaustNote(fx.strength)
  }
 }
 fx.loaded=load;fx.speed=v
 burn(fx,dt)
}
// Slow inspection uses the same burst as driving, with its own time scale.
$('afterfire').onclick=()=>{
 if(mode!=='showroom'||activeDetail!==4)return
 if(sound){engine();exhaustNote(1,true)}
 ignite(player.exhaust,1)
 burn(player.exhaust,0)
 dirty=true
}

function locate(c,dt){
 updateLights(c,dt)
 let a=at(c.d);c.root.position.copy(a.p).addScaledVector(a.n,c.x);c.root.rotation.y=a.yaw+c.heading;c.root.position.y=-.009
 c.wheels.forEach((w,i)=>{w.rotation.order='YXZ';w.rotation.x+=dt*c.v/.36;w.rotation.y=i<2?c.steer*.23:0})
}
// A closed speed profile. Each sample is constrained both by acceleration
// from the previous bend and by braking distance into the next bend.
const samples=Math.ceil(L),spacing=L/samples
const bendAt=d=>at(d-9).n.dot(at(d+9).t)/18
const driveOpponent=createOpponents(L,bendAt)
const speedProfile=Array.from({length:samples},(_,i)=>Math.min(82**2,33/(.00025+Math.abs(bendAt(i*spacing)))))
for(let i=0;i<2*samples;i++){
 const j=i%samples
 speedProfile[j]=Math.min(speedProfile[j],speedProfile[(j+samples-1)%samples]+2*spacing*9)
}
for(let i=2*samples-1;i>=0;i--){
 const j=i%samples
 speedProfile[j]=Math.min(speedProfile[j],speedProfile[(j+1)%samples]+2*spacing*28)
}
function pace(d){
 const u=((d/spacing)%samples+samples)%samples,j=Math.floor(u)
 return Math.sqrt(T.MathUtils.lerp(speedProfile[j],speedProfile[(j+1)%samples],u-j))
}
const shots=[
 [tr('低位领拍','Low lead'),4.1],[tr('尾随追拍','Chase'),3.6],[tr('赛道旁','Trackside'),0],[tr('驾驶舱','Cockpit'),4.2],
 [tr('航拍','Aerial'),4.6],[tr('侧向跟拍','Side'),3.8],[tr('前翼机位','Front wing'),3.1],[tr('后侧跟拍','Rear quarter'),3.6]
]
const tour={index:-1,age:0,time:0,paused:false,side:-1,anchor:0}
function bridgeAhead(d){
 return Math.min(...[26,326,885,1430].map(b=>((b-d+15)%L+L)%L-15))
}
function cut(){
 tour.age=0
 tour.index=(tour.index+1)%shots.length
 // Cut away from high angles before a gantry can pass through the camera.
 if(tour.index===4&&bridgeAhead(player.d)<112)tour.index++
 tour.anchor=player.d+52
 tour.side=at(player.d).n.dot(daylight)>0?1:-1
 if(tour.index===2)tour.side=bendAt(tour.anchor)>0?-1:1
 view=+(tour.index===3)
 $('shotName').textContent=shots[tour.index][0]
}
function playbackStep(dt){
 tour.time+=dt
 const d=player.d+dt*pace(player.d+pace(player.d)*dt*.5)
 // Five cars on staggered lines. Keep the lead and trailing camera paths clear.
 cars.forEach((car,i)=>{
  const offset=[0,21,43,-18,-42][i]+(i?Math.sin(tour.time*.31+i)*5:0)
  const old=car.d
  car.d=d+offset
  car.v=dt?(car.d-old)/dt:pace(car.d)
  const lane=[0,2,-2,-1.8,1.8][i]
  const line=z=>lane+Math.sin((z+27*i)*.012)*.67+1.82*Math.tanh(21*(bendAt(z-11)+bendAt(z)+bendAt(z+11)))
  car.x=line(car.d)
  car.heading=Math.atan((line(car.d+6)-line(car.d-6))/12)
  car.steer=clamp(bendAt(car.d+2)*3.6/.23,-1,1)
  // The group follows one speed profile. Time the secondary exhausts
  // to each car's own track position so they do not fire in unison.
  updateExhaust(car,dt,undefined,i?pace(car.d):car.v)
  locate(car,dt)
 })
 tour.age+=dt
 const due=tour.index===2?d>tour.anchor+29:tour.age>=shots[tour.index][1]
 const waitForClearance=tour.index===3&&bridgeAhead(d)<112
 if((due&&!waitForClearance)||(tour.index===4&&bridgeAhead(d)<12))cut()
 $('liveSpeed').textContent=Math.round(player.v*3.6)
 $('liveLap').textContent=tr('圈数 ','LAP ')+String(1+Math.floor((d-26)/L)).padStart(2,'0')
}
function directorCamera(){
 const p=player.root.position,yaw=player.root.rotation.y
 const t=V(Math.sin(yaw),0,Math.cos(yaw)),n=V(t.z,0,-t.x)
 const u=tour.age/(shots[tour.index][1]||1),s=tour.side
 const target=p.clone(),eye=camera.position
 const rig=(ahead,side,y,focus,height)=>{
  eye.copy(p).addScaledVector(t,ahead).addScaledVector(n,side);eye.y=y
  target.addScaledVector(t,focus);target.y=height
 }
 // Fit horizontal span across phones as well as landscape displays.
 const fit=width=>2*Math.atan(width/(2*Math.min(2,camera.aspect)*eye.distanceTo(target)))*180/Math.PI
 const wide=degrees=>degrees+clamp((1.4-camera.aspect)*24,0,27)
 switch(tour.index){
  case 0:
   rig(7.65-u*3,s*(3.25+3.15*u),1.02+.72*u,.23,.41)
   camera.fov=fit(6.81+.89*u)
   break
  case 1:
   rig(-8.6+2*u,s*(1.5-2.5*u),1.66+u,2.9,.68)
   camera.fov=wide(46+u*7)
   break
  case 2:
   eye.copy(pos(tour.anchor,s*9.65,1.05))
   target.y=.47
   camera.fov=fit(8.85+eye.distanceTo(target)*.24)
   break
  case 3:
   rig(-.153,0,.956,9,-.32)
   camera.fov=wide(82+player.v*.11)
   break
  case 4:
   rig(-10+u*13,5*s,12+5*Math.sin(Math.PI*u),3,.32)
   camera.fov=wide(52)
   break
  case 5:
   rig(3.3-u*6.5,s*7.38,.83+.36*Math.sin(Math.PI*u),0,.45)
   camera.fov=fit(7.76)
   break
  case 6:
   rig(1.18,.289,.59,8,-.47)
   camera.fov=wide(85)
   break
  case 7:
   rig(-5.9-u*1.8,s*(5.4-u*2.3),1.05+u*.55,-.21,.47)
   camera.fov=fit(7.65-u)
   break
 }
 camera.lookAt(target)
 if(view)camera.rotateZ(-player.steer*player.v*.00027)
}
function setPaused(value){
 tour.paused=value
 $('holdText').textContent=value?tr('继续','Resume'):tr('暂停','Pause')
 $('holdIcon').setAttribute('d',value?'M3 1L15 8L3 15Z':'M3 1H7V15H3ZM10 1H14V15H10Z')
}
function togglePlayback(){setPaused(!tour.paused)}
function toggleDisplay(){$('broadcast').classList.toggle('clean')}
$('play').onclick=()=>{
 if(!player)return
 start()
 mode='playback';$('hud').hidden=true;$('broadcast').hidden=false
 $('broadcast').classList.remove('clean')
 for(const lamp of startLamps)lamp.material.color.setHex(0x220405)
 tour.index=-1;tour.time=0;player.d=38
 setPaused(false);cut();playbackStep(0)
}
$('hold').onclick=togglePlayback
$('nextShot').onclick=cut
$('endTour').onclick=home
$('hideFeed').onclick=toggleDisplay
$('view').onclick=()=>{if(mode==='playback')toggleDisplay()}
document.addEventListener('visibilitychange',()=>{
 lastHomeFrame=-Infinity
 if(mode==='playback'&&document.hidden)setPaused(true)
 syncBgmVisibility()
})

// The car stays parked. Move the lens around it, centering its projected
// silhouette in the area left open by the fixed menu.
const orbitDuration=90
let orbitTime=0,orbitHeld=false,lastHomeFrame=-Infinity
function holdOrbit(held){
 orbitHeld=held
 const text=held?tr('继续环绕','Resume orbit'):tr('暂停环绕','Pause orbit')
 $('orbitHold').setAttribute('aria-label',text)
 $('orbitHold').title=text+tr(' (空格)',' (Space)')
 $('orbitIcon').setAttribute('d',held?'M5 2L17 10L5 18Z':'M4 3H8V17H4ZM12 3H16V17H12Z')
 dirty=true
}
$('orbitHold').onclick=()=>holdOrbit(!orbitHeld)
function softMax(a,b,k){
 return Math.max(a,b)+Math.max(0,k-Math.abs(a-b))**2/(4*k)
}
function homeLens(p,portrait){
 const phase=orbitTime*(2*Math.PI/orbitDuration),yaw=.129+phase,rel=yaw-p.root.rotation.y
 const radius=9.46-.83*Math.cos(2*rel)
 const height=1.43+.28*Math.sin(phase*2)
 const focus=p.root.position.clone();focus.y=.48
 camera.position.copy(focus).addScaledVector(V(Math.sin(yaw),0,Math.cos(yaw)),radius)
 camera.position.y=height
 camera.lookAt(focus)
 // Limit the horizontal footprint at every angle, including the wide
 // front wing. Alter focal length, not orbit radius, on narrow displays.
 const pitch=Math.atan2(height-focus.y,radius),dist=Math.hypot(radius,height-focus.y)
 let lo=Infinity,hi=-Infinity
 for(const x of [-1.01,1.01])for(const z of [-2.83,2.82]){
  const right=x*Math.cos(rel)-z*Math.sin(rel)
  const forward=x*Math.sin(rel)+z*Math.cos(rel)
  const projected=right/(dist-forward*Math.cos(pitch)-.55*Math.sin(pitch))
  lo=-softMax(-lo,-projected,.035);hi=softMax(hi,projected,.035)
 }
 const center=portrait?.5:.651
 const width=portrait?.904:.631
 const half=softMax(.186,softMax(.432,hi-lo,.08)/(2*width*camera.aspect),.025)
 const offset=center-.5-(hi+lo)/(4*half*camera.aspect)
 camera.fov=2*Math.atan(half)*180/Math.PI
 camera.setViewOffset(innerWidth,innerHeight,-innerWidth*offset,-innerHeight*(portrait?.113:.042),innerWidth,innerHeight)
}

function home(){
 cars.forEach(resetExhaust)
 orbitTime=0;lastHomeFrame=-Infinity
 touches.clear();canvas.style.cursor='';photoSpot=0;$('switchSpot').textContent=tr('林间弯道','Woodland')
 $('workshop').hidden=true
 paintCar(savedPaint);paintChip($('garage'),savedPaint)
 movingTarget.setSize(1,1);$('broadcast').hidden=true;view=0
 flapAngle(0)
 player.root.getObjectByName('Driver').visible=false;dirty=true;$('detail').hidden=true;mode='home';$('home').hidden=false;$('hud').hidden=$('overlay').hidden=true
 for(let c of cars)c.root.visible=c===player;for(let w of player.wheels){w.visible=true;w.rotation.x=0}
 Object.assign(player,{v:0,x:0,d:0,steer:0,heading:0});locate(player,0);player.root.rotation.y=-.665
}
function cameraUpdate(dt){
 let p=player,portrait=camera.aspect<.85||innerHeight>=innerWidth
 camera.near=(mode==='race'||mode==='pause'||mode==='finish')&&!view ? .65 : .05
 camera.clearViewOffset()
 if(mode==='home'){
 homeLens(p,portrait)
 }else if(mode==='showroom'&&tool==='free'){
 fly(dt)
 }else if(mode==='showroom'){
 let target=p.root.position.clone().add(pivot.clone().applyQuaternion(p.root.quaternion))
 let a=azimuth+p.root.rotation.y,framing=distance*zoom*Math.max(1,1.49/camera.aspect)
 // Keep the initial mobile orbit inside the fences as the aspect ratio changes.
 let r=Math.min(framing,Math.max(11.7,distance*zoom))
 camera.position.copy(target).addScaledVector(V(Math.sin(a)*Math.cos(elevation),Math.sin(elevation),Math.cos(a)*Math.cos(elevation)),r)
 camera.position.y=Math.max(.085,camera.position.y)
 camera.lookAt(target);camera.fov=2*Math.atan(Math.tan(31*Math.PI/360)*framing/r)*180/Math.PI
 if(!$('workshop').hidden){
  const top=$('workshop').querySelector('header').getBoundingClientRect().bottom
  const bottom=$('paintTray').getBoundingClientRect().top
  const offset=(innerHeight-bottom-top)*.5
  camera.setViewOffset(innerWidth,innerHeight,0,offset,innerWidth,innerHeight)
 }
 }else if(mode==='playback'){
  directorCamera()
 }else{
 let a=at(p.d),f=V(Math.sin(a.yaw+p.heading*.52),0,Math.cos(a.yaw+p.heading*.52))
 if(view)f.set(Math.sin(p.root.rotation.y),0,Math.cos(p.root.rotation.y))
 let dest=p.root.position.clone().addScaledVector(f,view?-.153:-6.63);dest.y=view?.956:1.91
 camPos.lerp(dest,resetCam||view?1:1-Math.exp(-dt*15));resetCam=false;camera.position.copy(camPos)
 let target=p.root.position.clone().addScaledVector(f,view?9:5.4);target.y=view?-.32:.63
 camera.lookAt(target);camera.rotateZ(-p.steer*p.v*.00027);camera.fov=(view?82:55)+p.v*.115+(portrait?19:0)
 }
 camera.updateProjectionMatrix();lightCar()
}
function map(id,live){
 let canvas=$(id),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,k=Math.min((w-12)/470,(h-12)/600)
 c.clearRect(0,0,w,h);c.save();c.translate(w/2+220*k,h/2);c.scale(-k,-k);c.beginPath()
 for(let i=0;i<=240;i++){let p=pos(i*L/240);c.lineTo(p.x,p.z)}
 c.strokeStyle='#ffffff';c.lineWidth=(live?3:2)/k;c.stroke()
 for(let car of live?[...cars].reverse():[{d:26}]){let p=pos(car.d);c.beginPath();c.arc(p.x,p.z,(car===player?6:3)/k,0,7);c.fillStyle=live&&car!==player?'#74c9ff':'#d3ff43';c.fill()}
 c.restore()
}
map('route',false)
// Background music tracks + dynamic V6 turbo-hybrid SFX engine.
const bgmData={menu:'DATA_bgm_menu',race:'DATA_bgm_race',finish:'DATA_bgm_finish'}
const bgmTracks={}
let bgmUnlocked=false,activeBgm=null,popBuffer,noiseBuffer,sfxMaster
let oscSub,oscHarm,oscTurbo,engFilter,turboGain,windGain,windFilter,tireGain,tireFilter,gravelGain,gravelFilter
let lastBeep=4,lastShiftTime=-1,lastImpactTime=-1,lastDrsTime=-1,lastDrsAngle=0,gridRev=0,prevCamDist=0
function getBgm(key){
 if(bgmTracks[key])return bgmTracks[key]
 const audio=new Audio(bgmData[key])
 audio.loop=key!=='finish';audio.preload='auto';audio.volume=0
 bgmTracks[key]=audio
 return audio
}
function desiredBgm(){
 if(!musicOn||!bgmUnlocked||document.hidden)return{key:null,vol:0}
 if(mode==='finish')return{key:'finish',vol:.48}
 if(mode==='race')return{key:'race',vol:elapsed<0?.19:.38}
 if(mode==='playback')return{key:'race',vol:tour.paused?.1:.35}
 if(mode==='pause')return{key:'race',vol:.11}
 const duck=mode==='showroom'&&player&&player.exhaust.jet.visible
 return{key:'menu',vol:duck?.16:.34}
}
function syncBgmVisibility(){
 if(document.hidden){
  for(const k in bgmTracks)if(!bgmTracks[k].paused)bgmTracks[k].pause()
  if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{})
 }else{
  if(ctx&&sound)ctx.resume().catch(()=>{})
  updateBgm(.05)
 }
}
function updateBgm(dt){
 const {key,vol}=desiredBgm()
 if(key&&key!==activeBgm){
  const next=getBgm(key)
  if(key==='finish')next.currentTime=0
  activeBgm=key
 }
 const rate=Math.min(1,dt*1.9)
 for(const k of Object.keys(bgmTracks)){
  const a=bgmTracks[k],target=k===key?vol:0
  if(target>0&&a.paused)a.play().catch(()=>{})
  const v=a.volume+(target-a.volume)*rate
  a.volume=clamp(v,0,1)
  if(target===0&&a.volume<.005){a.volume=0;if(!a.paused)a.pause()}
 }
 if(key&&!bgmTracks[key]){
  const a=getBgm(key);a.volume=Math.min(vol,vol*rate);a.play().catch(()=>{})
 }else if(key&&bgmTracks[key].paused&&vol>0){
  bgmTracks[key].play().catch(()=>{})
 }
}
function unlockAudio(){
 bgmUnlocked=true
 if(sound)engine()
 updateBgm(.08)
}
addEventListener('pointerdown',unlockAudio,{once:true,passive:true})
addEventListener('keydown',unlockAudio,{once:true,passive:true})

function makeCurve(amount){
 const n=256,c=new Float32Array(n)
 for(let i=0;i<n;i++){const x=i*2/n-1;c[i]=(1+amount)*x/(1+amount*Math.abs(x))}
 return c
}
function ensureNoise(){
 if(noiseBuffer||!ctx)return noiseBuffer
 noiseBuffer=ctx.createBuffer(1,Math.ceil(2*ctx.sampleRate),ctx.sampleRate)
 const d=noiseBuffer.getChannelData(0)
 let last=0
 for(let i=0;i<d.length;i++){const w=Math.random()*2-1;last=.55*last+.45*w;d[i]=last*1.45}
 return noiseBuffer
}
function exhaustNote(strength,slow=false){
 if(!ctx||!sound)return
 if(!popBuffer){
  popBuffer=ctx.createBuffer(1,Math.ceil(.2*ctx.sampleRate),ctx.sampleRate)
  const data=popBuffer.getChannelData(0)
  let hiss=0
  for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate
   hiss=.58*hiss+.42*(Math.random()*2-1)
   const boom=Math.sin(2*Math.PI*(88*t+2.7*(1-Math.exp(-85*t))))
   const crackle=Math.sin(2*Math.PI*(310*t))*Math.exp(-62*t)
   const tail=t>.035?Math.exp(-28*(t-.035))*.55:0
   data[i]=(hiss*3.3+boom*.85+crackle*.4)*(1-Math.exp(-4200*t))*(Math.exp(-31*t)+tail)
  }
 }
 const t=ctx.currentTime,s=clamp(strength,.2,1.2)
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain()
 source.buffer=popBuffer
 source.playbackRate.value=slow?.36:1.18-.32*s+(Math.random()-.5)*.08
 filter.type='lowpass';filter.frequency.value=slow?980:2900+900*s
 level.gain.value=(slow?.52:.34)*s
 source.connect(filter).connect(level).connect(sfxMaster||gain)
 source.start(t)
 // Secondary crackle echo on stronger lift-off / downshift bursts.
 if(s>.52){
  const echo=ctx.createBufferSource(),ef=ctx.createBiquadFilter(),eg=ctx.createGain()
  echo.buffer=popBuffer;echo.playbackRate.value=slow?.3:1.42-.28*s
  ef.type='lowpass';ef.frequency.value=slow?820:2400
  eg.gain.value=(slow?.28:.15)*s
  echo.connect(ef).connect(eg).connect(sfxMaster||gain)
  echo.start(t+(slow?.19:.045+Math.random()*.025))
 }
}
function shiftNote(up){
 if(!ctx||!sound)return
 const t=ctx.currentTime
 if(t-lastShiftTime<.085)return
 lastShiftTime=t
 if(gain){
  const cur=Math.max(gain.gain.value,.001)
  gain.gain.cancelScheduledValues(t)
  gain.gain.setValueAtTime(cur*(up?.42:.72),t)
  gain.gain.setTargetAtTime(cur,t+.038,.025)
 }
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type=up?'triangle':'sawtooth'
 o.frequency.setValueAtTime(up?165:270,t)
 o.frequency.exponentialRampToValueAtTime(up?68:140,t+(up?.055:.08))
 g.gain.setValueAtTime(up?.11:.075,t)
 g.gain.exponentialRampToValueAtTime(.0008,t+(up?.065:.09))
 o.connect(g).connect(sfxMaster||ctx.destination)
 o.start(t);o.stop(t+.1)
}
function countdownNote(go){
 if(!ctx||!sound)return
 const t=ctx.currentTime
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type='sine'
 o.frequency.setValueAtTime(go?1318.5:659.25,t)
 g.gain.setValueAtTime(.001,t)
 g.gain.linearRampToValueAtTime(go?.17:.13,t+.012)
 g.gain.exponentialRampToValueAtTime(.0008,t+(go?.48:.19))
 o.connect(g).connect(sfxMaster||ctx.destination)
 o.start(t);o.stop(t+(go?.5:.21))
 if(go){
  const o2=ctx.createOscillator(),g2=ctx.createGain()
  o2.type='triangle';o2.frequency.setValueAtTime(1975.5,t)
  g2.gain.setValueAtTime(.001,t);g2.gain.linearRampToValueAtTime(.09,t+.015)
  g2.gain.exponentialRampToValueAtTime(.0008,t+.44)
  o2.connect(g2).connect(sfxMaster||ctx.destination)
  o2.start(t);o2.stop(t+.46)
 }
}
function impactNote(intensity,metallic=false){
 if(!ctx||!sound)return
 const t=ctx.currentTime
 if(t-lastImpactTime<.17)return
 lastImpactTime=t
 const s=clamp(intensity,.2,1)
 const o=ctx.createOscillator(),og=ctx.createGain()
 o.type='triangle'
 o.frequency.setValueAtTime(118+s*45,t)
 o.frequency.exponentialRampToValueAtTime(34,t+.16)
 og.gain.setValueAtTime(.28*s,t)
 og.gain.exponentialRampToValueAtTime(.001,t+.19)
 o.connect(og).connect(sfxMaster||ctx.destination)
 o.start(t);o.stop(t+.21)
 const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),ng=ctx.createGain()
 n.buffer=ensureNoise()
 f.type='bandpass';f.frequency.value=metallic?960:420;f.Q.value=metallic?2.1:1.1
 ng.gain.setValueAtTime(.24*s,t)
 ng.gain.exponentialRampToValueAtTime(.001,t+.16)
 n.connect(f).connect(ng).connect(sfxMaster||ctx.destination)
 n.start(t,Math.random()*.8,.18)
}
function lapNote(finalLap){
 if(!ctx||!sound)return
 const t=ctx.currentTime
 const notes=finalLap?[587.3,784,1174.7]:[659.25,987.77]
 notes.forEach((freq,i)=>{
  const o=ctx.createOscillator(),g=ctx.createGain(),st=t+i*.085
  o.type='triangle';o.frequency.setValueAtTime(freq,st)
  g.gain.setValueAtTime(.001,st);g.gain.linearRampToValueAtTime(.11,st+.012)
  g.gain.exponentialRampToValueAtTime(.0008,st+(finalLap?.38:.24))
  o.connect(g).connect(sfxMaster||ctx.destination)
  o.start(st);o.stop(st+(finalLap?.4:.26))
 })
}
function drsNote(angle){
 if(!sound)return
 if(!ctx)engine()
 const t=ctx.currentTime
 if(t-lastDrsTime<.055||Math.abs(angle-lastDrsAngle)<.5)return
 lastDrsTime=t;lastDrsAngle=angle
 const o=ctx.createOscillator(),g=ctx.createGain()
 o.type='sine'
 o.frequency.setValueAtTime(260+angle*15,t)
 o.frequency.linearRampToValueAtTime(310+angle*16,t+.045)
 g.gain.setValueAtTime(.032,t);g.gain.exponentialRampToValueAtTime(.0008,t+.055)
 o.connect(g).connect(sfxMaster||ctx.destination)
 o.start(t);o.stop(t+.06)
}
function uiNote(kind){
 if(!sound)return
 if(!ctx)engine()
 const t=ctx.currentTime
 if(kind==='confirm'){
  [523.25,783.99].forEach((freq,i)=>{
   const o=ctx.createOscillator(),g=ctx.createGain(),st=t+i*.065
   o.type='sine';o.frequency.setValueAtTime(freq,st)
   g.gain.setValueAtTime(.001,st);g.gain.linearRampToValueAtTime(.085,st+.01)
   g.gain.exponentialRampToValueAtTime(.0008,st+.22)
   o.connect(g).connect(sfxMaster||ctx.destination)
   o.start(st);o.stop(st+.24)
  })
 }else{
  const o=ctx.createOscillator(),g=ctx.createGain()
  o.type='sine';o.frequency.setValueAtTime(780,t)
  o.frequency.exponentialRampToValueAtTime(520,t+.038)
  g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.0008,t+.042)
  o.connect(g).connect(sfxMaster||ctx.destination)
  o.start(t);o.stop(t+.048)
 }
}
function engine(){
 if(ctx){if(ctx.state==='suspended')ctx.resume().catch(()=>{});return}
 ctx=new AudioContext()
 sfxMaster=ctx.createGain();sfxMaster.gain.value=1
 const comp=ctx.createDynamicsCompressor()
 comp.threshold.value=-14;comp.knee.value=18;comp.ratio.value=4;comp.attack.value=.005;comp.release.value=.12
 sfxMaster.connect(comp).connect(ctx.destination)
 ensureNoise()
 // Multi-layer V6 turbo-hybrid engine bus.
 gain=ctx.createGain();gain.gain.value=0
 engFilter=ctx.createBiquadFilter();engFilter.type='lowpass';engFilter.frequency.value=1100;engFilter.Q.value=2.1
 const shaper=ctx.createWaveShaper();shaper.curve=makeCurve(2.2)
 osc=ctx.createOscillator();osc.type='sawtooth';osc.frequency.value=110
 oscSub=ctx.createOscillator();oscSub.type='triangle';oscSub.frequency.value=55
 oscHarm=ctx.createOscillator();oscHarm.type='sawtooth';oscHarm.frequency.value=165
 const subG=ctx.createGain();subG.gain.value=.46
 const harmG=ctx.createGain();harmG.gain.value=.34
 osc.connect(engFilter);oscSub.connect(subG).connect(engFilter);oscHarm.connect(harmG).connect(engFilter)
 engFilter.connect(shaper).connect(gain).connect(sfxMaster)
 oscTurbo=ctx.createOscillator();oscTurbo.type='sine';oscTurbo.frequency.value=2600
 turboGain=ctx.createGain();turboGain.gain.value=0
 oscTurbo.connect(turboGain).connect(gain)
 osc.start();oscSub.start();oscHarm.start();oscTurbo.start()
 // Continuous aero wind, tire scrub, and off-track gravel layers.
 const makeLoop=(type,freq,q)=>{
  const src=ctx.createBufferSource(),flt=ctx.createBiquadFilter(),g=ctx.createGain()
  src.buffer=noiseBuffer;src.loop=true;flt.type=type;flt.frequency.value=freq;flt.Q.value=q;g.gain.value=0
  src.connect(flt).connect(g).connect(sfxMaster);src.start()
  return[flt,g]
 }
 ;[windFilter,windGain]=makeLoop('bandpass',620,.85)
 ;[tireFilter,tireGain]=makeLoop('bandpass',1780,5.2)
 ;[gravelFilter,gravelGain]=makeLoop('bandpass',260,1.35)
}
function updateSfx(dt){
 if(!ctx)return
 const t=ctx.currentTime
 const active=(mode==='race'||(mode==='playback'&&!tour.paused))&&sound&&!document.hidden
 if(!active){
  gain.gain.setTargetAtTime(0,t,.04)
  windGain.gain.setTargetAtTime(0,t,.04)
  tireGain.gain.setTargetAtTime(0,t,.04)
  gravelGain.gain.setTargetAtTime(0,t,.04)
  return
 }
 const v=player.v,gas=!!(keys.KeyW||keys.ArrowUp),brake=!!(keys.KeyS||keys.ArrowDown)
 let rpm,load
 if(mode==='race'&&elapsed<0){
  gridRev+=((gas?1:0)-gridRev)*Math.min(1,dt*6)
  rpm=4200+gridRev*6400+Math.sin(t*36)*90
  load=.28+gridRev*.72
 }else{
  const g=gearAt(v),u=clamp((v-(g-1)*11)/11,0,1.15)
  rpm=g===1?4300+u*8100:7850+u*4750
  load=mode==='race'?(gas?1:brake?.18:.36):(v>24?.82:.48)
 }
 let doppler=1,distGain=1
 if(mode==='playback'&&tour.index===2){
  const dist=camera.position.distanceTo(player.root.position)
  const rel=dt>0?(prevCamDist-dist)/dt:0
  prevCamDist=dist
  doppler=clamp(1+rel*.0019,.84,1.18)
  distGain=clamp(18/(dist+14),.24,1.08)
 }else prevCamDist=camera.position.distanceTo(player.root.position)
 const baseFreq=(rpm/60)*1.52*doppler
 osc.frequency.setTargetAtTime(baseFreq,t,.032)
 oscSub.frequency.setTargetAtTime(baseFreq*.5,t,.032)
 oscHarm.frequency.setTargetAtTime(baseFreq*1.503,t,.032)
 oscTurbo.frequency.setTargetAtTime((2350+rpm*.29)*doppler,t,.05)
 const cutoff=(view?690+rpm*.18+load*620:980+rpm*.26+load*1180)
 engFilter.frequency.setTargetAtTime(cutoff,t,.04)
 turboGain.gain.setTargetAtTime(clamp((rpm-4500)/8500,0,1)*(.045+.09*load)*(view?1.35:1),t,.05)
 const engLevel=(view?.078:.092)*(.66+.34*load)*distGain
 gain.gain.setTargetAtTime(engLevel,t,.035)
 // High-speed wind rush.
 const speedNorm=clamp(v/91,0,1)
 windFilter.frequency.setTargetAtTime(340+speedNorm*980,t,.06)
 windGain.gain.setTargetAtTime(Math.pow(speedNorm,2.1)*(view?.05:.082)*distGain,t,.05)
 // Tire screech on hard braking or high-G cornering, gravel rumble off-track.
 const off=Math.abs(player.x)>8
 const raceLive=mode==='race'&&elapsed>=0
 const brakeSlip=raceLive&&brake&&v>22&&!off?clamp((v-20)/55,0,1):0
 const cornerSlip=raceLive&&!off&&v>34?clamp((Math.abs(player.steer)-.44)*1.9,0,1)*clamp((v-32)/45,0,1):0
 const tireAmt=Math.max(brakeSlip*.85,cornerSlip*.75)
 tireFilter.frequency.setTargetAtTime(1520+speedNorm*580,t,.05)
 tireGain.gain.setTargetAtTime(tireAmt*.062,t,.04)
 gravelFilter.frequency.setTargetAtTime(200+speedNorm*240,t,.05)
 gravelGain.gain.setTargetAtTime(raceLive&&off&&v>3?clamp(v/42,.18,1)*.145:0,t,.04)
}
function start(){
 if(!player)return
 bgmUnlocked=true
 if(sound)engine()
 uiNote('click')
 if(bgmTracks.race)bgmTracks.race.currentTime=0
 lastBeep=4;gridRev=0;gridReady=false;signalPhase=-1
 player.root.getObjectByName("Driver").visible=true;photoTarget.setSize(1,1);scene.environment=pano;scene.environmentRotation.y=1.5;scene.environmentIntensity=.78;mode='race';elapsed=-3;lapTimes=[];last=0;resetCam=true;view=0
 $('home').hidden=$('overlay').hidden=true;$('hud').hidden=false
 cars.forEach((c,i)=>{let j=i?i-1:4;Object.assign(c,{pass:null,grid:6-j*10,d:6-j*10,x:j%2?2.65:-2.65,v:0,heading:0,steer:0,lane:j%2?2.65:-2.65});c.root.visible=true;for(const wheel of c.wheels)wheel.rotation.x=0;resetExhaust(c);locate(c,0)})
}
function rank(){return 1+cars.filter(c=>c.d>player.d).length}
function pause(done=false){
 if(mode==='pause'){mode='race';$('overlay').hidden=true;return}
 if(mode!=='race')return
 if(done){
  mode='finish'
  showResults(tr,{place:rank(),total:elapsed,laps:lapTimes})
  return
 }
 mode='pause'
 $('dialog').classList.remove('results')
 $('report').hidden=true
 $('score').hidden=$('restart').hidden=$('overlay').hidden=false
 $('title').textContent=tr('比赛暂停','Race paused')
 $('score').innerHTML=tr('用时　','Time　')+time(Math.max(elapsed,0))+(lapTimes.length?tr('<br>最快圈　','<br>Best lap　')+time(Math.min(...lapTimes)):'')
 $('resume').hidden=false
}
function recover(){Object.assign(player,{x:0,v:0,heading:0,steer:0});resetExhaust(player);updateLights(player,0);resetCam=true}
function step(dt){
 elapsed+=dt
 const cd=elapsed<0?Math.ceil(-elapsed):0
 if(cd<lastBeep){lastBeep=cd;if(sound&&ctx)countdownNote(cd===0)}
 if(elapsed<0)return
 let p=player,gas=keys.KeyW||keys.ArrowUp,brake=keys.KeyS||keys.ArrowDown
 let turn=+(!!(keys.KeyA||keys.ArrowLeft))-+(!!(keys.KeyD||keys.ArrowRight))
 p.steer+=(turn-p.steer)*(1-Math.exp(-dt*10))
 let off=Math.abs(p.x)>8
 p.v=clamp(p.v+dt*((brake?-36:gas?15:-3)-.00182*p.v*p.v-(off?16:0)),0,91)
 updateExhaust(p,dt,!!gas&&!brake)
 let a=at(p.d),angle=a.yaw+p.heading
 let yawRate=p.steer*Math.min(p.v*.155,1.58,43/(p.v+1))*(off?.73:1)
 // Ease the steering back to the tangent when the driver releases the key.
 let k=at(p.d+1).t.dot(a.n)
 let assist=clamp(1-p.v*p.v*Math.abs(k)/95,.12,.86)
 angle+=(yawRate + assist*p.v*k - (turn?1.45:4.7)*p.heading)*dt
 let delta=p.v*dt*Math.cos(p.heading),curvature=at(p.d+1).t.dot(a.n)
 p.d+=delta/clamp(1-p.x*curvature,.55,1.5)
 p.x+=p.v*dt*Math.sin(p.heading)
 p.heading=clamp(Math.atan2(Math.sin(angle-at(p.d).yaw),Math.cos(angle-at(p.d).yaw)),-1.22,1.22)
 if(Math.abs(p.x)>11.6){if(p.v>10)impactNote(clamp(p.v/62,.25,1),false);p.x=Math.sign(p.x)*11.59;p.heading=-Math.sign(p.x)*.085;p.v*=.64}
 for(let i=1;i<cars.length;i++){
 const c=cars[i]
 driveOpponent(cars,i,dt)
 updateExhaust(c,dt)
 let gap=c.d-p.d;gap-=Math.round(gap/L)*L
 if(Math.abs(gap)<5.3&&Math.abs(c.x-p.x)<1.97){
 impactNote(clamp(Math.abs(p.v-c.v)/30+.3,.3,1),true)
 if(Math.abs(gap)>4.7&&gap>0){p.v=Math.min(p.v,c.v*.91);p.d-=5.3-gap}
 else{p.x=c.x+(p.x>=c.x?2:-2);p.heading*=.55;p.v*=.98}
 }
 }
 p.exhaust.speed=p.v
 for(let c of cars)locate(c,dt)
 if(p.d>=26+(lapTimes.length+1)*L){lapTimes.push(elapsed-last);last=elapsed;const done=lapTimes.length===3;lapNote(done);if(done)pause(true)}
}
function projectSignals(){
 for(const lamp of startLamps){
  const center=lamp.position.clone().project(camera)
  const radius=lamp.position.clone().addScaledVector(V(1,0,0).applyQuaternion(camera.quaternion),.196).project(camera)
  const size=(radius.x-center.x)*innerWidth+'px'
  Object.assign(lamp.userData.dot.style,{left:(1+center.x)*50+'%',top:(1-center.y)*50+'%',width:size,height:size})
 }
}
function hud(){
 let v=player.v
 if(elapsed<0){
  const count=Math.ceil(-elapsed)
  const lit=startLamps.filter(lamp=>elapsed>=lamp.userData.threshold).length
  const phase=count*(startLamps.length+1)+lit
  if(phase===signalPhase)return
  signalPhase=phase
  $('signals').hidden=false
  startLamps.forEach((lamp,i)=>{lamp.userData.dot.hidden=i>=lit})
  $('count').textContent=count
  if(gridReady)return
 }else if(signalPhase!==-1){
  $('signals').hidden=true
  signalPhase=-1
 }
 $('position').textContent=rank()
 $('lap').textContent=Math.min(3,lapTimes.length+1)
 $('timer').textContent=time(Math.max(0,elapsed))
 if(elapsed>=0)$('count').textContent=elapsed<.85?tr('出发！','GO!'):''
 $('velocity').textContent=Math.round(v*3.6)
 $('gear').textContent=gearAt(v)
 $('level').style.transform='scaleX('+v/91+')'
 map('map',true)
}
$('historyBtn').onclick=()=>{
 if(!player)return
 showResults(tr)
}
$('start').onclick=$('restart').onclick=start;$('back').onclick=home;$('pause').onclick=$('resume').onclick=()=>pause()
$('audio').onclick=()=>{sound=!sound;$('audio').setAttribute('aria-pressed',sound);$('sound').textContent=sound?tr('音效开','SFX on'):tr('音效关','SFX off');if(sound){engine();uiNote('click')}}
function toggleMusic(){musicOn=!musicOn;$('musicBtn').setAttribute('aria-pressed',musicOn);$('musicState').textContent=musicOn?tr('音乐开','Music on'):tr('音乐关','Music off');bgmUnlocked=true;uiNote('click');updateBgm(.2)}
$('musicBtn').onclick=toggleMusic
onkeydown=e=>{
 if(mode==='home'&&!$('overlay').hidden){
  if(e.code==='Escape')home()
  return
 }
 keys[e.code]=true;if(e.repeat){if(mode==='playback'&&e.code==='Space')e.preventDefault();return}
 if(e.code==='KeyM'&&e.target.tagName!=='INPUT'){toggleMusic();return}
 if(!$('workshop').hidden&&['ArrowLeft','ArrowRight'].includes(e.code)&&e.target.tagName!=='INPUT'){
  const n=liveries.length,i=presetNumber(draft)
  e.preventDefault()
  previewPaint(liveries[(n+(i<0&&e.code==='ArrowLeft'?0:i)+(e.code==='ArrowLeft'?-1:1))%n])
  return
 }
 if(mode==='playback'){
  if(e.code==='Space'){e.preventDefault();togglePlayback()}
  if(e.code==='KeyC')cut()
  if(e.code==='KeyH')toggleDisplay()
  if(e.code==='Escape')home()
  return
 }
 if(mode==='home'&&e.code==='Space'&&!e.target.closest('button')){
  e.preventDefault();if(!e.repeat)holdOrbit(!orbitHeld)
 }
 if(e.code==='KeyR'&&mode==='showroom')resetDetail()
 if(e.code==='Enter'&&mode==='home'&&(!e.target.closest('button')||e.target.id==='start')){e.preventDefault();start()}
 if(e.code==='Escape')mode==='showroom'?home():pause()
 if(mode==='race'){if(e.code==='KeyC'){view=1-view;resetCam=true}if(e.code==='KeyR')recover()}}
onkeyup=e=>keys[e.code]=false
onblur=()=>{touches.clear();for(let k in keys)keys[k]=false;if(mode==='race')pause()}
document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.key]=true};b.onlostpointercapture=()=>keys[b.dataset.key]=false})
let prev=0
function frame(now){
 let dt=Math.min(.1,(now-prev)/1000);prev=now
 if(mode==='home'){
  if(!orbitHeld&&!document.hidden){
   if(now-lastHomeFrame<32&&!dirty){requestAnimationFrame(frame);return}
   if(Number.isFinite(lastHomeFrame))orbitTime=(orbitTime+(now-lastHomeFrame)/1000)%orbitDuration
   dirty=true
  }
  lastHomeFrame=now
 }
 if(mode==='race'){for(let rem=dt;rem>0&&mode==='race';rem-=1/100)step(Math.min(.01,rem));hud()}
 if(mode==='playback'&&!tour.paused)playbackStep(dt)
 if(mode==='showroom'&&player.exhaust.jet.visible){
  burn(player.exhaust,dt*.15)
  dirty=true
 }
 updateSfx(dt);updateBgm(dt)
 const staging=(mode==='race'||mode==='pause')&&elapsed<0
 if(!staging||!gridReady||resetCam){
  cameraUpdate(dt);cockpit(now);display()
  if(staging)projectSignals()
  gridReady=staging
 }
 requestAnimationFrame(frame)
}
async function loadModel(url,shuffled=false){
 let buffer=await unpack(url)
 if(shuffled){
  const src=new Uint8Array(buffer), glb=new Uint8Array(src.length)
  let j=0
  for(let i=0;i<12;i++)for(let k=i;k<src.length;k+=12)glb[k]=src[j++]
  buffer=glb.buffer
 }
 const {scene}=await new GLTFLoader().parseAsync(buffer,'')
 scene.updateMatrixWorld(true)
 return scene
}
const pendingAssets=[loadModel('DATA_vq07',true),loadModel('DATA_rivals'),loadEnvironment(),...trackTextures]
let readyAssets=0,loadFailed=false
Promise.all(pendingAssets.map(async task=>{
 const asset=await task
 if(loadFailed)return asset
 const percent=Math.floor(++readyAssets/pendingAssets.length*100)
 $('startLabel').textContent=tr('载入 ','Loading ')+percent+'%'
 return asset
})).then(([car,other])=>{
 cars.push(makeCar(car,null))
 let simple=makeCar(other,null,true,car)
 scene.remove(simple.root)
 for(let color of [0x2179ef,0xff8400,0x00b89b,0x833ccf])cars.push(makeCar(simple.root,color))
 player=cars[0];cars.forEach(c=>{fitLights(c,c===player);fitExhaust(c,c===player)});installCockpit();tagBodywork(player.root);home();$('poster')?.remove();$('historyBtn').disabled=false;$('play').disabled=$('garage').disabled=$('inspect').disabled=$('start').disabled=false;$('startLabel').textContent=tr('开始比赛','Start race');requestAnimationFrame(frame)
}).catch(err=>{loadFailed=true;console.error(err);$('startLabel').textContent=tr('模型加载失败','Load failed')})
