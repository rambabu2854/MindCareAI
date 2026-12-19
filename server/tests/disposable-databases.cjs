const assert = require('node:assert/strict');
const {test} = require('node:test');
const {readConnector} = require('../dist/connectors');

// Use only the disposable, loopback-bound services created by verify.yml.
const tables = {patients:{table:'people',fields:{id:'pid',aiConsent:'permission'}}};
const secretEnv = 'MINDCARE_CONNECTOR_CI';
const user = 'fixture';
const password = process.env[secretEnv];
const database = 'fixture';
const host = '127.0.0.1';
const rows = [{pid:'a',permission:'No'},{pid:'b',permission:'yes'}];

for (const [provider,port] of Object.entries({postgres:5432,mysql:3306,mariadb:3307,mongodb:27017})) {
 test(provider+' imports mapped patients from a disposable database', async () => {
  assert.equal(process.env.MINDCARE_CI_FIXTURES,'disposable');
  const endpoint = {host,port,user,database,authSource:'admin',tls:false};
  const options = {host,port,user,database,password};
  if (provider==='mongodb') {
   const {MongoClient}=require('mongodb');
   const client=new MongoClient('mongodb://127.0.0.1:27017',{auth:{username:user,password},authSource:'admin'});
   try { await client.db(database).collection('people').insertMany(rows); }
   finally { await client.close(); }
  } else {
   const pg=provider==='postgres';
   const client=pg?new (require('pg').Client)(options):await require('mysql2/promise').createConnection(options);
   try {
    if(pg) await client.connect();
    await client.query('CREATE TABLE people (pid VARCHAR(10), permission VARCHAR(10))');
    await client.query("INSERT INTO people VALUES ('a','No'),('b','yes')");
   } finally { await client.end(); }
  }
  const data=await readConnector({provider,endpoint,secretEnv,tables});
  assert.deepEqual(data.patients.sort((a,b)=>a.id.localeCompare(b.id)),[{id:'a',aiConsent:false},{id:'b',aiConsent:true}]);
 });
}
