import assert from 'node:assert/strict'
import * as T from '../src/scene/vendor/three.module.min.js'
import {installationChecks,showChecks} from '../src/scene/installation.js'
import {applyMotion} from '../src/scene/module.js'

function drawer(id,opposite){
  const mod={id,name:id,w:600,h:860,d:600},root=new T.Group(),pivot=new T.Group(),content=new T.Group()
  if(opposite){root.position.set(600,0,2200);root.rotation.y=Math.PI}
  const origin=new T.Vector3(0,0,600)
  content.position.copy(origin).negate()
  const mesh=new T.Mesh(new T.BoxGeometry(580,230,20))
  mesh.position.set(300,265,610)
  content.add(mesh);pivot.add(content);root.add(pivot)
  const front={pivot,content,origin,value:0,travel:600,mode:'drawer',key:'drawer:1',label:'Tortma'}
  applyMotion(front)
  return {mod,root,fronts:new Map([[front.key,front]])}
}
const scene={entries:new Map([['Chap',drawer('Chap',false)],['O‘ng',drawer('O‘ng',true)]]),scene:new T.Scene(),invalidate(){}}
const project={room:{w:800,h:2500,d:2200},settings:{}}
const collisions=installationChecks(scene,project)
assert(collisions.some(row=>row.module==='Chap'&&row.obstacle==='O‘ng · Tortma'))
assert(!collisions.some(row=>row.obstacle==='O‘ng'))
scene.entries.delete('O‘ng')
assert.equal(installationChecks(scene,project).length,0)
project.settings.obstacles=[{id:'obstacle',name:'To‘siq',x:90,y:150,z:810,w:160,h:400,d:110}]
const blocked=installationChecks(scene,project)
assert(blocked.some(row=>row.obstacle==='To‘siq'&&!row.area.isEmpty()))
const clear=showChecks(scene,project,blocked,false)
assert.equal(scene.scene.children[0].children[0].material.color.getHex(),0xff403d)
clear()
assert.equal(scene.scene.children.length,0)
console.log('PASS opening paths: opposite moving drawers, fixed obstruction, and red 3D marker')
