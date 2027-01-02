import messages from './messages.js'
export const languages=[['uz','O‘zbekcha'],['ru','Русский'],['kk','Қазақша'],['ky','Кыргызча'],['kaa','Qaraqalpaqsha'],['tg','Тоҷикӣ'],['tk','Türkmençe']]
const key='mebella.ui.language.v1'
export function validLanguage(value){return languages.some(([code])=>code===value)}
function initial(){
  try{const value=globalThis.localStorage?.getItem(key);if(validLanguage(value))return value}catch{}
  return 'uz'
}
let current=initial()
const listeners=new Set()
function setDocumentLanguage(){if(typeof document!=='undefined')document.documentElement.lang=current}
setDocumentLanguage()
export function getLanguage(){return current}
export function setLanguage(value){
 if(!validLanguage(value)||current===value)return
 current=value
 try{globalThis.localStorage?.setItem(key,value)}catch{}
 setDocumentLanguage()
 listeners.forEach(listener=>listener())
}
export function tr(value,language=current){
 if(language==='uz'||typeof value!=='string')return value
 const index=languages.findIndex(([code])=>code===language)-1
 const key=value.trim()
 return Object.hasOwn(messages,key)?messages[key][index]??value:value
}
export const subscribe=(listener)=>{listeners.add(listener);return()=>{listeners.delete(listener)}}
// Apply only to product-owned catalog titles. Never transform user-entered
// project/module/customer/material names, IDs or document values.
const catalogTerms=['Penal duxovka + mikroto‘lqin','Penal tortmali-duxovkali','L-burchak shkaf','Burchak falsh-panelli','Ochiq oshxona tokchasi','Pastki shkaf','Yuqori shkaf','Tortmali shkaf','Moyka shkafi','Rakovina shkafi','Pech shkafi','Penal polkali','Penal duxovkali','Penal ingichka','Penal o‘rta','Yuqori gazlift','Yuqori burchak','Idish quritgich','Eman va oq','Zaytun va Sonoma','Yong‘oq va kaşmir','Markaziy tayyorlash','Sovutgichli qator','Penal','tortmali','qavat']
const catalogPattern=new RegExp(catalogTerms.map(term=>term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g')
export function catalogLabel(value,language=current){
 if(language==='uz'||typeof value!=='string')return value
 const direct=tr(value,language)
 if(direct!==value)return direct

 return value.replace(catalogPattern,term=>tr(term,language))
}
