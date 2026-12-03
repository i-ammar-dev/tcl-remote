'use strict';

const { createInputAdapter } = require('./input-adapter');

function startReceiver({ WebSocketImpl, robot, bridge, sessionId, logger = console }) {
  if (!/^wss?:\/\//.test(bridge) || !/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) throw new TypeError('Invalid bridge URL or session id');
  const input=createInputAdapter(robot), socket=new WebSocketImpl(bridge);
  socket.on('open',()=>socket.send(JSON.stringify({type:'hid:join',sessionId,role:'receiver'})));
  socket.on('message',(raw)=>{let m;try{m=JSON.parse(raw.toString());}catch{return;}if(m.type==='hid:event'){try{input.apply(m.event);}catch(e){logger.error('Rejected HID event:',e.message);}}else if(m.type==='error')logger.error('Bridge:',m.message);});
  socket.on('error',(e)=>logger.error('Bridge connection:',e.message));
  return { socket, close(){input.releaseAll();socket.close();} };
}

if (require.main === module) {
  const [bridge='',sessionId='']=process.argv.slice(2);
  if(!/^wss?:\/\//.test(bridge)||!/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)){console.error('Usage: node receiver.js ws://bridge-host:8787/ws SESSION_ID');process.exit(2);}
  const WebSocket=require('ws'),robot=require('robotjs');
  const receiver=startReceiver({WebSocketImpl:WebSocket,robot,bridge,sessionId});
  for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{receiver.close();process.exit(0);});
  console.log('Connected as Wi-Fi HID receiver. Keep this window open; Ctrl+C exits.');
}

module.exports={startReceiver};
