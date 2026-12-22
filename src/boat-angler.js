/* Third-person boat crew. The boat frame is in metres, -Z towards the bow.
   Each rigid panel is modelled in its bone's bind frame. Gathering the panels
   into one skinned mesh keeps the character and paddle to one draw per pass. */
function createBoatAngler(T){
  const V=(x,y,z)=>new T.Vector3(x,y,z),up=V(0,1,0);
  const pi=Math.PI,sin=Math.sin,cos=Math.cos;
  const joints=[],bone=name=>{const b=new T.Bone();b.name=name;joints.push(b);return b;};
  const body=bone('Jacket'),head=bone('Hat'),seat=bone('Seat'),shaft=bone('Paddle');
  const arms=[-1,1].map(side=>{const name=side<0?'Left':'Right';return {
    side,upper:bone(name+'Shoulder'),lower:bone(name+'Elbow'),hand:bone(name+'Grip')
  };});
  const pos=[],rgb=[],indices=[],skin=[],weights=[];
  const jacket=0x40545a,navy=0x20333f,coal=0x17202a,web=0x2c3031,leather=0x5f4230;
  const vest=0xbe5327,seam=0x7e351e,trim=0xd8d4ae,skinTone=0xb87f59,hat=0xb79d70;
  // Tapered cross sections. Ring entries give the height, lateral radius,
  // depth, fore/aft offset and ambient occlusion tint. Use the same topology
  // for a turned cuff, soft clothing folds and the brim of the sun hat.
  function loft(joint,color,rows,{x=0,z=0,n=14,shape=1,ripple=0,warp}={}){
    const tint=new T.Color(color).convertSRGBToLinear(),id=joints.indexOf(joint);
    const start=pos.length/3;
    const rounded=v=>Math.sign(v)*Math.pow(Math.abs(v),shape);
    for(let k=0;k<rows.length;k++){
      const [y,w,d=w,dz=0,shade=1]=rows[k];
      for(let j=0;j<n;j++){
        const a=j*2*pi/n,f=1+ripple*(.6*sin(5*a+k)+.4*cos(3*a-k*.5));
        const p=V(x+w*rounded(sin(a))*f,y,z+dz+d*rounded(cos(a))*f);
        if(warp)warp(p,a,k);
        pos.push(p.x,p.y,p.z);
        // Narrow recesses between seams, at the cuffs, and under the hat.
        const occlusion=joint===seat&&p.y<0?.76:joint===head&&p.y<.13?.63:1;
        const t=occlusion*shade*(1+ripple*(sin(a*7+k*2)*2+cos(a*4-k*3)));
        rgb.push(tint.r*t,tint.g*t,tint.b*t);
        skin.push(id,0,0,0);weights.push(1,0,0,0);
        if(k){
          const i=start+(k-1)*n+j,b=start+(k-1)*n+(j+1)%n;
          indices.push(i,b,i+n,b,b+n,i+n);
        }
      }
    }
    const end=start+(rows.length-1)*n;
    for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,end,end+i,end+i+1);
  }
  function pad(joint,c,x,y,z,w,h,d,shape=.7,tilt=0){
    loft(joint,c,[[y-h,w*.78,d*.73,0,.6],[y-h*.65,w,d],[y+h*.65,w,d],[y+h,w*.78,d*.73]],
      {x,z,shape,n:8,warp:p=>{p.x+=(p.y-y)*tilt;}});
  }
  function torso(){
    // Wind shell, separate reinforced hems, storm collar and life jacket.
    loft(body,jacket,[
      [-.034,.166,.136,0,.58],[.012,.193,.147],[.044,.179,.14,0,.68],
      [.061,.19,.155],[.084,.196,.149],[.101,.182,.133,0,.59],
      [.14,.182,.147],[.29,.169,.127],[.419,.205,.141],[.495,.21,.127],
      [.538,.19,.11],[.566,.104,.086]],{ripple:.045,n:20});
    loft(body,navy,[[.492,.133,.111],[.534,.142,.114],[.591,.115,.099],[.606,.117,.095]],
      {ripple:.035,warp:(p,a)=>{p.y+=.025*cos(a);}});
    loft(body,vest,[
      [.111,.169,.135,0,.48],[.132,.198,.161],[.218,.194,.155],
      [.232,.191,.15,0,.76],[.246,.192,.157],[.34,.199,.161],
      [.437,.208,.156],[.496,.191,.141],[.544,.153,.108],[.554,.116,.101,0,.78]
    ],{n:24,shape:.78,ripple:.013});
    for(const side of [-1,1]){
      // Shoulder straps and reflective tape follow the curved PFD back.
      const band={x:side*.116,n:10,shape:.45};
      loft(body,seam,[[.422,.04,.009,.14],[.48,.041,.013,.13],
        [.528,.04,.027,.101],[.566,.043,.072],[.573,.039,.052]],band);
      pad(body,trim,side*.118,.447,.154,.028,.037,.006,.44,-side*.07);
      pad(body,trim,side*.118,.494,.143,.028,.007,.006,.44);
      pad(body,seam,side*.082,.318,.153,.073,.068,.014);
      pad(body,0xc95d29,side*.082,.323,.159,.069,.059,.014);
      pad(body,web,side*.082,.359,.175,.058,.004,.002);
      pad(body,leather,side*.127,.349,.179,.006,.015,.002);
      pad(body,web,side*.141,.321,.167,.006,.017,.003);
      pad(body,0xc4602c,side*.092,.326,-.156,.075,.081,.023);
      pad(body,seam,side*.092,.344,-.18,.061,.006,.004);
      pad(body,web,side*.092,.375,-.169,.065,.006,.004);
    }
    for(const [y,w,d] of [[.181,.203,.166],[.233,.199,.163],[.399,.211,.165]]){
      loft(body,web,[[y-.014,w,d,0,.65],[y-.011,w+.002,d+.002],[y+.013,w,d]],
        {shape:.78,n:22});
      pad(body,coal,0,y,-d,.036,.018,.009);
    }
    pad(body,web,0,.356,-.164,.01,.176,.009);
    pad(body,navy,0,.451,.16,.045,.024,.007);
    pad(body,trim,0,.45,.167,.029,.006,.003);
  }
  function face(){
    loft(head,skinTone,[
      [-.08,.064,.062,.016],[.021,.059,.063,.011],[.041,.062,.083,-.021],
      [.076,.081,.094,-.011],[.115,.084,.108],[.175,.078,.091]
    ]);
    loft(head,0x342a25,[[.051,.066,.045,.054],[.094,.091,.065,.041],
      [.137,.089,.103,.007],[.199,.078,.081]],{ripple:.07});
    loft(head,0x5c4033,[[.017,.03,.022,-.065],[.031,.06,.059,-.049],[.058,.071,.073,-.035],
      [.078,.078,.063,-.031]],{ripple:.08});
    pad(head,skinTone,0,.079,-.105,.014,.02,.019);
    pad(head,0x543029,0,.057,-.11,.025,.004,.004);
    pad(head,coal,0,.111,-.113,.012,.003,.003);
    for(const side of [-1,1]){
      pad(head,skinTone,side*.083,.082,.006,.012,.023,.017);
      pad(head,coal,side*.039,.106,-.099,.038,.019,.011);
      pad(head,web,side*.079,.108,-.039,.006,.006,.059);
    }
    // Drooped canvas brim, stitched edge, tapered crown, vents and band.
    const brim=(p,a)=>{p.y+=.012*sin(2*a)-.014*cos(2*a)+.004*sin(5*a);};
    loft(head,hat,[[.13,.166,.171,0,.42],[.136,.168,.173,0,.56],[.14,.167,.173],[.155,.106,.116]],
      {warp:brim,n:32});
    loft(head,hat,[[.14,.107,.119],[.18,.103,.115],[.216,.096,.112],
      [.234,.088,.102],[.236,.065,.085],[.226,.042,.064,0,.85]],{ripple:.02,n:24});
    loft(head,0x5a573f,[[.151,.108,.121],[.158,.109,.12],[.183,.105,.118]],
      {n:24});
    for(const side of [-1,1]){
      pad(head,leather,side*.103,.17,0,.009,.022,.013);
      for(const z of [-.028,.006])pad(head,web,side*.098,.202,z,.004,.005,.006);
    }
  }
  function sleeves(){
    for(const {side,upper,lower,hand} of arms){
      // The shoulder cap and gusset overlap the elbow throughout the stroke.
      loft(upper,jacket,[[-.068,.041],[-.045,.073],[.012,.083],[.081,.078],
        [.128,.071],[.152,.077],[.17,.069],[.204,.068],[.247,.061],
        [.267,.068],[.291,.063],[.318,.069],[.35,.056],[.369,.033]],
        {ripple:.058,n:14});
      loft(upper,navy,[[.038,.083],[.095,.082],[.106,.075]]);
      loft(upper,trim,[[.092,.082],[.1,.081]]);
      loft(upper,0x35454d,[[.268,.068],[.295,.067],[.321,.068],[.34,.062]],{ripple:.05});
      loft(lower,jacket,[[-.043,.045],[-.015,.064],[.022,.061],[.056,.066],
        [.085,.061],[.128,.061],[.169,.053],[.192,.057],[.217,.048],
        [.235,.053],[.252,.046]],{n:14,ripple:.059});
      loft(lower,navy,[[.234,.051],[.262,.048],[.271,.041],[.306,.033]]);
      loft(lower,web,[[.244,.055],[.262,.052]]);
      pad(hand,coal,0,.008,.006,.044,.037,.037);
      for(let i=-1.5;i<=1.5;i++)pad(hand,0x384046,i*.019,0,-.017,.009,.024,.013);
      pad(hand,leather,-side*.033,-.016,.007,.018,.017,.03);
    }
  }
  function trousers(yacht){
    pad(seat,navy,0,.017,0,.176,.107,.136);
    for(const s of [-1,1]){
      const x=s*.113;
      // Knees ahead of the seat, feet braced on the sole or console step.
      loft(seat,navy,[[0,.087,.101,0,.5],[.056,.102,.108],[.177,.09,.094],
        [.292,.077,.08],[.326,.083,.084],[.369,.076,.084],[.408,.069,.07]],
        {x,shape:.86,ripple:.04,warp:p=>{
          const t=p.y;p.y=p.z+t*(yacht?-.34:.12);p.z=-t;
        }});
      const ankle=yacht?-.651:-.357;
      const knee=yacht?-.135:.049;
      loft(seat,0x36444a,[[ankle,.054],[ankle+.065,.065],[ankle+.091,.057],
        [ankle+.146,.065],[knee-.133,.071],[knee-.068,.064],[knee-.039,.074],[knee,.08],[knee+.061,.057]],
        {x,z:-.386,ripple:.049,warp:p=>{p.z+=(p.y-knee)*(yacht?-.10:.58);}});
      const z=yacht?-.36:-.672;
      loft(seat,web,[[ankle,.055],[ankle+.097,.066],[ankle+.115,.069]],{
        x,z:-.386,warp:p=>{p.z+=(p.y-knee)*(yacht?-.10:.58);}});
      pad(seat,coal,x,ankle,z,.067,.053,.126);
      pad(seat,web,x,ankle-.043,z,.07,.014,.135);
    }
  }
  function paddleWood(paddle){
    // Use the same shaft, blade profiles and dimensions as the first-person
    // paddle. Feather the blade into the water and pick out the laminate.
    const p=V(),id=joints.indexOf(shaft);
    for(const m of paddle.children){
      const {attributes:{position:a},index}=m.geometry,offset=pos.length/3;
      const blade=m.geometry.type==='SphereGeometry';
      const c=new T.Color(blade?0x97572c:0xb07a44).convertSRGBToLinear();
      m.updateMatrix();
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i).applyMatrix4(m.matrix);
        const stripe=blade&&Math.abs(p.z)<.024;
        if(blade)p.applyAxisAngle(V(1,0,0),1.14);
        pos.push(p.x,p.y,p.z);
        const t=stripe?1.72:1;
        rgb.push(c.r*t,c.g*t,c.b*t);
        skin.push(id,0,0,0);weights.push(1,0,0,0);
      }
      for(let i=0;i<index.count;i++)indices.push(offset+index.getX(i));
    }
  }
  // A small mipmapped textile detail map stays fixed in each panel's bind
  // coordinates. Filtering keeps the twill from flickering at chase distance.
  function clothTexture(geometry){
    const n=128,data=new Uint8ClampedArray(n*n*4);
    let seed=879;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      seed=seed*16807%2147483647;
      const a=x*2*pi/n,b=y*2*pi/n,i=(x+y*n)*4;
      const grain=17*sin(32*(a-b))*cos(16*(a+b))+45*(seed/2147483647-.5);
      const folds=13*sin(6*b+2*sin(a*3))+11*cos(7*a+5*b);
      data[i]=data[i+1]=data[i+2]=213+grain+folds;data[i+3]=255;
    }
    const map=new T.DataTexture(new Uint8Array(data.buffer),n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
    map.generateMipmaps=true;map.needsUpdate=true;
    const uv=[];
    for(let i=0;i<pos.length;i+=3)uv.push(4*pos[i]+1.7*pos[i+2],4*pos[i+1]+1.5*pos[i+2]);
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    return map;
  }
  const fill={value:new T.Vector3()};
  let mesh;
  function build(yacht,paddle){
    torso();face();sleeves();trousers(yacht);
    if(!yacht&&paddle)paddleWood(paddle);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skin,4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const map=clothTexture(geometry);
    pos.length=rgb.length=indices.length=skin.length=weights.length=0;
    const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.92,skinning:true});
    material.onBeforeCompile=shader=>{
      shader.uniforms.uCrewSky=fill;
      shader.fragmentShader='uniform vec3 uCrewSky;\n'+shader.fragmentShader.replace(
        '#include <lights_fragment_end>',`#include <lights_fragment_end>
        float skylight=.58+.42*inverseTransformDirection(normal,viewMatrix).y;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*uCrewSky*skylight;`);
    };
    mesh=new T.SkinnedMesh(geometry,material);mesh.name='BoatAngler';
    // Render boots and lower legs before either boat writes its depth mask.
    mesh.frustumCulled=false;mesh.renderOrder=-2;
    mesh.add(...joints);mesh.bind(new T.Skeleton(joints));
    mesh.castShadow=mesh.receiveShadow=true;
  }
  // Two-bone inverse kinematics. The hand is the end effector, never a
  // separately interpolated point. Preserve the pole direction outside the
  // ribs even as the blade crosses the upper side of a stroke.
  const delta=V(),pole=V(),tangent=V();
  function reach({side,upper,lower,hand}){
    const shoulder=upper.position,elbow=lower.position;
    const distance=delta.subVectors(hand.position,shoulder).length();
    delta.normalize();
    pole.set(side*.78,-1,.39);
    pole.addScaledVector(delta,-pole.dot(delta)).normalize();
    const arm=.315,forearm=.329;
    const along=(distance*distance+arm*arm-forearm*forearm)/(2*Math.max(.001,distance));
    elbow.copy(shoulder).addScaledVector(delta,along).addScaledVector(pole,Math.sqrt(Math.max(0,arm*arm-along*along)));
    upper.quaternion.setFromUnitVectors(up,tangent.subVectors(elbow,shoulder).normalize());
    lower.quaternion.setFromUnitVectors(up,tangent.subVectors(hand.position,elbow).normalize());
  }
  let steering=0,sweep=1;
  function update({boat,yacht=false,visible,dt,time,speed=0,turn=0,paddle,phase=0,effort=0,drive=1,day=1,exposure=1}){
    if(!visible){if(mesh)mesh.visible=false;return;}
    if(!mesh)build(yacht,paddle);
    if(mesh.parent!==boat)boat.add(mesh);
    mesh.visible=true;
    fill.value.set(.33+.26*day,.44+.12*day,.63-.12*day).multiplyScalar(.56/Math.max(.15,exposure));
    // A pivot uses a forward stroke on one side and a backing stroke on
    // the other. Ease the sweep across the recovery instead of teleporting.
    const pivot=Math.abs(drive)<.05&&Math.abs(turn)>.035;
    const direction=pivot?Math.tanh(4*sin(phase)*Math.sign(turn)):Math.sign(drive)||1;
    sweep+=(direction-sweep)*(1-Math.exp(-dt*(pivot?18:9)));
    const wave=sin(phase)*effort,push=cos(phase)*effort*sweep;
    const lean=Math.min(1,Math.abs(speed)/(yacht?15:2));
    steering+=(Math.max(-1,Math.min(1,turn/.64))-steering)*(1-Math.exp(-dt*8));
    const helm=boat.userData.stations?.helm;
    // Scout cushion at y=.755 m, wheel centre at (-.192,1.044,.516).
    // While the GLB loads, align the whole pose to the temporary deck.
    const deck=yacht?(helm?.deck??.106)-.106:0;
    if(yacht)seat.position.set(-.135,deck+.858,1.049);
    else seat.position.set(0,.274,-.222);
    body.position.copy(seat.position);
    body.rotation.set(-.115-.067*lean+.013*sin(2.4*time)-.028*push*push,
      yacht?-.12*steering:-.26*push,yacht?-.083*steering:.137*wave,'YXZ');
    head.position.set(0,.561,-.029).applyQuaternion(body.quaternion).add(body.position);
    head.rotation.set(.065+.024*cos(2*time),-.32*steering-.05*push,-.034*steering+.047*wave,'YXZ');
    if(!yacht){
      // Reach the low side just beyond the gunwale. The sweep reverses for
      // backing strokes. The opposite blade clears the water on recovery.
      shaft.position.set(-.232*wave,.69-.041*wave*wave,-.695);
      shaft.rotation.set(0,-.45*push,.614*wave,'YXZ');
    }
    for(const arm of arms){
      const {upper,hand,side}=arm;
      upper.position.set(side*.204,.48,.004).applyQuaternion(body.quaternion).add(body.position);
      if(yacht){
        // Left hand on the tilted wheel rim; right hand around the throttle.
        const angle=2.58-.83*steering;
        if(side<0){
          hand.position.set(-.192+.132*cos(angle),deck+1.044+.101*sin(angle),.516-.09*sin(angle));
          hand.rotation.set(-.73,0,angle-pi*.5,'XYZ');
        }else{
          hand.position.set(.124,deck+1.056,.571);
          hand.rotation.set(0,.14,.12);
        }
      }else{
        hand.position.set(side*.28,0,0).applyQuaternion(shaft.quaternion).add(shaft.position);
        hand.quaternion.copy(shaft.quaternion);
      }
      reach(arm);
    }
  }
  function tip(side,out){
    return out.set(side*1.34,0,0).applyQuaternion(shaft.quaternion).add(shaft.position);
  }
  return {update,tip};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createBoatAngler};
