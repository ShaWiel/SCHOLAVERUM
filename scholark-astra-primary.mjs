import http from 'node:http';
import {engineHealth} from './scholark-astra.mjs';
const previousEmit=http.Server.prototype.emit;
http.Server.prototype.emit=function(type,...args){
  if(type==='request'){
    const [req,res]=args;
    if(req.method==='GET'&&req.url?.split('?')[0]==='/api/ai/health'){
      res.writeHead(200,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
      res.end(JSON.stringify(engineHealth()));
      return true;
    }
  }
  return previousEmit.call(this,type,...args);
};
