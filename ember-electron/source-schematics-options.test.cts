// SPDX-License-Identifier: GPL-3.0-or-later
// Host-file admission only. A real Source-world Load separately qualifies the seed.
const assert:typeof import('node:assert/strict')=require('node:assert/strict')
const {test}=require('node:test')as typeof import('node:test')
const fs=require('node:fs')as typeof import('node:fs'),path=require('node:path')as typeof import('node:path'),os=require('node:os')as typeof import('node:os'),crypto=require('node:crypto')as typeof import('node:crypto')
const {prepareSchematicSmokeFixture,allowSchematicSmokeMediaRequest}=require('../dist-electron/source-schematics-options.cjs')as typeof import('./source-schematics-options.cjs')
test('only the armed display-capture media request is allowed; camera microphone and other permissions stay denied',()=>{
 assert.equal(allowSchematicSmokeMediaRequest('media',[],true),true)
 for(const [permission,types,armed]of [['media',[],false],['media',['video'],true],['media',['audio'],true],['media',['audio','video'],true],['media',undefined,true],['media',{},true],['geolocation',[],true],['notifications',[],true]]as const)assert.equal(allowSchematicSmokeMediaRequest(permission,types,armed),false)
})
function fixture(t:import('node:test').TestContext){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'schematic-smoke-host-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}))
 const source=path.join(root,'seed.json'),file=path.join(root,'packet.json'),bytes=Buffer.from('{"version":79}\n'),options={dataPath:path.join(root,'data'),scriptManifestPath:path.join(root,'scripts/manifest.json'),mapId:'Arcanum1-024-fixed',checkpointPath:path.join(root,'private.json')}
 fs.writeFileSync(source,bytes)
 const packet={format:'openarcanum-schematic-smoke',version:1,dataPath:options.dataPath,scriptManifestPath:options.scriptManifestPath,mapId:options.mapId,checkpoint:{path:source,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')},items:[14073,14073,10061,10062].map((id,i)=>({id:'authority:item:owned-'+i,basicPrototypeId:id,prototypeId:id+20}))}
 const write=()=>fs.writeFileSync(file,JSON.stringify(packet));write();return{root,source,file,bytes,options,packet,write}
}
test('schematic smoke copies its pinned seed to a fresh private file and returns detached item identities',t=>{
 const f=fixture(t),result=prepareSchematicSmokeFixture(f.file,f.options)
 assert.deepEqual(fs.readFileSync(f.options.checkpointPath),f.bytes);assert.equal(fs.statSync(f.options.checkpointPath).mode&0o777,0o600);assert.notEqual(fs.statSync(f.source).ino,fs.statSync(f.options.checkpointPath).ino)
 f.packet.items[0]!.id='changed';assert.equal(result.items[0]!.id,'authority:item:owned-0');assert.equal(Object.isFrozen(result.items[0]),true);assert.equal(Object.isFrozen(result.items),true)
})
test('wrong world paths hashes item manifests and versions never create a private checkpoint',t=>{
 const f=fixture(t),original=structuredClone(f.packet)
 const changes:Array<(p:any)=>void>=[p=>p.version=2,p=>p.dataPath+='other',p=>p.scriptManifestPath+='other',p=>p.mapId='other',p=>p.extra=true,p=>p.checkpoint.sha256='0'.repeat(64),p=>p.checkpoint.bytes++,p=>p.checkpoint.bytes=64*1024*1024+1,p=>p.items.pop(),p=>p.items[1].id=p.items[0].id,p=>p.items[0].prototypeId++,p=>p.items[0].basicPrototypeId=10061]
 for(const change of changes){Object.assign(f.packet,structuredClone(original));change(f.packet);f.write();assert.throws(()=>prepareSchematicSmokeFixture(f.file,f.options));assert.equal(fs.existsSync(f.options.checkpointPath),false)}
})
test('a seed or packet symlink is refused before creating the private checkpoint',t=>{
 const f=fixture(t),seedLink=path.join(f.root,'seed-link.json'),packetLink=path.join(f.root,'packet-link.json');fs.symlinkSync(f.source,seedLink);fs.symlinkSync(f.file,packetLink)
 assert.throws(()=>prepareSchematicSmokeFixture(packetLink,f.options));f.packet.checkpoint.path=seedLink;f.write();assert.throws(()=>prepareSchematicSmokeFixture(f.file,f.options));assert.equal(fs.existsSync(f.options.checkpointPath),false)
})
test('a smoke seed cannot overwrite an existing private file or alter its original source',t=>{
 const f=fixture(t);fs.writeFileSync(f.options.checkpointPath,'existing save');assert.throws(()=>prepareSchematicSmokeFixture(f.file,f.options));assert.equal(fs.readFileSync(f.options.checkpointPath,'utf8'),'existing save');assert.deepEqual(fs.readFileSync(f.source),f.bytes)
})
