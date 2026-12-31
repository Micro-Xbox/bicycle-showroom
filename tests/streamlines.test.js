import test from 'node:test';
import assert from 'node:assert/strict';
import {lookup} from '../src/options.js';
import {createFlow} from '../src/streamlines.js';

const bike=lookup('frame','speedmax');

test('Ribbon pairs stay above ground and follow the incoming wind at either yaw limit',()=>{
  const flow=createFlow();
  for(const [id,yaw,quality,frontRadius,rearRadius] of [
    ['speedmax',0,0,.338,.338],
    ['sender-cfr',30,2,.373,.354],
    ['citylite-step-through',-30,1,.332,.332],
    ['roth',-30,0,.338,.338]
  ]){
    flow.rebuild({bike:lookup('frame',id),yaw,quality,frontRadius,rearRadius,frontDepth:120,rearDepth:0});
    const {attributes:{position,direction,rake},index,boundingSphere}=flow.object.geometry;
    assert.ok(boundingSphere.radius>0 && Number.isFinite(boundingSphere.radius));
    assert.equal(position.count,direction.count);
    assert.equal(position.count,rake.count);
    assert.ok(index.count>0 && index.count%6===0 && index.array.every(i=>i<position.count));
    for(const att of [position,direction,rake])assert.ok(att.array.every(Number.isFinite));
    const a=yaw*Math.PI/180;
    for(let i=0;i<position.count;i+=2){
      assert.ok(position.getY(i)>0);
      assert.ok(direction.getX(i)*Math.cos(a)+direction.getZ(i)*Math.sin(a)<0);
      assert.equal(rake.getX(i),-1);
      assert.equal(rake.getX(i+1),1);
      assert.equal(rake.getY(i+1),rake.getY(i));
      if(rake.getY(i)!==0)assert.ok(rake.getY(i)>rake.getY(i-2));
    }
  }
  flow.dispose();
});

test('Changing wheel dimensions reshapes the smoke while playback only changes uniforms',()=>{
  const flow=createFlow();
  const {object}=flow;
  const params={bike,quality:1,frontDepth:15,rearDepth:15};
  flow.rebuild(params);
  const geometry=object.geometry, attr=geometry.attributes.position;
  for(const change of [{rearDepth:0},{frontDepth:120},{rearRadius:.354},{frontRadius:.373}]){
    const before=attr.array.slice();
    Object.assign(params,change);
    flow.rebuild(params);
    assert.equal(object.geometry,geometry);
    assert.equal(geometry.attributes.position,attr);
    assert.ok(before.some((v,i)=>Math.abs(v-attr.array[i])>.001));
  }
  const versions=()=>Object.values(geometry.attributes).map(a=>a.version);
  const before=versions();
  flow.update(12.375);
  assert.equal(object.material.uniforms.distanceTravelled.value,12.375);
  for(const [factor,value] of [[-1,0],[.3,.3],[2,1]]){
    flow.setOpacity(factor);
    assert.equal(object.material.uniforms.intensity.value,value);
  }
  assert.equal(object.geometry,geometry);
  assert.deepEqual(versions(),before);
  flow.dispose();
});

test('Quality tiers increase detail and release replaced geometry',()=>{
  const flow=createFlow();
  const sizes=[];
  let disposals=0;
  for(const quality of [0,1,2,0]){
    flow.rebuild({bike,quality});
    const geometry=flow.object.geometry;
    assert.equal(disposals,sizes.length);
    geometry.addEventListener('dispose',()=>disposals++);
    sizes.push(geometry.attributes.position.count);
  }
  assert.ok(sizes[0]<sizes[1] && sizes[1]<sizes[2]);
  assert.equal(sizes[3],sizes[0]);
  flow.dispose();
  assert.equal(disposals,sizes.length);
});
