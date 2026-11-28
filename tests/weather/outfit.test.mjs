import test from 'node:test';
import assert from 'node:assert/strict';
import {matchHours,layerAdvice} from '../../src/outfit-ui/weather-hours.mjs';
import {selectLooks} from '../../src/outfit-ui/select.mjs';

const day = new Date('2026-11-29T01:00:00Z'); // Still Saturday in Chicago.
const plan = [
  {time:'08:30',activity:'Morning walk',setting:'Outdoors'},
  {time:'13:00',activity:'Office',setting:'Indoors'},
  {time:'18:45',activity:'Walk home',setting:'Outdoors'}
];
const mild = {temp:64,rain:5,wind:5,summary:'Mostly sunny'};
const wet = {temp:49,rain:80,wind:15,summary:'Rain likely'};
const catalog = ['Cream sweater','Indigo jeans','Black boots','Denim jacket','Olive raincoat'].map((name,i)=>({id:String(i),name}));
function forecast(evening) {
  const starts = ['2026-11-28T08:00:00-06:00','2026-11-28T13:00:00-06:00','2026-11-28T18:00:00-06:00'];
  return {zone:'America/Chicago',periods:starts.map((start,i)=>({
    start,end:new Date(Date.parse(start)+3600000).toISOString(),...[mild,wet,evening][i]
  }))};
}
function primary(parts, data) {
  return selectLooks(catalog,parts,layerAdvice(parts,matchHours(parts,data,day))).looks[0];
}
test('same closet and plan, warm walks versus rainy walk home',()=>{
  const dry = primary(plan,forecast(mild));
  const rainy = primary(plan,forecast(wet));
  assert.deepEqual(rainy.pieces.filter(p=>p.name!=='Olive raincoat'),dry.pieces);
  assert.match(rainy.reason,/Carry Olive raincoat.*18:45/);
  assert.doesNotMatch(dry.reason,/Carry|18:45/);
  assert.deepEqual(primary([plan[0],plan[1],{...plan[2],setting:'Door-to-door ride'}],forecast(wet)).pieces,dry.pieces);
});
test('uncovered hours and missing measurements stay unknown',()=>{
  const parts = [{...plan[0],time:''}, {...plan[2],time:'20:10'}];
  assert.deepEqual(matchHours(parts,forecast(wet),day),[null,null]);
  assert.equal(layerAdvice(parts,[null,null]),null);
  assert.equal(layerAdvice([plan[0]],[{...mild,rain:null}]),null);
});
test('ambiguous fall-back hour is not silently assigned to either forecast',()=>{
  const starts = ['2026-11-01T01:00:00-05:00','2026-11-01T01:00:00-06:00'];
  const periods = starts.map(start=>({...mild,start,end:new Date(Date.parse(start)+3600000).toISOString()}));
  assert.deepEqual(matchHours([{...plan[0],time:'01:30'}],{zone:'America/Chicago',periods},new Date(starts[0])),[null]);
});
test('names separate cold and wet hours when one layer covers both',()=>{
  const data = forecast(wet);
  data.periods[0].temp = 44;
  const look = primary(plan,data);
  assert.match(look.reason,/Wear Olive raincoat.*08:30.*44°F/);
  assert.match(look.reason,/80% chance of precipitation.*18:45/);
});
test('an indoor morning followed by a cold evening calls for carrying a layer',()=>{
  const look = primary([{...plan[0],setting:'Indoors'},plan[2]],forecast(wet));
  assert.match(look.reason,/Carry Olive raincoat.*18:45/);
});
