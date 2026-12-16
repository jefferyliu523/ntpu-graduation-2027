import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('./migrations/0001_matching.sql', import.meta.url),'utf8'));
for (const id of ['a','b','c','d']) {
  db.prepare('INSERT INTO members(id,email) VALUES (?,?)').run(id,id+'@gm.ntpu.edu.tw');
  db.prepare('INSERT INTO profiles(id,nickname,department,intro) VALUES (?,?,?,?)').run(id,id,'系所','介紹');
}
assert.throws(()=>db.exec("INSERT INTO members(id,email) VALUES ('e','e@example.org')"),/CHECK/);
const invite = (a,b)=>db.prepare('INSERT INTO requests(id,sender,recipient) VALUES (?,?,?)').run(a+b,a,b);
const available = ()=>db.prepare('SELECT id FROM available_profiles ORDER BY id').all().map(r=>r.id);
invite('a','b');
assert.throws(()=>invite('a','d'),/UNIQUE/);
invite('c','b');
db.exec("UPDATE requests SET status='accepted' WHERE id='ab'");
assert.deepEqual(available(),['c','d']);
assert.equal(db.prepare('SELECT count(*) AS n FROM pairings').get().n,2);
assert.throws(()=>invite('d','a'),/unavailable/);
invite('c','d');
db.exec("UPDATE requests SET status='unmatched' WHERE id='ab'");
assert.deepEqual(available(),['a','b','c','d']);
const mutual = readFileSync(new URL('./migrations/0002_mutual.sql',import.meta.url),'utf8');
invite('d','c');
db.exec(mutual);
assert.deepEqual(available(),['a','b']);
assert.equal(db.prepare("SELECT count(*) n FROM requests WHERE status='accepted'").get().n,1);
db.close();

// Run the Worker against in-memory SQLite and synthetic Google signatures.
import worker from './worker.mjs';
const testDb = new DatabaseSync(':memory:');
testDb.exec(readFileSync(new URL('./migrations/0001_matching.sql',import.meta.url),'utf8'));
testDb.exec(mutual);
testDb.exec(readFileSync(new URL('./migrations/0003_profile_gender.sql',import.meta.url),'utf8'));
const env = { GOOGLE_CLIENT_ID:'test', DB:{
  prepare(sql) {
    const stmt = testDb.prepare(sql);
    return {bind(...args) {return {
      first:()=>stmt.get(...args),
      all:()=>({results:stmt.all(...args)}),
      run:()=>({meta:stmt.run(...args)})
    }}};
  },
  batch(statements) {
    testDb.exec('BEGIN');
    try {
      const values = statements.map(s=>s.all());
      testDb.exec('COMMIT');
      return values;
    } catch(e) { testDb.exec('ROLLBACK'); throw e; }
  }
}};
const alg = {name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'};
const keys = await crypto.subtle.generateKey(alg,true,['sign','verify']);
const jwk = await crypto.subtle.exportKey('jwk',keys.publicKey);
globalThis.fetch = async ()=>Response.json({keys:[{...jwk,kid:'mock'}]});
const encode = obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
async function call(sub,action='load',body={},status=200,claims={}) {
  const now = Math.floor(Date.now()/1000);
  const data = encode({alg:'RS256',kid:'mock'})+'.'+encode({sub,iss:'accounts.google.com',aud:'test',email:sub+'@gm.ntpu.edu.tw',hd:'gm.ntpu.edu.tw',email_verified:true,iat:now,exp:now+600,...claims});
  const signature = await crypto.subtle.sign(alg,keys.privateKey,Buffer.from(data));
  const token = data+'.'+Buffer.from(signature).toString('base64url');
  const req = new Request('https://example.org/'+action,{method:'POST',body:JSON.stringify(body),headers:{Origin:'https://jefferyliu523.github.io',Authorization:'Bearer '+token}});
  const response = await worker.fetch(req,env);
  const result = await response.json();
  assert.equal(response.status,status,JSON.stringify(result));
  return result;
}
for (const claims of [{hd:'example.org'},{aud:'other'},{exp:0},{email_verified:false},{email:'x@example.org'}]) await call('a','load',{},401,claims);
const save = {profile:{nickname:'測試',department:'法律',intro:'介紹'},contact:{type:'LINE',value:'secret'},create:true};
for (const u of ['a','b','c']) {
  await call(u);
  await call(u,'save',save);
}
await call('a','save',{...save,create:false});
await call('a','save',{...save,create:false},409);
await call('a','gender',{gender:'非二元'});
await call('a','gender',{gender:'女性'},409);
assert.equal((await call('a')).profile.editCount,1);
const recipient = (await call('b')).user.uid;
await call('a','invite',{recipient});
assert.equal((await call('b','inbox')).count,1);
const [incoming] = (await call('b')).requests;
assert.equal(incoming.gender,'非二元');
const id = incoming.id;
const third = (await call('c')).user.uid;
await call('b','invite',{recipient:third});
const outgoing = (await call('b')).requests.find(r=>r.recipientId===third);
await call('b','respond',{id:outgoing.id,status:'withdrawn'});
assert.equal((await call('a')).pair,null);
await call('c','respond',{id,status:'accepted'},409);
await call('b','respond',{id,status:'accepted'});
assert.equal((await call('a')).pair.value,'secret');
assert.equal((await call('b')).pair.value,'secret');
assert.equal((await call('c')).profiles.length,0);
assert.equal((await call('c')).pair,null);
await call('a','respond',{id,status:'unmatched'});
assert.equal((await call('b')).pair,null);
const sender = (await call('a')).user.uid;
await call('c','invite',{recipient});
await call('a','invite',{recipient});
await call('b','invite',{recipient:sender});
const paired = await call('a');
assert.equal(paired.pair.partnerId,recipient);
assert.equal((await call('b')).pair.partnerId,sender);
assert.equal(paired.requests.filter(r=>r.status==='accepted').length,1);
assert.equal(paired.requests.filter(r=>r.status==='mutual').length,1);
assert.equal((await call('c')).requests.some(r=>r.status==='pending'),false);
await call('b','invite',{recipient:sender},409);
await call('a','respond',{id:paired.requests.find(r=>r.status==='accepted').id,status:'unmatched'});
await call('b','invite',{recipient:sender});
assert.equal((await call('a')).pair,null);
testDb.exec("INSERT INTO members(id,email) VALUES('old','legacy@gm.ntpu.edu.tw')");
const oldEmail = {email:'legacy@gm.ntpu.edu.tw'};
await call('bad','load',{},401,{...oldEmail,email_verified:false});
assert.equal((await call('original','load',{},200,oldEmail)).user.uid,'old');
await call('recycled','load',{},401,oldEmail);
assert.equal((await call('original','load',{},200,oldEmail)).user.uid,'old');
testDb.close();
