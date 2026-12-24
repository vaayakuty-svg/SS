// where players appear in a match -> public/spots.bin.json: [x, z]. Reads ground.bin, solid.bin
const fs=require('fs'),P=__dirname+(fs.existsSync(__dirname+'/public')?'/':'/../'),g=fs.readFileSync(P+'public/ground.bin'),b=fs.readFileSync(P+'public/solid.bin');let s=7;const rnd=()=>(s=(s*48271)%2147483647)/2147483647;
const at=(x,z)=>{const i=Math.floor((x+10)*20),j=Math.floor((10-z)*20);if(i<0||j<0||i>399||j>399)return-1e5;const n=j*400+i;return b[n>>3]>>(n&7)&1?-1e5:g.readInt16LE(n*2)};
const good=(x,z)=>{const h=at(x,z);for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const q=at(x+i*.05,z+j*.05);if(q<-32000||q>650||Math.abs(q-h)>110)return false}return true};
const L=[];for(let t=0;t<60000&&L.length<90;t++){const x=rnd()*17-8.5,z=rnd()*13-4.5;if(good(x,z)&&!L.some(p=>Math.hypot(p[0]-x,p[1]-z)<.7))L.push([+x.toFixed(2),+z.toFixed(2)])}
fs.writeFileSync(P+'src/spots.json',JSON.stringify(L));console.log(L.length,'places');
