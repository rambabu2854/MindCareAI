import {createHash} from 'node:crypto';
import {RecordInput,validMetric} from './quality';
type Tree={size:number;feature?:number;split?:number;left?:Tree;right?:Tree};
const median=(xs:number[])=>{const a=[...xs].sort((x,y)=>x-y);return a.length?a.length%2?a[Math.floor(a.length/2)]:(a[a.length/2-1]+a[a.length/2])/2:0;};
const expectedPath=(n:number)=>{if(n<=1)return 0;let h=0;for(let i=1;i<n;i++)h+=1/i;return 2*h-2*(n-1)/n;};
const featureNames=['Age (years)','Latest PHQ9','Latest GAD7','Valid outcome count','Missing required-field ratio'];
export function analyzeCohort(records:RecordInput[],asOf=new Date()) {
 const ordered=[...records].sort((a,b)=>a.id.localeCompare(b.id));
 const raw=ordered.map(p=>{
   const latest=(type:string)=>p.outcomeMetrics.filter(m=>m.metricType===type&&validMetric(m,asOf)).sort((a,b)=>b.recordedAt.getTime()-a.recordedAt.getTime())[0]?.score??NaN;
   const age=Math.floor((asOf.getTime()-p.dateOfBirth.getTime())/(365.25*86400000));
   return [Number.isFinite(age)&&age>=0?age:NaN,latest('PHQ9'),latest('GAD7'),p.outcomeMetrics.filter(m=>validMetric(m,asOf)).length,['firstName','lastName','gender','contactInfo'].filter(k=>!(p as unknown as Record<string,string|null>)[k]?.trim()).length/4];
 });
 const centers=featureNames.map((_,j)=>median(raw.map(r=>r[j]).filter(Number.isFinite)));
 const rows=raw.map(r=>r.map((v,j)=>Number.isFinite(v)?v:centers[j]));
 const metadata={algorithm:'Isolation Forest',modelVersion:'isolation-forest-1.0.0',trees:64,sampleSize:Math.min(128,rows.length),cohortSize:rows.length,seed:42,features:featureNames,imputation:'Missing numeric features use the cohort median; zero if no observed values.',trainedAt:asOf.toISOString(),trainingSha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),limitations:'Unsupervised data-pattern detection, not a clinical risk or diagnosis model. Scores are relative to this dataset and are not disease probabilities. Synthetic examples do not validate real-world performance.'};
 if(rows.length<8)return {metadata,status:'INSUFFICIENT_DATA',results:[],message:'At least eight patients are needed for the local model.'};
 let seed=42;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 const maxDepth=Math.ceil(Math.log2(metadata.sampleSize));
 function build(data:number[][],depth:number):Tree {
   if(data.length<=1||depth>=maxDepth)return {size:data.length};
   const options=featureNames.map((_,i)=>({i,min:Math.min(...data.map(r=>r[i])),max:Math.max(...data.map(r=>r[i]))})).filter(f=>f.max>f.min);
   if(!options.length)return {size:data.length};
   const f=options[Math.floor(random()*options.length)],split=f.min+random()*(f.max-f.min);
   const left=data.filter(r=>r[f.i]<split),right=data.filter(r=>r[f.i]>=split);
   if(!left.length||!right.length)return {size:data.length};
   return {size:data.length,feature:f.i,split,left:build(left,depth+1),right:build(right,depth+1)};
 }
 const forest=Array.from({length:metadata.trees},()=>{const sample=[...rows];for(let i=sample.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[sample[i],sample[j]]=[sample[j],sample[i]];}return build(sample.slice(0,metadata.sampleSize),0);});
 function path(tree:Tree,row:number[],depth=0):number {return tree.feature===undefined?depth+expectedPath(tree.size):path(row[tree.feature]<tree.split!?tree.left!:tree.right!,row,depth+1);}
 const scores=rows.map(row=>Math.pow(2,-forest.reduce((sum,tree)=>sum+path(tree,row),0)/forest.length/expectedPath(metadata.sampleSize)));
 const deviations=featureNames.map((_,j)=>median(rows.map(r=>Math.abs(r[j]-centers[j]))));
 return {metadata,status:'READY',results:ordered.map((p,i)=>{
   const percentile=100*(scores.filter(s=>s<scores[i]).length+(scores.filter(s=>s===scores[i]).length-1)/2)/(scores.length-1);
   const unusual=scores[i]>0.55&&percentile>=95;
   const context=rows[i].map((value,j)=>({feature:featureNames[j],value:Math.round(value*100)/100,cohortMedian:Math.round(centers[j]*100)/100,imputed:!Number.isFinite(raw[i][j]),distance:Math.abs(value-centers[j])/(deviations[j]||1)})).sort((a,b)=>b.distance-a.distance).slice(0,3).map(({distance,...rest})=>rest);
   return {patientId:p.id,anomalyScore:Math.round(scores[i]*10000)/10000,percentile:Math.round(percentile*10)/10,unusual,context};
 })};
}
