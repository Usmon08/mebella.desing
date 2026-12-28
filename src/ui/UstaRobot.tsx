import React from 'react'
export const moods={
 help:{label:'Yordam',bubble:'Yordam kerakmi?',alt:'Robot qo‘l silkiyapti'},
 design:{label:'Loyiha',bubble:'Chizayapman…',alt:'Robot qog‘ozga mebel chizmasini chizyapti'},
 cabinet:{label:'Shkaf',bubble:'Shkaf yasayapman',alt:'Robot bolg‘a bilan shkaf yig‘moqda'},
 measure:{label:'O‘lchash',bubble:'Aniq o‘lchaymiz',alt:'Robot ruletkani tortib o‘lchamoqda'},
 ready:{label:'Tayyor!',bubble:'Tayyor, usta!',alt:'Robot sakrayapti, rangli konfetti yog‘moqda'}
} as const
export type RobotMood=keyof typeof moods
export function UstaRobot({mood='help',decorative=false,bubble=false}:{mood?:RobotMood;decorative?:boolean;bubble?:boolean}){
 const item=moods[mood]
 return <span className={'usta-robot-media mood-'+mood} data-robot-state={mood}>
   {bubble&&<span className="usta-robot-bubble" aria-hidden="true">{item.bubble}</span>}
   <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={'./assets/usta-'+mood+'-still.webp'}/>
    <img key={mood} src={'./assets/usta-'+mood+'.webp'} alt={decorative?'':item.alt} decoding="async"/>
   </picture>
 </span>
}
