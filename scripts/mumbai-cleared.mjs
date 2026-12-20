import {MongoClient,ObjectId} from 'mongodb'
import {v2 as cloud} from 'cloudinary'
import {runPublication} from './image-publication-engine.mjs'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {homedir} from 'node:os'
import {parseEnv} from 'node:util'
import {fileURLToPath} from 'node:url'
import {strict as assert} from 'node:assert'
const home=homedir(),root=fileURLToPath(new URL('../../image-processing/mumbai/cleared/',import.meta.url))
const cfg=parseEnv(readFileSync(home+'/Library/Application Support/PGInfo Images/mumbai.env','utf8'))
assert.equal(cfg.CLOUDINARY_CLOUD_NAME,'fkpvvzve')
cloud.config({cloud_name:cfg.CLOUDINARY_CLOUD_NAME,api_key:cfg.CLOUDINARY_API_KEY,api_secret:cfg.CLOUDINARY_API_SECRET,secure:true})
const live=new MongoClient(process.env.MONGODB_URI),local=new MongoClient('mongodb://127.0.0.1:27191/pginfo_restore?replicaSet=testset')
const read=f=>JSON.parse(readFileSync(f,'utf8'))
const action=process.argv[2],wave=Number(process.argv[3])
assert(['publish','backup','verify','rollback','stage'].includes(action))
const group=[[57],[791],[1358,2513,3000,3316,3594,3948,4743]][wave-1]
const dir=root+'wave-'+wave+'/'
const items=read(root+'approved.json').filter(r=>group.includes(r.index))
assert.deepEqual(items.map(r=>r.index),group)
const operation='mumbai-samples-clean-20261217-'+wave
assert.equal(live.db().databaseName,'pgOnline')
try{
for(const r of items){
 const prop=await live.db().collection('properties').findOne({_id:new ObjectId(r.property),city:'Mumbai',category:'pg',status:'approved'},{projection:{photos:1}})
 assert(prop?.photos[r.slot])
 assert(r.result.unbranded&&!r.result.uncertain)
 const ref=['review','stage2','stage3','stage4'].flatMap(f=>read(root+'../../'+f+'/manifest.json')).find(x=>x.property===r.property&&x.slot===r.slot&&x.sha256===r.originalHash)
 assert(ref)
 if(r.index!==3594)assert.equal(ref.url,r.url)
 else assert(read(root+'../../stage4/pilot/receipt.json').items.some(x=>x.property===r.property&&x.slot===r.slot&&x.url===r.url&&x.sha256===r.sha256))
}
mkdirSync(dir,{recursive:true,mode:0o700})
await runPublication({root,dir,keyPath:home+'/.pginfo-image-pilot-1216.key',operation,action,actor:'local-mumbai-sample-review',ids:group,properties:items.map(r=>r.property),slots:items.map(r=>r.slot),revisions:items.map(r=>r.revision),namespace:'pginfo/mumbai-clean-v1/',live,local,jobs:async()=>({items}),upload:async(f,o)=>{const a=await cloud.uploader.upload(f,o);assert(a.secure_url.startsWith('https://res.cloudinary.com/fkpvvzve/image/upload/'));return {...a,secure_url:a.secure_url.replace('/upload/','/upload/f_png/')}},progress:console.log})
}catch(e){console.error(String(e.message||e.error?.message||e.name).replaceAll(cfg.CLOUDINARY_API_SECRET,'***').replaceAll(cfg.CLOUDINARY_API_KEY,'***').slice(0,150));process.exitCode=1}finally{await Promise.all([local.close(),live.close()])}
