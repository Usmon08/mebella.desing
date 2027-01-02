import React,{useSyncExternalStore} from 'react'
import {languages, tr, getLanguage, setLanguage, subscribe} from './language.js'
export {languages,tr,getLanguage,setLanguage,validLanguage,catalogLabel} from './language.js'
export function useLanguage(){return useSyncExternalStore(subscribe,getLanguage,getLanguage)}
export function LanguagePicker(){
 const language=useLanguage()
 return <label className="mebella-language-picker" style={{display:'inline-flex',alignItems:'center',gap:5,flexShrink:0,fontSize:12}}><span>{tr('Til')}</span><select aria-label={tr('Til')} value={language} onChange={event=>setLanguage(event.target.value)} style={{maxWidth:120,minWidth:75}}>{languages.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
}
