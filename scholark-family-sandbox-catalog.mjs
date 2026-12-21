// SCHOLAVERUM Paddle sandbox IDs, checked in the signed-in dashboard 2026-12-19.
// These identifiers are non-secret catalog references, not verified payment proof.
// NEVER use these IDs on the live Paddle environment or legacy billing path.
import {FAMILY_PRICE_CENTS,verifiedFamilyCatalogPrice} from './scholark-family-billing.mjs';
import {createFamilySandboxHttp} from './scholark-family-sandbox-http.mjs';
export const FAMILY_SANDBOX_PRICE_IDS=Object.freeze({
  family:'pri_01ma5m0c2qzt000vhhxzffvqtq',
  family_plus:'pri_01ma742zds24a2psye13w8h4kz'
});
export const INDIVIDUAL_SANDBOX_PRICE_IDS=Object.freeze({
  plus:'pri_01kztpnmng8crxtnxkw9ec61gt',
  pro:'pri_01kztpraax49g4prj6h1cm265b'
});
export const FAMILY_SANDBOX_PRODUCT_IDS=Object.freeze({
  family:'pro_01ma5kcc3vm6s57ky0w06mqhfp',
  family_plus:'pro_01ma73zb9f3jgx74mvtxgk1r0a'
});
export const INDIVIDUAL_SANDBOX_PRODUCT_IDS=Object.freeze({
  plus:'pro_01kztpa8xx2dvj3dhtd6tpjzyf',
  pro:'pro_01kztpd0b3swh77a5vt9ma5vf5'
});
const INDIVIDUAL_PRODUCTS=Object.freeze({plus:'SCHOLAVERUM Plus',pro:'SCHOLAVERUM PRO'});
const PRODUCTS=Object.freeze({family:'SCHOLAVERUM Family',family_plus:'SCHOLAVERUM Family+'});
const validId=(value,prefix)=>typeof value==='string'&&new RegExp('^'+prefix+'_[a-z0-9]{26}$').test(value);
const error=()=>new Error('FAMILY_SANDBOX_CATALOG_MISMATCH');
const knownLegacy=Object.values(INDIVIDUAL_SANDBOX_PRICE_IDS);
function validatedLegacy(legacy){
  if(!Array.isArray(legacy)||new Set(legacy).size!==legacy.length||
     !knownLegacy.every(id=>legacy.includes(id))||
     !legacy.every(id=>validId(id,'pri')&&!Object.values(FAMILY_SANDBOX_PRICE_IDS).includes(id)))throw error();
  return [...legacy];
}

// Read-only provider preflight: Family prices must be current and map to separate
// active products with the approved IDs, names and SaaS category. Known individual
// IDs must map to their exact distinct product IDs and names, not any Family product. Additional
// operator-supplied legacy IDs may be historical, but cannot share a Family product.
// No transaction, subscription, customer, account data or write is requested.
export async function verifyFamilySandboxCatalog({provider,legacyPriceIds=knownLegacy}={}){
  if(provider?.environment!=='sandbox'||typeof provider.getPrice!=='function'||typeof provider.getProduct!=='function')throw error();
  const legacy=validatedLegacy(legacyPriceIds);
  const result={};
  for(const plan of Object.keys(FAMILY_SANDBOX_PRICE_IDS)){
    const priceId=FAMILY_SANDBOX_PRICE_IDS[plan];
    const price=await provider.getPrice(priceId);
    if(!verifiedFamilyCatalogPrice(price,plan,priceId)||price.product_id!==FAMILY_SANDBOX_PRODUCT_IDS[plan])throw error();
    const product=await provider.getProduct(price.product_id);
    if(product?.id!==price.product_id||product.name!==PRODUCTS[plan]||product.status!=='active'||product.type!=='standard'||product.tax_category!=='saas')throw error();
    result[plan]=Object.freeze({priceId,productId:product.id,productName:product.name,currency:'USD',monthlyAmountCents:FAMILY_PRICE_CENTS[plan],quantity:1,taxCategory:product.tax_category});
  }
  if(result.family.productId===result.family_plus.productId)throw error();
  const excluded=[];
  for(const priceId of legacy){
    const price=await provider.getPrice(priceId);
    if(price?.id!==priceId||!validId(price.product_id,'pro')||
       [result.family.productId,result.family_plus.productId].includes(price.product_id))throw error();
    const product=await provider.getProduct(price.product_id);
    const plan=Object.keys(INDIVIDUAL_SANDBOX_PRICE_IDS).find(key=>INDIVIDUAL_SANDBOX_PRICE_IDS[key]===priceId);
    if(product?.id!==price.product_id||typeof product.name!=='string'||!product.name.trim()||
       Object.values(PRODUCTS).some(name=>name.toLowerCase()===product.name.trim().toLowerCase())||
       (plan&&(product.name!==INDIVIDUAL_PRODUCTS[plan]||product.id!==INDIVIDUAL_SANDBOX_PRODUCT_IDS[plan])))throw error();
    excluded.push(Object.freeze({priceId,productId:product.id,productName:product.name}));
  }
  if(new Set(excluded.filter(item=>knownLegacy.includes(item.priceId)).map(item=>item.productId)).size!==knownLegacy.length)throw error();
  return Object.freeze({...result,excludedIndividualPrices:Object.freeze(excluded)});
}

// Staging assembly only; not loaded by or installed on any live service. A trusted
// operator must supply the complete list of individual/legacy SANDBOX SKUs. A
// missing list, collision, disabled flag, production config or catalog mismatch
// cannot be bypassed by passing an arbitrary price map.
export async function createConfiguredFamilySandboxHttp({enabled=false,stagingOrigin,productionOrigins,accountConfig,billingConfig}={}){
  if(enabled!==true)return createFamilySandboxHttp({enabled:false});
  if(billingConfig?.environment!=='sandbox'||Object.hasOwn(billingConfig,'priceIds'))throw error();
  const legacy=validatedLegacy(billingConfig.legacyPriceIds);
  const provider=billingConfig.provider;
  if(provider?.environment!=='sandbox'||typeof provider.getPrice!=='function')throw error();
  // Recheck the pinned Family product identity on every catalog read used by
  // checkout and paid proof, not only on staging startup. Do not alter the
  // existing generic test contract or the live/individual provider.
  const guardedProvider=Object.freeze({...provider,async getPrice(id){
    const plan=Object.keys(FAMILY_SANDBOX_PRICE_IDS).find(key=>FAMILY_SANDBOX_PRICE_IDS[key]===id);
    const price=await provider.getPrice(id);
    if(plan&&price?.product_id!==FAMILY_SANDBOX_PRODUCT_IDS[plan])throw error();
    return price;
  }});
  // Construct (but never start) the isolated handler first to verify its
  // environment, origin, authentication and other dependencies before any API calls.
  const handler=createFamilySandboxHttp({enabled:true,stagingOrigin,productionOrigins,accountConfig,billingConfig:{...billingConfig,provider:guardedProvider,priceIds:FAMILY_SANDBOX_PRICE_IDS,legacyPriceIds:[...legacy]}});
  await verifyFamilySandboxCatalog({provider,legacyPriceIds:legacy});
  return handler;
}
