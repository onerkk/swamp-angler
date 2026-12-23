/* Run separately with gltf-validator installed in NODE_PATH. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {validateBytes}=require('gltf-validator');
const root=path.join(__dirname,'..');
const files=vm.runInNewContext(fs.readFileSync(path.join(root,'src/m.js'),'utf8')+';Object.values(RFISH).map(c=>c[0])');
async function main(){
  const warnings={};
  let errors=0;
  for(const file of files){
    const bytes=fs.readFileSync(path.join(root,'models',file+'.glb'));
    const {issues}=await validateBytes(new Uint8Array(bytes),{maxIssues:10000});
    errors+=issues.numErrors;
    for(const msg of issues.messages){
      if(msg.severity===0)console.error(file,msg.code,msg.pointer,msg.message);
      if(msg.severity===1)warnings[msg.code]=(warnings[msg.code]||0)+1;
    }
  }
  console.log({models:files.length,errors,warnings});
  if(errors) process.exitCode=1;
}
main().catch(err=>{ console.error(err); process.exitCode=1; });
