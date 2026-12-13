// Speeds are in m/s, distances in metres. Each driver has fixed limits:
// no adjustment for the player's position, speed or lap time.
const drivers = [
  {top:90, grip:43, power:15, brake:36},
  {top:87, grip:40.5, power:14.8, brake:35},
  {top:85, grip:38, power:14.6, brake:34},
  {top:82, grip:36, power:14.3, brake:33},
]
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
const drag=.00182

export function createOpponents(length, bendAt){
  const count=Math.ceil(length), spacing=length/count
  const bends=Float64Array.from({length:count},(_,i)=>bendAt(i*spacing))
  const profiles=drivers.map(({top,grip,brake})=>{
    // Propagate corner limits back by the actual braking distance, including
    // across the start line. Use squared speeds for v² = u² + 2as.
    const limits=bends.map(k=>Math.min(top*top,grip/(Math.abs(k)+.00015)))
    for(let i=2*count-1;i>=0;i--){
      const next=limits[(i+1)%count]
      limits[i%count]=Math.min(limits[i%count],next+2*spacing*(brake+drag*next))
    }
    return limits.map(Math.sqrt)
  })
  const line=bends.map((k,i)=>{
    // Set up on the outside, then move toward the apex.
    const next=bends[(i+62)%count]
    return 2.4*Math.tanh(95*k)-1.6*Math.tanh(85*next)
  })
  function sample(values,d){
    const u=((d%length+length)%length)/spacing
    const j=Math.floor(u)
    return values[j%count]+(values[(j+1)%count]-values[j%count])*(u-j)
  }
  function gap(a,b){
    const delta=b.d-a.d
    return delta-Math.round(delta/length)*length
  }
  return function drive(cars,i,dt){
    const c=cars[i], driver=drivers[i-1]
    let target=sample(profiles[i-1],c.d+c.v*.04)
    let aim=sample(line,c.d+15)+c.lane*.37
    // Leave the grid straight, then smoothly blend into the racing line.
    if(c.grid!==undefined){
      const u=clamp((c.d-c.grid-35)/75,0,1)
      aim=c.lane+(aim-c.lane)*u*u*(3-2*u)
    }
    // Hold the passing side until clear. Neighbours travelling in parallel
    // must not repeatedly switch between chasing an opening and the apex.
    if(c.pass){
      const {car,side}=c.pass
      const distance=gap(c,car)
      if(distance < -8 || distance > 85 || (distance>13 && car.v>c.v+2)){
        c.pass=null
      }else{
        const clearance=car.x+side*3.15
        aim=side>0?Math.max(aim,clearance):Math.min(aim,clearance)
      }
    }
    let ahead=null,space=Infinity,urgency=Infinity
    for(const other of cars){
      if(other===c)continue
      const distance=gap(c,other)
      // A parallel neighbour must not hide a much slower car further ahead.
      const closing=Math.max(0,c.v-other.v)
      const horizon=Math.min(110,15+closing*1.5)
      if(distance<=0||distance>=horizon||Math.abs(c.x-other.x)>=2.5)continue
      const margin=(distance-6)/(closing+5)
      if(margin<urgency){
        ahead=other
        space=distance
        urgency=margin
      }
    }
    if(ahead){
      // Favor the closest opening. Never take a gap occupied by
      // another car, or try to pass on the grass.
      const closing=c.v-ahead.v
      let best=Infinity,chosen=0
      const urgent=c.pass && c.pass.car!==ahead && closing>8 && space<gap(c,c.pass.car)
      const canPass=(!c.pass || urgent) && (closing>1.5 || space<10)
      for(const side of canPass?[-1,1]:[]){
        const x=ahead.x+side*3.15
        if(Math.abs(x)>6.45)continue
        if(cars.some(o=>o!==c&&o!==ahead&&Math.abs(o.x-x)<2.4&&
          gap(c,o)>-9&&gap(c,o)<space+6))continue
        const cost=Math.abs(x-c.x)+.35*Math.abs(x-aim)
        if(cost<best){best=cost;chosen=side}
      }
      if(chosen){
        c.pass={car:ahead,side:chosen}
        aim=ahead.x+chosen*3.15
      }
      if(Math.abs(c.x-ahead.x)<2.15){
        target=Math.min(target,Math.sqrt(ahead.v**2+2*driver.brake*Math.max(0,space-7)))
      }
    }

    // Keep lateral movement continuous and hold a side-by-side gap until clear.
    let left=-6.65,right=6.65,advance=Infinity
    for(const other of cars){
      if(other===c)continue
      const distance=gap(c,other)
      if(Math.abs(distance)<8){
        if(c.x<other.x)right=Math.min(right,other.x-2.35)
        else left=Math.max(left,other.x+2.35)
      }
      if(distance>0&&c.v>other.v&&Math.abs(c.x-other.x)<2.05)
        advance=Math.min(advance,Math.max(other.v*dt,distance-5.65))
    }
    const dx=left<=right?clamp(aim,left,right)-c.x:0
    const desired=clamp(dx*2.6,-5.6,5.6)*Math.min(1,c.v/18)
    // Limit the yaw rate when another car enters or leaves a passing gap.
    const angle=Math.atan2(desired,Math.max(1,c.v))
    c.heading+=clamp((angle-c.heading)*(1-Math.exp(-12*dt)),-1.35*dt,1.35*dt)
    const lateral=c.v*Math.sin(c.heading)
    c.x+=clamp(lateral*dt,Math.min(0,left-c.x),Math.max(0,right-c.x))
    const k=sample(bends,c.d)
    c.steer=clamp(k*3.6/.23,-1,1)
    const resistance=drag*c.v*c.v
    c.v+=clamp(target-c.v,-(driver.brake+resistance)*dt,(driver.power-resistance)*dt)
    const travel=c.v*dt*Math.cos(c.heading)/clamp(1-c.x*k,.55,1.5)
    if(travel>advance)c.v=Math.min(c.v,advance/dt)
    c.d+=Math.min(travel,advance)
  }
}
