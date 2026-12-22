#!/usr/bin/env python3
"""Compile and render the production water shaders using EGL/Mesa without a browser.
Requires libEGL, numpy and Pillow. Run from the repository root.
Use --output-dir to retain the temporal comparison frames.
"""
import subprocess,tempfile,argparse,os
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
args=argparse.ArgumentParser();args.add_argument('--output-dir');args=args.parse_args()
root=Path(__file__).resolve().parents[1];os.chdir(root)
temporary=tempfile.TemporaryDirectory();output=Path(args.output_dir or temporary.name);output.mkdir(parents=True,exist_ok=True)
import water_egl as gl
import ctypes as C,json
f=gl.fn
shaderSource=gl.source
cfg=json.loads(subprocess.check_output(['node','tests/export-water-shaders.cjs'],cwd=root))
assert gl.check('far water vertex',0x8B31,cfg['farVS'])
assert gl.check('far water fragment',0x8B30,cfg['farFS'])

def es3(code,vertex=False):
 prefix='#version 300 es\n#define texture2D texture\n'
 prefix+=('#define attribute in\n#define varying out\n' if vertex else '#define varying in\nout highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n')
 return prefix+code.replace('#extension GL_OES_standard_derivatives : enable\n','')
for name,key,vertex in [('near vertex','vs',True),('near fragment','fs',False),('far vertex','farVS',True),('far fragment','farFS',False)]:
 assert gl.check('WebGL 1 '+name,0x8B31 if vertex else 0x8B30,cfg[key])
 converted=es3(cfg[key],vertex)
 assert gl.check('WebGL 2 '+name,0x8B31 if vertex else 0x8B30,converted)
 if key in ('vs','fs'):cfg[key]=converted

def shader(kind,code):
 s=gl.create(kind);p=C.c_char_p(code.encode());shaderSource(s,1,C.byref(p),None);gl.compile(s);ok=C.c_int();gl.get(s,0x8B81,C.byref(ok));assert ok.value;return s
createProgram=f('glCreateProgram',C.c_uint,[]);attach=f('glAttachShader',None,[C.c_uint,C.c_uint]);link=f('glLinkProgram',None,[C.c_uint]);use=f('glUseProgram',None,[C.c_uint]);program=createProgram();attach(program,shader(0x8B31,cfg['vs']));attach(program,shader(0x8B30,cfg['fs']));link(program);use(program)
loc=f('glGetUniformLocation',C.c_int,[C.c_uint,C.c_char_p]);u1=f('glUniform1f',None,[C.c_int,C.c_float]);u2=f('glUniform2f',None,[C.c_int,C.c_float,C.c_float]);u3=f('glUniform3f',None,[C.c_int,C.c_float,C.c_float,C.c_float]);ui=f('glUniform1i',None,[C.c_int,C.c_int]);um=f('glUniformMatrix4fv',None,[C.c_int,C.c_int,C.c_ubyte,C.c_void_p])
def uniform(name,v):
 l=loc(program,name.encode())
 if l<0:return
 if isinstance(v,(list,tuple)):
  if len(v)==2:u2(l,*v)
  elif len(v)==3:u3(l,*v)
  else:a=np.array(v,dtype=np.float32);um(l,1,0,a.ctypes.data)
 else:u1(l,v)
for name,v in {'modelMatrix':cfg['model'],'viewMatrix':cfg['view'],'projectionMatrix':cfg['projection'],'cameraPosition':[0,1.4,0],'uEye':[0,1.4,0],'uPhoto':1,'uExpo':1,'uSunDir':[.5,.7,-.5],'uLightCol':[1.5,1.3,1.05],'uSunVis':1,'uHorizon':[.45,.55,.65],'uZenith':[.15,.25,.5],'uWind':[.95,.31,.25],'uWave':1,'uDetail':1,'uYaw':.25,'uNightDeep':.05,'uFogCol':[.45,.53,.6],'uFogDen':.001,'uDeep':[.012,.03,.025],'uScatter':[.028,.07,.06],'uSeaCol':[.008,.065,.115]}.items():uniform(name,v)
buffer=f('glGenBuffers',None,[C.c_int,C.POINTER(C.c_uint)]);bind=f('glBindBuffer',None,[C.c_uint,C.c_uint]);data=f('glBufferData',None,[C.c_uint,C.c_ssize_t,C.c_void_p,C.c_uint]);va=f('glGetAttribLocation',C.c_int,[C.c_uint,C.c_char_p]);enable=f('glEnableVertexAttribArray',None,[C.c_uint]);attrib=f('glVertexAttribPointer',None,[C.c_uint,C.c_int,C.c_uint,C.c_ubyte,C.c_int,C.c_void_p]);ids=(C.c_uint*2)();buffer(2,ids)
p=np.array(cfg['position'],np.float32);ix=np.array(cfg['index'],np.uint32);bind(0x8892,ids[0]);data(0x8892,p.nbytes,p.ctypes.data,0x88E4);at=va(program,b'position');enable(at);attrib(at,3,0x1406,0,0,None);bind(0x8893,ids[1]);data(0x8893,ix.nbytes,ix.ctypes.data,0x88E4)
gentex=f('glGenTextures',None,[C.c_int,C.POINTER(C.c_uint)]);activetex=f('glActiveTexture',None,[C.c_uint]);bindtex=f('glBindTexture',None,[C.c_uint,C.c_uint]);texImage=f('glTexImage2D',None,[C.c_uint,C.c_int,C.c_int,C.c_int,C.c_int,C.c_int,C.c_uint,C.c_uint,C.c_void_p]);param=f('glTexParameteri',None,[C.c_uint,C.c_uint,C.c_int]);tex=(C.c_uint*5)();gentex(5,tex)
def texture(unit,file):
 im=Image.open(file).convert('RGBA') if file else Image.new('RGBA',(16,4),(255,255,255,255));im.thumbnail((2048,1024));im=im.transpose(Image.Transpose.FLIP_TOP_BOTTOM);a=np.array(im);activetex(0x84C0+unit);bindtex(0x0DE1,tex[unit]);texImage(0x0DE1,0,0x1908,im.width,im.height,0,0x1908,0x1401,a.ctypes.data)
 for key,v in [(0x2801,0x2601),(0x2800,0x2601),(0x2802,0x2901),(0x2803,0x812F)]:param(0x0DE1,key,v)
for n,unit in [('uBandA',0),('uBandB',0),('uFullA',1),('uFullB',1),('uCoveField',2),('uLakeBed',3),('uSubmerged',4)]:ui(loc(program,n.encode()),unit)
viewport=f('glViewport',None,[C.c_int]*4);clearColor=f('glClearColor',None,[C.c_float]*4);clear=f('glClear',None,[C.c_uint]);draw=f('glDrawElements',None,[C.c_uint,C.c_int,C.c_uint,C.c_void_p]);read=f('glReadPixels',None,[C.c_int,C.c_int,C.c_int,C.c_int,C.c_uint,C.c_uint,C.c_void_p]);finish=f('glFinish',None,[]);viewport(0,0,512,384)
texture(3,'models/home/clean_pebbles_Diffuse.jpg')
# Match the camera aspect and render the production displacement and fragment shaders.
for sea in [False,True]:
 uniform('uSea',float(sea));uniform('uWind',[.95,.31,.667 if sea else .25]);pre='sea' if sea else 'env';texture(0,pre+'_day_band.jpg');texture(1,pre+'_day_full.jpg');texture(2,None);frames=[]
 for t in [0,.6,1.2]:
  uniform('uTime',t);clearColor(.16,.2,.24,1);clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish();a=np.zeros((384,512,4),np.uint8);read(0,0,512,384,0x1908,0x1401,a.ctypes.data);a=np.flipud(a);frames.append(a);Image.fromarray(a).save(output/('water-'+('sea' if sea else 'lake')+'-'+str(t)+'.png'))
 delta=np.abs(frames[0][220:,:,:3].astype(float)-frames[1][220:,:,:3]).mean();print(('sea' if sea else 'lake'),'animated mean RGB difference',round(float(delta),3));assert delta>1,'surface did not visibly animate'

# Heavy rain must compile/render at both budgets, while moving waves remain visible.
for detail in [0,1]:
 uniform('uDetail',detail);uniform('uRain',.85)
 for sea in [0,1]:
  uniform('uSea',sea);frames=[]
  for t in [.6,1.2]:
   uniform('uTime',t);clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish();a=np.zeros((384,512,4),np.uint8);read(0,0,512,384,0x1908,0x1401,a.ctypes.data);frames.append(a.copy())
  delta=np.abs(frames[0][:164,:,:3].astype(float)-frames[1][:164,:,:3]).mean();print('rain detail',detail,'sea',sea,'wave difference',round(float(delta),3));assert delta>.5
uniform('uRain',0);uniform('uDetail',1)

# Regression: fish in the transmission target must affect the actual water pixels.
mask=Image.new('RGBA',(512,384),(0,0,0,0));pen=ImageDraw.Draw(mask);pen.ellipse((210,270,300,310),fill=(110,75,35,220));pen.polygon([(215,290),(192,270),(192,310)],fill=(100,65,30,210));mask.save(output/'submerged-test-fish.png')
for detail in [0,1]:
 uniform('uDetail',detail)
 texture(4,output/'submerged-test-fish.png');uniform('uSea',0);uniform('uSubmergedSize',[512,384]);frames=[]
 for enabled in [0,1]:
  uniform('uSubmergedOn',enabled);clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish();a=np.zeros((384,512,4),np.uint8);read(0,0,512,384,0x1908,0x1401,a.ctypes.data);frames.append(np.flipud(a).copy())
 delta=np.abs(frames[1][270:311,192:301,:3].astype(float)-frames[0][270:311,192:301,:3]).mean();print('transmitted fish mean RGB difference',round(float(delta),3));assert delta>3,'water still covers submerged fish'
 Image.fromarray(frames[1]).save(output/'visible-transmitted-fish.png')

# Compare a fixed view with and without the same physical impact. A generic
# time delta would still pass if a low-end shader omitted all fishing feedback.
u4=f('glUniform4f',None,[C.c_int,C.c_float,C.c_float,C.c_float,C.c_float])
uniform('uSubmergedOn',0)
uniform('uTime',.6)
u4(loc(program,b'uRip[0]'),0,-3.7,.49,.85)
for sea in [0,1]:
 pre='sea' if sea else 'env'
 texture(0,pre+'_day_band.jpg');texture(1,pre+'_day_full.jpg')
 uniform('uSea',sea)
 for detail in [0,1]:
  uniform('uDetail',detail);frames=[]
  for count in [0,1]:
   uniform('uRipCount',count);clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish()
   a=np.zeros((384,512,4),np.uint8);read(0,0,512,384,0x1908,0x1401,a.ctypes.data)
   frames.append(np.flipud(a).copy())
  delta=np.abs(frames[1][:,:,:3].astype(float)-frames[0][:,:,:3]).max(axis=2)
  active=int(np.sum(delta>4))
  print('impact sea',sea,'detail',detail,'changed pixels',active)
  assert active>80 and np.max(delta[:,:90])==0,'missing or nonlocal impact'
  Image.fromarray(frames[1]).save(output/f'impact-{sea}-{detail}.png')

# Vertex displacement on both the foam batch and curved boat wake.
effects=json.loads(subprocess.check_output(['node','-e',"""
const T=global.THREE=require('./vendor/three.min.js');
const {waterWaveGLSL,createWakeRings}=require('./src/water.js');
global.waterWaveGLSL=waterWaveGLSL;
const W={U:{uWind:{value:new T.Vector3()},uTime:{value:0},uSea:{value:1}},scene:new T.Scene()};
createWakeRings(W,T,28);
require('./src/wake.js').createBoatWake(W);
process.stdout.write(JSON.stringify([0,1,4,5].map(i=>{
 const m=W.scene.children[i].material;return [m.vertexShader,m.fragmentShader];
})));
"""],cwd=root))
for name,pair in zip(['rings','bow','spray','waterline'],effects):
 for index,code in enumerate(pair):
  vertex=index==0
  kind=0x8B31 if vertex else 0x8B30
  prefix='precision highp float;'
  if vertex:prefix+='attribute vec3 position;uniform mat4 modelMatrix,projectionMatrix,viewMatrix;uniform vec3 cameraPosition;'
  assert gl.check(name,kind,prefix+code)
  assert gl.check('WebGL2 '+name,kind,es3(prefix+code,vertex))
# Far casts on small screens must still register as a short distant disturbance.
texture(0,'env_day_band.jpg');texture(1,'env_day_full.jpg')
uniform('uSea',0)
u4(loc(program,b'uRip[0]'),0,-20,.55,.7)
for detail in [0,1]:
 uniform('uDetail',detail);frames=[]
 for count in [0,1]:
  uniform('uRipCount',count);clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish()
  a=np.zeros((384,512,4),np.uint8);read(0,0,512,384,0x1908,0x1401,a.ctypes.data)
  frames.append(np.flipud(a).copy())
 delta=np.abs(frames[1][:,:,:3].astype(float)-frames[0][:,:,:3]).max(axis=2)
 active=int(np.sum(delta>4))
 print('20m impact detail',detail,'changed pixels',active)
 assert active>3 and np.max(delta[:,:170])==0,'distant cast was filtered away'

# Bright noon sand should remain distinguishable from pelagic water. Low sun
# reduces the transmitted light instead of leaving a luminous caustic grid.
texture(0,'sea_day_band.jpg');texture(1,'sea_day_full.jpg')
texture(3,'models/home/coral_gravel_Diffuse.jpg')
uniform('uSea',1);uniform('uRain',0);uniform('uRipCount',0);uniform('uPhotoPhase',[0,1,0])
uniform('uWind',[.95,.31,.19]);uniform('uTime',1.5)
for detail in [0,1]:
 uniform('uDetail',detail)
 samples={}
 for kind,reef,light,sun in [('offshore',0,1,[.37,.75,-.55]),('reef',1,1,[.37,.75,-.55]),('dusk',1,.7,[.64,.086,-.76])]:
  uniform('uReef',reef);uniform('uLightK',light);uniform('uSunDir',sun);uniform('uSunDisk',sun)
  uniform('uSeaCol',[.02,.30,.40] if reef else [.008,.065,.115])
  clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish()
  frame=np.zeros((384,512,4),np.uint8);read(0,0,512,384,0x1908,0x1401,frame.ctypes.data)
  samples[kind]=np.flipud(frame)[260:,:,:3].astype(float)
 near=samples['reef'];deep=samples['offshore'];dusk=samples['dusk']
 print('reef RGB, offshore RGB, low sun RGB',detail,*[np.round(x.mean(axis=(0,1)),2) for x in (near,deep,dusk)])
 assert np.mean(near[:,:,1]-deep[:,:,1])>3,'reef lost its shallow shelf'
 assert np.mean(near-dusk)>3,'low sun no longer attenuates the sea floor'
 assert np.percentile(near[:,:,1],99)<180,'caustic highlights returned to near-white'

# Night on the fallen-timber lake, looking past the boat at bearing 250°.
# Move both the grid and camera so the footprint is inside the moon tide.
yaw=np.deg2rad(-250)
cy,sy=np.cos(yaw),np.sin(yaw)
boat_x,boat_z=-27.,-22.
pose=np.array([[cy,0,sy,boat_x+4*sy],[0,1,0,0],[-sy,0,cy,boat_z+4*cy],[0,0,0,1]])
view=np.array(cfg['view']).reshape((4,4),order='F')@np.linalg.inv(pose)
eye=(pose@np.array([0,1.4,0,1]))[:3].tolist()
uniform('modelMatrix',pose.T.ravel().tolist());uniform('viewMatrix',view.T.ravel().tolist())
uniform('cameraPosition',eye);uniform('uEye',eye)
uniform('uMoonDir',[-sy*.92,.392,-cy*.92]);uniform('uMoonK',.7)
uniform('uSunVis',0);uniform('uNight',1);uniform('uLightK',.135);uniform('uReef',0)
uniform('uHorizon',[.009,.018,.03]);uniform('uZenith',[.002,.004,.01])
uniform('uLightCol',[.11,.124,.17]);uniform('uFogCol',[.003,.006,.012])
boat_loc=loc(program,b'uBoat')
assert boat_loc>=0 and loc(program,b'uMoonTide')>=0,'missing boat mask or moon tide uniform'
clearColor(.25,.125,.375,0) # discarded pixels keep zero alpha and a distinct RGB sentinel

def tide_frame(strength,boat=False):
 uniform('uMoonTide',strength)
 u4(boat_loc,boat_x,boat_z,yaw,float(boat))
 clear(0x4000);draw(0x0004,len(ix),0x1405,None);finish()
 frame=np.zeros((384,512,4),np.uint8)
 read(0,0,512,384,0x1908,0x1401,frame.ctypes.data)
 return frame

for sea in [0,1]:
 pre='sea' if sea else 'env'
 texture(0,pre+'_night_band.jpg');texture(1,pre+'_night_full.jpg')
 texture(3,'models/home/'+('coral_gravel' if sea else 'clean_pebbles')+'_Diffuse.jpg')
 uniform('uSea',sea);uniform('uPhotoPhase',[1-sea,0,1])
 for detail in [0,1]:
  uniform('uDetail',detail)
  dark=tide_frame(0);lit=tide_frame(.55)
  water=dark[:,:,3]==255
  assert water.sum()>10000,'moon tide test did not draw water'
  if sea:
   assert np.array_equal(dark,lit),'lake moon tide leaked into the ocean'
   print('moon tide ocean detail',detail,'unchanged')
   continue
  masked_dark=tide_frame(0,True);masked_lit=tide_frame(.55,True)
  # Derive the actual rasterized cockpit boundary from the baseline discard,
  # independent of wave height or the projected shape of the hull.
  cabin=water & (masked_dark[:,:,3]==0)
  brighter=(lit[:,:,:3].astype(np.int16)-dark[:,:,:3]).max(axis=2)>2
  assert cabin.sum()>200,'boat mask no longer discards cockpit pixels'
  assert (brighter & cabin).sum()>20,'fixture missed the tide beneath the boat'
  assert np.array_equal(masked_dark[cabin],masked_lit[cabin]),'moon tide painted over the cockpit'
  outside=water & ~cabin
  assert (brighter & outside).sum()>100,'moon tide not visible on exposed lake water'
  assert np.array_equal(masked_lit[outside],lit[outside]),'boat masked moon tide outside its footprint'
  print('moon tide lake detail',detail,'brighter pixels',int((brighter & outside).sum()),'protected cockpit pixels',int(cabin.sum()))

# Top-down five-metre crop aligned to the canoe. In the old elliptical
# cut-out, the black boat bottom extended 17 cm in front of the actual
# submerged bow. Cover both the dry cabin and the water in front of it.
uniform('uSea',0)
uniform('viewMatrix',np.linalg.inv(pose).T.ravel().tolist())
overhead=np.array([[.5,0,0,0],[0,0,-.4,-1.6],[0,-.025,0,0],[0,0,0,1]])
uniform('projectionMatrix',overhead.T.ravel().tolist())
for detail in [0,1]:
 uniform('uDetail',detail)
 frame=tide_frame(.55,True)
 assert np.all(frame[185:199,242:270,3]==0),'water through canoe bench'
 assert np.all(frame[353:364,252:260,3]==255),'water cut out beyond the canoe bow'
 print('canoe bench protected and bow water continuous',detail)

# The bank field can tint shallow water, never punch holes in it. Use a
# deliberately abrupt depth change underneath the entire rendered footprint.
cove_loc=loc(program,b'uCoveUV')
assert cove_loc>=0 and loc(program,b'uCoveField')>=0
uniform('uNight',0);uniform('uLightK',1);uniform('uSunVis',1)
uniform('uPhotoPhase',[1,1,0])
texture(0,'env_day_band.jpg');texture(1,'env_day_full.jpg')
field=np.zeros((4,4,4),np.uint8)
field[:,:,:]=[0,0,125,255]
field[:,2:,:]=[120,255,100,255]
activetex(0x84C2);bindtex(0x0DE1,tex[2])
texImage(0x0DE1,0,0x1908,4,4,0,0x1908,0x1401,field.ctypes.data)
for detail in [0,1]:
 uniform('uDetail',detail)
 for sea in [0,1]:
  uniform('uSea',sea)
  u4(cove_loc,0.,0.,0.,0.)
  reference=tide_frame(0)
  u4(cove_loc,4-boat_x,4-boat_z,.125,.125)
  bank=tide_frame(0)
  assert np.array_equal(reference[:,:,3],bank[:,:,3]),'shore clipped out part of the water'
  delta=(np.abs(reference[:,:,:3].astype(np.int16)-bank[:,:,:3])>2).any(axis=2)
  if sea:assert not delta.any(),'cove appeared in the ocean'
  else:assert delta.sum()>900,'nearshore shading missing'
  print('bank coverage preserved, detail',detail,'sea',sea,'tinted pixels',delta.sum())
