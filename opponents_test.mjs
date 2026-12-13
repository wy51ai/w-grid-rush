import assert from 'node:assert/strict'
import {createOpponents} from './opponents.mjs'

const drive=createOpponents(1800,()=>0)
for(const speed of [0,25,55,65]){
  // Approach a slower car across the timing line, including a lapped car.
  const leader={x:0,v:speed,d:20}
  const rival={x:0,v:68,d:1740,lane:-2.65,heading:0}
  const cars=[leader,rival]
  for(let i=0;i<1000;i++){
    leader.d+=speed*.01
    const old=rival.heading
    drive(cars,1,.01)
    assert.ok(Math.abs(rival.x)<=6.65)
    assert.ok(Math.abs(old-rival.heading)<.014)
    if(Math.abs(rival.d-1800-leader.d)<5.6)assert.ok(Math.abs(rival.x)>2)
  }
  assert.ok(rival.d>1800+leader.d+6)
}
// Do not dive between two cars when the intended side is occupied.
const rival={x:0,d:0,v:62,lane:-2.65,heading:0}
const cars=[{x:0,d:30,v:42},rival,{x:-3,d:13,v:42}]
for(let i=0;i<140;i++){
  for(const j of [0,2])cars[j].d+=cars[j].v*.01
  drive(cars,1,.01)
}
assert.ok(rival.x>2)
console.log('Passing and traffic checks passed')
