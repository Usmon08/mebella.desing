import assert from 'node:assert/strict'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import messages from '../src/i18n/messages.js'
import {languages,tr,setLanguage,getLanguage,catalogLabel,subscribe} from '../src/i18n/language.js'
import {LanguagePicker} from '../src/i18n/index.tsx'
import {Field} from '../src/ui/Panels.tsx'
import {Catalog,initialLibraryView} from '../src/ui/Catalog.tsx'
import {Dialog} from '../src/ui/Dialog.tsx'
import {CloudDialog} from '../web/CloudDialog.tsx'
import {makeProject} from '../src/store/project.ts'
assert.equal(languages.length,7)
assert(Object.keys(messages).length>=300)
for(const [key,translations] of Object.entries(messages)){assert.equal(translations.length,6,key);assert(translations.every(v=>typeof v==='string'&&v.length>0),key)}
const data=new Map()
globalThis.localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
globalThis.document={documentElement:{lang:'uz'}}
let events=0
const unsubscribe=subscribe(()=>events++)
const project=makeProject('Mening shaxsiy loyiham',[],false)
const original=JSON.stringify(project)
for(const [code,name] of languages){
 setLanguage(code)
 assert.equal(getLanguage(),code);assert.equal(document.documentElement.lang,code)
 const picker=renderToStaticMarkup(React.createElement(LanguagePicker))
 assert(picker.includes(name));assert(picker.includes('value="'+code+'" selected=""'))
 const field=renderToStaticMarkup(React.createElement(Field,{label:'Eni',value:800,onCommit:()=>{}}))
 assert(field.includes(tr('Eni',code)));assert(field.includes('value="800"'))
 const ui=renderToStaticMarkup(React.createElement(Catalog,{project,library:initialLibraryView,setLibrary:()=>{},add:()=>{},preset:()=>{},custom:()=>{},hardware:()=>{},navigate:()=>{},addPersonal:()=>{},openSeller:()=>{}}))
 assert(ui.includes(tr('Mebel kutubxonasi',code)));assert(ui.includes(tr('Pastki modul',code)));assert(ui.includes(catalogLabel('Pastki shkaf 600',code))||ui.includes(catalogLabel('Pastki shkaf 300',code)))
 const dialog=renderToStaticMarkup(React.createElement(Dialog,{type:'new',p:project,a:{materials:[]},quit:()=>{},ok:()=>{}}))
 assert(dialog.includes(tr('Yangi loyiha',code)))
 const login=renderToStaticMarkup(React.createElement(CloudDialog,{authOnly:true,close:()=>{},onOpen:()=>{},downloadFile:()=>{},importFile:()=>{}}))
 assert(login.includes(tr('MEBELLA3D hisobiga kirish',code)))
 assert.equal(JSON.stringify(project),original)
}
assert.equal(data.get('mebella.ui.language.v1'),'tk')
assert.equal(events,6);unsubscribe();setLanguage('bad');assert.equal(getLanguage(),'tk')
setLanguage('uz');assert.equal(tr('Saqlash'),'Saqlash')
assert.equal(tr('Unknown label','ru'),'Unknown label')
assert.equal(catalogLabel('Pastki shkaf 800','ru'),'Нижний шкаф 800')
assert.equal(catalogLabel('Penal duxovka + mikroto‘lqin 600×2300','ru'),'Пенал духовка + СВЧ 600×2300')
console.log('PASS 7 languages, 318 dictionary entries, persisted setting, selector, real catalog, dimensions, new project dialog, unauthorized login screen, immutable project')
