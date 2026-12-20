import {MongoClient,ObjectId} from 'mongodb'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const base=new URL('../../image-processing/stage4/mumbai/',import.meta.url)
const queue=JSON.parse(readFileSync(new URL('queue.json',base)))
const db=new MongoClient(process.env.MONGODB_URI)
try {
assert.equal(db.db().databaseName,'pgOnline')
const props=db.db().collection('properties')
const current=await props.find({city:'Mumbai',status:'approved',category:'pg'},{projection:{photos:1}}).toArray()
const records=new Map(current.map(d=>[String(d._id),d.photos]))
const shared=new Set((await props.aggregate([{$unwind:'$photos'},{$group:{_id:'$photos.url',n:{$sum:1}}},{$match:{n:{$gt:1}}}],{allowDiskUse:true}).toArray()).map(x=>x._id))
const pending=new Set()
for(const [collection,key] of [['pgupdaterequests','pg'],['propertyupdaterequests','property']]){
 for(const id of await db.db().collection(collection).distinct(key,{status:'pending'}))pending.add(String(id))
}
const slots=new Set()
const audit=queue.map((r,i)=>{
 const photo=records.get(r.property)?.[r.slot]
 const key=r.property+'/'+r.slot
 assert(!slots.has(key)); slots.add(key)
 const mapped=photo?.url===r.url&&photo?.publicId===r.publicId&&String(photo?._id??'')===(r.photo??'')
 return {index:i+1,batch:i<100?1:i<300?2:i<800?3:i<1500?4:5,property:r.property,slot:r.slot,mapped,shared:shared.has(r.url),pending:pending.has(r.property),previous:r.url.includes('/pginfo/pilot-v1/')}
})
assert.equal(audit.length,current.reduce((n,d)=>n+d.photos.length,0))
for(let b=1;b<=5;b++){const a=audit.filter(x=>x.batch===b);console.log(b,a.length,...['mapped','shared','pending','previous'].map(k=>[k,a.filter(x=>x[k]).length]))}
writeFileSync(new URL('mapping.json',base),JSON.stringify(audit))
}finally{await db.close()}
