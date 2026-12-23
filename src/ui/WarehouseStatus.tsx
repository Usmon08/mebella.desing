import React,{useEffect,useState} from 'react'
import {refreshWarehouse,warehouseStatus} from '../../web/warehouse'
export function WarehouseStatus({onRefresh}:any){
 const [status,Status]=useState(warehouseStatus)
 useEffect(()=>{const refresh=()=>Status(warehouseStatus());window.addEventListener('warehouse-status',refresh);return()=>window.removeEventListener('warehouse-status',refresh)},[])
 return <div className="pro-row" role="status"><span>{status.busy?'Ombor sinxronlanmoqda…':status.message}</span><button type="button" disabled={status.busy} onClick={async()=>{try{await refreshWarehouse();onRefresh?.()}catch{}}}>Yangilash</button></div>
}
