// Manual operator-only, read-only Paddle sandbox preflight. Never run automatically
// in CI and never supply the secret on the command line or commit it to Git.
import {createPaddleSandboxProvider} from '../scholark-family-paddle-sandbox.mjs';
import {INDIVIDUAL_SANDBOX_PRICE_IDS,verifyFamilySandboxCatalog} from '../scholark-family-sandbox-catalog.mjs';
try{
  const provider=createPaddleSandboxProvider({apiKey:process.env.FAMILY_PADDLE_SANDBOX_API_KEY});
  // Explicit full list when other individual prices exist. Default checks the
  // two owner-reported IDs only, without claiming that they exhaust the catalog.
  const declared=process.env.FAMILY_PADDLE_SANDBOX_LEGACY_PRICE_IDS;
  const legacyPriceIds=declared===undefined?Object.values(INDIVIDUAL_SANDBOX_PRICE_IDS):declared.split(',').map(id=>id.trim());
  const checked=await verifyFamilySandboxCatalog({provider,legacyPriceIds});
  console.log(JSON.stringify({ok:true,environment:'sandbox',catalog:checked},null,2));
}catch{
  console.error('Paddle sandbox read-only catalog verification did not pass. Check the separate sandbox credential, price/product read permissions, exact Family/individual product mappings, declared legacy IDs, Family quantity and SaaS category. No payment was created.');
  process.exitCode=1;
}
