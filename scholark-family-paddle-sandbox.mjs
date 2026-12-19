// Real HTTP boundary for Paddle SANDBOX only, not initialized or mounted by the app.
// No environment auto-discovery, no live URL, no dynamic endpoint, no retries.
const BASE='https://sandbox-api.paddle.com';
const KEY=/^pdl_sdbx_apikey_[A-Za-z0-9_-]{30,200}$/;
const id=(v,p)=>typeof v==='string'&&new RegExp('^'+p+'_[a-z0-9]{26}$').test(v);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const error=()=>new Error('FAMILY_SANDBOX_PROVIDER_UNAVAILABLE');
async function boundedJson(response){
  if(!response.ok||!response.body||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')??''))throw error();
  const reader=response.body.getReader(), chunks=[];let total=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>1024*1024){await reader.cancel();throw error();}chunks.push(Buffer.from(value));}
    return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
  }finally{reader.releaseLock();}
}
export function createPaddleSandboxProvider({apiKey,fetchImpl=globalThis.fetch}={}){
  if(typeof apiKey!=='string'||!KEY.test(apiKey)||typeof fetchImpl!=='function')throw new TypeError('separate Paddle sandbox API key required');
  async function request(method,path,body){
    try{
      const response=await fetchImpl(BASE+path,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+apiKey,'Paddle-Version':'1',Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
      const result=await boundedJson(response);
      if(!result?.data||Array.isArray(result.data)||typeof result.data!=='object')throw error();
      return result.data;
    }catch{throw error();} // never return credentials, upstream body or request details
  }
  function entity(path,prefix,value){
    if(!id(value,prefix))throw error();
    return request('GET','/'+path+'/'+value);
  }
  return Object.freeze({environment:'sandbox',
    getPrice:value=>entity('prices','pri',value),
    getProduct:value=>entity('products','pro',value),
    getTransaction:value=>entity('transactions','txn',value),
    getSubscription:value=>entity('subscriptions','sub',value),
    getAdjustment:value=>entity('adjustments','adj',value),
    createTransaction(input){
      const price=input?.items?.[0]?.price_id,custom=input?.custom_data;
      if(!Array.isArray(input?.items)||input.items.length!==1||input.items[0].quantity!==1||!id(price,'pri')||input.collection_mode!=='automatic'||input.currency_code!=='USD'||!UUID.test(custom?.scholaverum_family_intent_id??'')||custom?.scholaverum_purchase_type!=='family')throw error();
      // Reconstruct a fixed body: no arbitrary customer/checkout URL/discount,
      // legacy identity, or user-provided checkout attributes.
      return request('POST','/transactions',{items:[{price_id:price,quantity:1}],collection_mode:'automatic',currency_code:'USD',custom_data:{scholaverum_family_intent_id:custom.scholaverum_family_intent_id,scholaverum_purchase_type:'family'}});
    }
  });
}
