const {test}=require('node:test');const assert=require('node:assert/strict');
const {prepareNotes}=require('../dist/python-ai');
test('Python retrieval preserves original evidence and ranks matching symptoms',async()=>{
 const visits=[{id:'a',date:'2026-01-01',notes:'Anxiety and sleep difficulties discussed.'},{id:'b',date:'2026-01-02',notes:'Travel arrangements discussed.'}];
 const result=await prepareNotes({consent:true,query:'anxiety sleep',visits});
 assert.equal(result.status,'ready');assert.equal(result.excerpts[0].visitId,'a');assert.equal(result.excerpts[0].text,visits[0].notes);assert.ok(result.excerpts[0].relevance>0);assert.equal(result.excerpts.length,1);
});
test('Python retrieval refuses consent-denied records and handles no notes',async()=>{
 assert.deepEqual((await prepareNotes({consent:false,visits:[{notes:'Private'}]})).excerpts,[]);
 assert.deepEqual((await prepareNotes({consent:true,visits:[]})).excerpts,[]);
});
