// SCHOLAVERUM's OWNER-SUPPLIED Paddle sandbox IDs, confirmed in chat 2026-12-19.
// These identifiers are non-secret catalog references, not verified payment proof.
// NEVER use these IDs on the live Paddle environment or legacy billing path.
import {FAMILY_PRICE_CENTS,verifiedFamilyCatalogPrice} from './scholark-family-billing.mjs';
import {createFamilySandboxHttp} from './scholark-family-sandbox-http.mjs';
export const FAMILY_SANDBOX_PRICE_IDS=Object.freeze({
  family:'pri_01ma5m0c2qzt000vhhxzffvqtq',
  family_plus:'pri_01ma742zds24a2psye13w8h4kz'
});
const PRODUCTS=Object.freeze({family:'SCHOLAVERUM Family',family_plus:'SCHOLAVERUM Family+'});
const validId=(value,prefix)=>typeof value==='string'&&new RegExp('^'+prefix+'_[a-z0-9]{26}$').test(value);
const error=()=>new Error('FAMILY_SANDBOX_CATALOG_MISMATCH');

// Read-only provider preflight: both prices must be current and map to separate
// active product entities with the exact approved names and SaaS category.
// No transaction, subscription, customer, account data or write is requested.
export async function verifyFamilySandboxCatalog({provider}={}){
  if(provider?.environment!=='sandbox'||typeof provider.getPrice!=='function'||typeof provider.getProduct!=='function')throw error();
  const result={};
  for(const plan of Object.keys(FAMILY_SANDBOX_PRICE_IDS)){
    const priceId=FAMILY_SANDBOX_PRICE_IDS[plan];
    const price=await provider.getPrice(priceId);
    if(!verifiedFamilyCatalogPrice(price,plan,priceId)||!validId(price.product_id,'pro'))throw error();
    const product=await provider.getProduct(price.product_id);
    if(product?.id!==price.product_id||product.name!==PRODUCTS[plan]||product.status!=='active'||product.type!=='standard'||product.tax_category!=='saas')throw error();
    result[plan]=Object.freeze({priceId,productId:product.id,productName:product.name,currency:'USD',monthlyAmountCents:FAMILY_PRICE_CENTS[plan],quantity:1,taxCategory:product.tax_category});
  }
  if(result.family.productId===result.family_plus.productId)throw error();
  return Object.freeze(result);
}

// Staging assembly only; not loaded by or installed on any live service. A trusted
// operator must supply the complete list of individual/legacy SANDBOX SKUs. A
// missing list, collision, disabled flag, production config or catalog mismatch
// cannot be bypassed by passing an arbitrary price map.
export async function createConfiguredFamilySandboxHttp({enabled=false,stagingOrigin,productionOrigins,accountConfig,billingConfig}={}){
  if(enabled!==true)return createFamilySandboxHttp({enabled:false});
  const ids=Object.values(FAMILY_SANDBOX_PRICE_IDS);
  const legacy=billingConfig?.legacyPriceIds;
  if(billingConfig?.environment!=='sandbox'||Object.hasOwn(billingConfig,'priceIds')||!Array.isArray(legacy)||new Set(legacy).size<2||
     !legacy.every(id=>validId(id,'pri')&&!ids.includes(id)))throw error();
  // Construct (but never start) the isolated handler first to verify its
  // environment, origin, authentication and other dependencies before any API calls.
  const handler=createFamilySandboxHttp({enabled:true,stagingOrigin,productionOrigins,accountConfig,billingConfig:{...billingConfig,priceIds:FAMILY_SANDBOX_PRICE_IDS,legacyPriceIds:[...legacy]}});
  await verifyFamilySandboxCatalog({provider:billingConfig.provider});
  return handler;
}
