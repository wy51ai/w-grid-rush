"""Render the sign faces on moving approaches, from the actual in-game camera."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from build import pack

patched=Path('game.js').read_text(encoding='utf-8').replace('requestAnimationFrame(frame)','void 0')+"""
window.surfaces=()=>{
 const faces=scene.children.filter(o=>o.isMesh&&Array.isArray(o.material)&&o.material.length===6)
 if(faces.length!==19)throw Error('Missing track signs')
 const pixels=new Uint8Array(4),gl=renderer.getContext()
 // Include both supports. Isolating the panel would hide post/face conflicts.
 const bridge=faces.find(o=>o.geometry.parameters.width===23)
 bridge.updateMatrixWorld()
 const front=-bridge.geometry.parameters.depth/2
 for(const distance of [16,23,27,41,49,70]){
  camera.position.copy(pos(26-distance,0,1.91))
  camera.lookAt(pos(38-distance,0,.63))
  camera.fov=55;camera.clearViewOffset();camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  for(const x of [-11,11]){
   const p=bridge.localToWorld(V(x,-.88,front)).project(camera)
   gl.readPixels(Math.floor((p.x+1)*gl.drawingBufferWidth/2),Math.floor((p.y+1)*gl.drawingBufferHeight/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(pixels[0]<pixels[1]+76)throw Error('Gantry support visible: '+[distance,x,...pixels])
  }
 }
 // Test solid, unlettered areas of each face. There is one physical
 // surface per face, so the backing colour must never break through.
 // Isolate each solid sign so adjacent boards on a bend cannot occlude it.
 camera.layers.set(2)
 let count=0
 for(const sign of faces){
  sign.layers.enable(2)
  sign.updateMatrixWorld()
  const {width,height,depth}=sign.geometry.parameters
  for(const side of sign.material[4]===signEdge?[-1]:[-1,1]){
   const mark=sign.localToWorld(V(-width*.43,height*.30,depth*.5*side))
   for(const distance of [13,27,49,70]){
    camera.position.copy(sign.localToWorld(V(width*.15,0,distance*side)))
    camera.position.y=1.22
    camera.lookAt(sign.position);camera.fov=width<2?28:54;camera.clearViewOffset();camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    const p=mark.clone().project(camera)
    const x=Math.floor((p.x+1)*gl.drawingBufferWidth*.5),y=Math.floor((p.y+1)*gl.drawingBufferHeight*.5)
    gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    const [r,g,b]=pixels
    if(width<2&&r<160)throw Error('Distance board: '+[sign.position.toArray(),distance,r,g,b])
    if(width===23&&r<g+76)throw Error('Start gantry: '+[side,distance,r,g,b])
    if(width>23&&b<=r)throw Error('Sector board: '+[side,distance,r,g,b])
    count++
   }
  }
  sign.layers.disable(2)
 }
 return count
}
window.testBrakes=()=>{
 start()
 const run=n=>{
  for(let i=0;i<n;i++)step(.01)
  return player.lights.braking.value
 }
 keys.KeyW=true
 const driving=run(480)
 keys.KeyW=false
 const coasting=run(24)
 keys.KeyS=true
 const braking=run(15)
 if(!(driving<.05&&coasting>.25&&coasting<.8&&braking>.95))throw Error('Tail lamp response')
 if(cars.slice(1).some(c=>c.lights.braking.value>.1))throw Error('Linked tail lamps')
 keys.KeyS=false
 keys.KeyW=true
 if(run(35)>.05)throw Error('Brake release')
 keys.KeyW=false
 run(10)
 recover()
 if(player.lights.braking.value!==0)throw Error('Lamp stuck on after reset')
 home()
 return [driving,coasting,braking]
}
window.rearView=()=>{
 examine(0);azimuth=Math.PI;elevation=.11;distance=2.57;pivot.set(0,.475,-2.379)
 cameraUpdate(0);cockpit(0);display()
 if(renderer.getRenderTarget()||!road.visible||!tyreMarks.visible||wetUniforms.hasReflection.value)throw Error('Reflection state leaked')
 return $('view').toDataURL('image/jpeg',.95).split(',')[1]
}
"""
with TemporaryDirectory() as tmp, sync_playwright() as p:
 out=Path(tmp)
 html=out/'surfaces.html'
 pack(patched,html)
 browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
 page=browser.new_page(viewport={'width':1350,'height':788})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 page.goto(html.as_uri())
 page.wait_for_selector('#play:enabled')
 print('Throttle, coast, brake:',page.evaluate('testBrakes()'))
 import base64
 (out/'rainlight.jpg').write_bytes(base64.b64decode(page.evaluate('rearView()')))
 print('Checked faces at multiple distances:',page.evaluate('surfaces()'))
 browser.close()
 assert not errors, errors
