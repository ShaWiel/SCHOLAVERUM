// LOCAL DISPOSABLE TEST TRANSPORT ONLY. No production or network DB connection.
// PostgreSQL 17 psql \bind uses the extended query protocol. Encode every
// fixture argument into a safe ASCII marker so no user text becomes a psql
// metacommand, SQL literal, process argument, or shell command.
const signature=/^SELECT scholaverum_family\.[a-z_]+\((?:\$\d+::(?:uuid\[\]|int\[\]|uuid|text|boolean|integer|int|jsonb|timestamptz)(?:,|(?=\)))?)*\) AS result$/;
const param=/\$(\d+)::(uuid\[\]|int\[\]|uuid|text|boolean|integer|int|jsonb|timestamptz)/g;
function encode(v){
  if(v===null)return 'n';
  if(Array.isArray(v)){
    if(!v.every(x=>typeof x==='string'&&!/[\x00-\x1f]/.test(x)||Number.isSafeInteger(x)))throw Error('invalid test array');
    v='{'+v.map(x=>'"'+String(x).replaceAll('\\','\\\\').replaceAll('"','\\"')+'"').join(',')+'}';
  }else if(typeof v!=='string'&&typeof v!=='boolean'&&!Number.isSafeInteger(v))throw Error('invalid test parameter');
  if(String(v).includes('\u0000'))throw Error('invalid test parameter');
  return 'v'+Buffer.from(String(v),'utf8').toString('base64');
}
export function buildStageQuery(sql,args){
  if(typeof sql!=='string'||!signature.test(sql)||!Array.isArray(args)||args.length<1||args.length>15)throw Error('invalid fixture query');
  let seen=0;
  const prepared=sql.replace(param,(_,n,type)=>{
    if(Number(n)!==++seen)throw Error('invalid fixture parameter order');
    const p='$'+n+'::text';
    return "(CASE WHEN "+p+"='n' THEN NULL ELSE pg_catalog.convert_from(pg_catalog.decode(pg_catalog.substr("+p+",2),'base64'),'UTF8') END)::"+type;
  });
  if(seen!==args.length)throw Error('fixture argument mismatch');
  const values=args.map(encode);
  if(values.some(x=>!/^n$|^v[A-Za-z0-9+/=]*$/.test(x)))throw Error('invalid fixture encoding');
  return "SET ROLE service_role;\nSET statement_timeout='10s';\nSELECT COALESCE(to_jsonb(result),'null'::jsonb)::text FROM ("+prepared+") AS stage_result\n\\bind "+values.map(x=>"'"+x+"'").join(' ')+"\n\\g\n";
}
