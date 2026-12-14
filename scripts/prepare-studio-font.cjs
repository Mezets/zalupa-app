// Download the open-source font and its license from Google Fonts at build time.
const fs=require('node:fs');const path=require('node:path');
const dir=path.join(__dirname,'..','src','fonts');
const base='https://raw.githubusercontent.com/google/fonts/main/ofl/delagothicone/';
async function main(){
 fs.mkdirSync(dir,{recursive:true});
 const font=path.join(dir,'DelaGothicOne-Regular.ttf'),license=path.join(dir,'Dela-OFL.txt');
 if(fs.existsSync(font)&&fs.existsSync(license))return;
 const download=async name=>{const r=await fetch(base+name,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('HTTP '+r.status);return Buffer.from(await r.arrayBuffer());};
 const [bytes,ofl]=await Promise.all([download('DelaGothicOne-Regular.ttf'),download('OFL.txt')]);
 if(bytes.length<10000||bytes.readUInt32BE(0)!==0x00010000||!ofl.toString().includes('SIL OPEN FONT LICENSE'))throw Error('Invalid font or license');
 fs.writeFileSync(font,bytes);fs.writeFileSync(license,ofl);console.log('Dela Gothic One: OK');
}
main().catch(e=>console.warn('Dela Gothic One unavailable; using system font. '+e.message));
