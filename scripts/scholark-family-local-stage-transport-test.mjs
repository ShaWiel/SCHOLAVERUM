import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStageQuery} from './scholark-family-local-stage-transport.mjs';
test('local staging transport binds typed values, including null, without inserting raw fixture data into SQL',()=>{
  const input="'); DROP TABLE auth.users; --\n\\! whoami\n🌱";
  const query=buildStageQuery('SELECT scholaverum_family.add_space_item($1::uuid,$2::uuid,$3::text,$4::text,$5::text,$6::timestamptz,$7::boolean) AS result',['a','b','note','title',input,null,true]);
  assert.match(query,/SET ROLE service_role;/);
  assert.match(query,/\(CASE WHEN \$5::text='n'/);
  assert.doesNotMatch(query,/DROP TABLE|whoami|🌱/);
  const values=query.split('\n').find(line=>line.startsWith('\\bind ')).match(/'([^']*)'/g).map(v=>v.slice(1,-1));
  assert.equal(Buffer.from(values[4].slice(1),'base64').toString(),input);
  assert.equal(values[5],'n');
  assert.equal(Buffer.from(values[6].slice(1),'base64').toString(),'true');
});
test('rejects arbitrary SQL, wrong namespace, unexpected types, missing and invalid binding parameters',()=>{
  for(const sql of ['SELECT * FROM auth.users','SELECT pg_catalog.pg_sleep($1::int) AS result','SELECT scholaverum_family.read_dashboard($1::uuid); SELECT 1 AS result','SELECT scholaverum_family.read_dashboard($2::uuid) AS result','SELECT scholaverum_family.read_dashboard($1::regclass) AS result'])assert.throws(()=>buildStageQuery(sql,['a']));
  for(const args of [[],['a','b'],[{}],['bad\0value']])assert.throws(()=>buildStageQuery('SELECT scholaverum_family.read_dashboard($1::uuid) AS result',args));
});
