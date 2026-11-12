const {test}=require('node:test');
const assert=require('node:assert/strict');
const {connectionOptions}=require('../dist/connection-options');
const endpoint={host:'db.example',port:1521,user:'reader',serviceName:'care.example',database:'care',tls:true};
test('Oracle endpoint uses the service name and secure transport',()=>{
 assert.deepEqual(connectionOptions('oracle',endpoint,'example'),{user:'reader',password:'example',connectString:'tcps://db.example:1521/care.example'});
 assert.throws(()=>connectionOptions('oracle',{...endpoint,serviceName:'bad/service'},''),/service/);
});
test('database endpoint validation prevents malformed transport details',()=>{
 for(const port of [0,65536,1.5,NaN])assert.throws(()=>connectionOptions('postgres',{...endpoint,port},''),/Port/);
 assert.throws(()=>connectionOptions('postgres',{...endpoint,host:'db/path'},''),/hostname/);
 assert.throws(()=>connectionOptions('postgres',{...endpoint,database:''},''),/Database/);
});
test('SQL drivers enforce certificate verification and MongoDB escapes credentials',()=>{
 assert.deepEqual(connectionOptions('postgres',endpoint,'x').ssl,{rejectUnauthorized:true});
 assert.deepEqual(connectionOptions('mysql',endpoint,'x').ssl,{rejectUnauthorized:true});
 assert.equal(connectionOptions('mssql',endpoint,'x').options.trustServerCertificate,false);
 const uri=connectionOptions('mongodb',endpoint,'p@ss:word').uri;
 assert.ok(uri.includes('p%40ss%3Aword'));assert.ok(uri.includes('?tls=true&authSource=care'));
});

test('Oracle SID uses a validated connect descriptor',()=>{
 const result=connectionOptions('oracle',{...endpoint,oracleMode:'sid',sid:'ORCL'},'x');
 assert.ok(result.connectString.includes('(CONNECT_DATA=(SID=ORCL))'));
 assert.throws(()=>connectionOptions('oracle',{...endpoint,oracleMode:'sid',sid:'ORCL)(bad'},'x'),/SID/);
});
