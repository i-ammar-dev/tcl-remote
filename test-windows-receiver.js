'use strict';

const assert=require('node:assert/strict');
const {startReceiver}=require('./companion/windows/receiver');
class MockWebSocket{constructor(url){this.url=url;this.handlers={};this.sent=[];this.readyState=0;MockWebSocket.last=this;}on(k,fn){this.handlers[k]=fn;}send(x){this.sent.push(JSON.parse(x));}close(){this.closed=true;}}
const calls=[];const robot=new Proxy({}, {get:(_t,n)=>(...args)=>calls.push([n,...args])});
const receiver=startReceiver({WebSocketImpl:MockWebSocket,robot,bridge:'ws://127.0.0.1:8787/ws',sessionId:'session_1234',logger:{error(){}}});
MockWebSocket.last.handlers.open();
assert.deepEqual(MockWebSocket.last.sent[0],{type:'hid:join',sessionId:'session_1234',role:'receiver'});
MockWebSocket.last.handlers.message(Buffer.from(JSON.stringify({type:'hid:event',event:{v:1,type:'keyboard',modifiers:0,keys:[4]}})));
assert.deepEqual(calls,[['keyToggle','a','down']]);
receiver.close();
assert.deepEqual(calls.at(-1),['keyToggle','a','up']);
assert.equal(MockWebSocket.last.closed,true);
assert.throws(()=>startReceiver({WebSocketImpl:MockWebSocket,robot,bridge:'http://bad',sessionId:'short'}));
console.log('Windows receiver tests passed');
