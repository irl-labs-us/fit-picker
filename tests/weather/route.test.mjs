import test from 'node:test';
import assert from 'node:assert/strict';
import { weatherRoute } from '../../src/weather-route.mjs';

function route(options = {}) {
  return weatherRoute({
    req:{method:'GET', headers:{origin:'https://fits.example'}}, path:'/closet/weather/settings',
    user:{uid:'fictional-id',access:'fictional',csrf:'fixture'}, origin:'https://fits.example',
    api:async (path, method, access) => {
      assert.match(path,/account_id=eq\.fictional-id/);
      assert.equal(method,'GET');
      assert.equal(access,'fictional');
      return Response.json([{city:'Chicago, IL',mode:null}]);
    },
    formFields:async()=>new URLSearchParams({csrf:'fixture',id:'1714000'}),
    reply:(status,body)=>({status,body}), ...options
  });
}
test('existing saved city remains usable without a locationMode field', async()=>{
  assert.deepEqual(JSON.parse((await route()).body),{mode:'city',city:'Chicago, IL'});
});
test('off and signed-out users cannot initiate provider lookup', async()=>{
  const post = {req:{method:'POST',headers:{origin:'https://fits.example'}}, path:'/closet/weather/forecast'};
  assert.equal((await route({...post,api:async()=>Response.json([])})).status,403);
  assert.equal((await route({...post,user:null})).status,401);
});
test('a different request origin cannot initiate city selection', async()=>{
  assert.equal((await route({req:{method:'POST',headers:{origin:'https://other.example'}},path:'/closet/weather/cities'})).status,403);
});
