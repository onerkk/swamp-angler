// In the bundled r128, setProgram does not re-check toneMapping when a
// material moves between two sRGB targets. Switching the renderer flag can
// silently leave a mesh using the shader from its last reflection. Keep one
// program, and use the existing per-draw exposure uniform. Negative exposure
// is reserved for untonemapped capture. This preserves the sRGB transfer
// function in all three targets without duplicating materials or shaders.
function installCaptureExposure(T){
 const chunk=T.ShaderChunk.tonemapping_fragment;
 if(chunk.includes('toneMappingExposure >= 0.0'))return;
 T.ShaderChunk.tonemapping_fragment=[
   '#if defined( TONE_MAPPING )',
   'if (toneMappingExposure >= 0.0) {',
   chunk,
   '}',
   '#endif'
 ].join('\n');
}
/* Single beauty pass. Expensive screen-space ray marching has been removed. */
function radianceReflector(m){return !!(m&&(m.isMeshStandardMaterial||m.isMeshPhysicalMaterial)&&(!m.transparent||m.opacity>.85)&&(m.roughness<.32||m.metalness>.45||m.clearcoat>.6||(m.userData&&m.userData.screenReflection)));}
function createSceneRadiance(T,R,prepare=()=>{}){
 const status={supported:false,active:false,technique:'disabled',reason:'removed for frame stability'};
 function render(scene,camera){prepare(scene);const env=scene.environment;
  try{if(typeof window!=='undefined'){window.__rayTracingState=status;if(window.__effectBudget?.environment===false)scene.environment=null;}R.render(scene,camera);}
  finally{scene.environment=env;}
 }
 return{render,status,release(){},dispose(){}};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createSceneRadiance,radianceReflector,installCaptureExposure};
