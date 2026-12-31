import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {customPaint,rimDepths,toHSV,hsvToHex} from '../src/custom.js';
import {frames,groups} from '../src/catalog.js';
import {configure,decode,displayBuild,initial,lookup,summary} from '../src/options.js';
import {specialPaint} from '../src/special.js';
import {MeshStandardMaterial} from 'three';

test('Paint picker round-trips channels including neutrals, leading zeroes and boundary hues',()=>{
  for(const color of [0,0xffffff,0x00000f,0xf0000f,0x17d489,0xff0000,0x00ff00,0x0000ff,0x888888]){
    const hex=hsvToHex(...toHSV(color));
    assert.equal(customPaint(hex).color,color);
    assert.equal(lookup('paint',hex.toUpperCase()).id,hex);
  }
  for(const bad of ['f','12547g','44 686','-3f155','abcdeff','<html>'])assert.equal(customPaint(bad),undefined);
});
test('Custom paint and depths remain on regular frame changes, save, load and share',()=>{
  const state=decode('#frame=grail&wheel=15-120&paint=17D489','');
  const mixed=configure(state,'frame','sender-cfr');
  assert.equal(mixed.paint,'17d489');
  assert.equal(mixed.wheel,'15-120');
  assert.deepEqual(decode('',new URLSearchParams(mixed)),mixed);
  assert.deepEqual(decode('#'+new URLSearchParams(mixed),''),mixed);
  const text=summary(mixed).flat().join(' ');
  assert.match(text,/Sender CFR.*#17D489.*15 mm \/ 120 mm/);
  assert.equal(rimDepths('88-disc').rear,0);
  for(const bad of ['0-0','11-45','25-121','14-disc','120-00','x1-25','35-0','44-45.5'])assert.equal(rimDepths(bad),undefined);
  assert.equal(decode('#wheel=20-121','').wheel,initial.wheel);
});
test('Curated builds reference real previews and supported choices, including four custom liveries',()=>{
  assert.equal(frames.length,new Set(frames.map(f=>f.id)).size);
  assert.deepEqual(groups.map(group=>frames.filter(f=>f.group===group).length),[3,3,3,3,3,4]);
  for(const item of frames){
    const state=displayBuild(item.id);
    assert.deepEqual(state,{...initial,frame:item.id,...item.parts});
    assert.match(item.url,/^https:\/\/(www|media-centre)\.canyon\.com\//);
    const dest=['speedmax','aeroad','endurace','ultimate'].includes(item.id)?'assets/':'assets/frames/';
    const data=readFileSync(dest+item.id+'.jpg');
    assert.equal(data.readUInt16BE(0),0xffd8);
    if(item.base){
      const custom=configure(initial,'frame',item.id);
      assert.equal(custom.paint,item.id);
      assert.equal(custom.wheel,initial.wheel);
      assert.equal(configure(custom,'frame','ultimate').paint,'blue');
    }
  }
});
test('Material compilers are restored after collaborations and do not leak across models',()=>{
  const mat=new MeshStandardMaterial(),old=mat.onBeforeCompile;
  for(const {id} of frames.filter(f=>f.base)){
    specialPaint(mat,id);
    assert.ok(mat.customProgramCacheKey().endsWith(id));
    const version=mat.version;
    specialPaint(mat,id);
    assert.equal(version,mat.version);
    specialPaint(mat,null);
    assert.equal(mat.onBeforeCompile,old);
  }
});
