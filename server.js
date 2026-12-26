const http=require('http'),net=require('net'),crypto=require('crypto');
const ID="b66d935c-6c66-4227-ba78-fee490fb8311";
const server=http.createServer((req,res)=>{res.end('ok')});
server.on('upgrade',(req,socket)=>{
 const key=req.headers['sec-websocket-key'];
 const accept=crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
 let remote=null,buf=Buffer.alloc(0),started=false;
 const send=(data)=>{const len=data.length;let h;if(len<126){h=Buffer.from([0x82,len])}else if(len<65536){h=Buffer.alloc(4);h[0]=0x82;h[1]=126;h.writeUInt16BE(len,2)}else{h=Buffer.alloc(10);h[0]=0x82;h[1]=127;h.writeBigUInt64BE(BigInt(len),2)}socket.write(Buffer.concat([h,data]))};
 socket.on('data',async(chunk)=>{
  buf=Buffer.concat([buf,chunk]);
  while(buf.length>=2){
   const len0=buf[1]&0x7f;let off=2;
   if(len0===126){if(buf.length<4)return;off=4}else if(len0===127){if(buf.length<10)return;off=10}
   const len=len0<126?len0:(len0===126?buf.readUInt16BE(2):Number(buf.readBigUInt64BE(2)));
   const mask=buf[1]&0x80;const mOff=off;if(mask)off+=4;
   if(buf.length<off+len)return;
   let payload=buf.slice(off,off+len);
   if(mask){payload=Buffer.from(payload);for(let i=0;i<len;i++)payload[i]^=buf[mOff+(i%4)]}
   buf=buf.slice(off+len);
   if(remote){remote.write(payload);continue}
   try{
    const d=payload;if(d[0]!==0)throw 0;
    const id=[...d.slice(1,17)].map(b=>b.toString(16).padStart(2,'0')).join('');
    const u=id.slice(0,8)+'-'+id.slice(8,12)+'-'+id.slice(12,16)+'-'+id.slice(16,20)+'-'+id.slice(20);
    if(u!==ID)throw 0;
    let o=18+d[17];if(d[o]!==1)throw 0;o++;
    const port=(d[o]<<8)|d[o+1];o+=2;const type=d[o++];let host='';
    if(type===1){host=[...d.slice(o,o+4)].join('.');o+=4}
    else if(type===2){const l=d[o++];host=d.slice(o,o+l).toString();o+=l}
    else if(type===3){const p=[];for(let i=0;i<16;i+=2)p.push(((d[o+i]<<8)|d[o+i+1]).toString(16));host=p.join(':');o+=16}
    else throw 0;
    remote=net.connect(port,host,()=>{send(Buffer.from([0,0]));const rest=d.slice(o);if(rest.length)remote.write(rest)});
    remote.on('data',send);remote.on('error',()=>socket.destroy());remote.on('close',()=>socket.destroy());
   }catch(e){socket.destroy();return}
  }
 });
 socket.on('error',()=>{if(remote)remote.destroy()});
});
server.listen(process.env.PORT||10000);
