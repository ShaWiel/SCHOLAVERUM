// Manual operator-only, read-only Paddle sandbox preflight. Never run automatically
// in CI and never supply the secret on the command line or commit it to Git.
import {createPaddleSandboxProvider} from '../scholark-family-paddle-sandbox.mjs';
import {verifyFamilySandboxCatalog} from '../scholark-family-sandbox-catalog.mjs';
try{
  const provider=createPaddleSandboxProvider({apiKey:process.env.FAMILY_PADDLE_SANDBOX_API_KEY});
  const checked=await verifyFamilySandboxCatalog({provider});
  console.log(JSON.stringify({ok:true,environment:'sandbox',catalog:checked},null,2));
}catch{
  console.error('Paddle sandbox read-only catalog verification did not pass. Check the separate sandbox credential, price/product read permissions, exact products/prices, quantity and SaaS category. No payment was created.');
  process.exitCode=1;
}
