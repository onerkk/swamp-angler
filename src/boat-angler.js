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
  const jacket=0x3f555e,navy=0x203341,coal=0x131e24,web=0x292c2b,leather=0x5f4230;
  const vest=0xbc4923,seam=0x80311c,trim=0xd8d6ba,skinTone=0xda986c,hat=0xb49a69;
  // Tapered cross sections. Ring entries give the height, lateral radius,
  // depth, fore/aft offset and ambient occlusion tint. Use the same topology
  // for a turned cuff, soft clothing folds and the brim of the sun hat.
  function loft(joint,color,rows,{x=0,z=0,n=12,shape=1,ripple=0,open=false,warp,tone}={}){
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
        let occlusion=1;
        if(joint===seat){
          // Darken the inside of the knees and the upper thigh under the vest.
          const inner=Math.max(0,1-Math.abs(p.x)*9);
          occlusion=(p.y<0?.82:1)*(1-.35*inner)*(p.y>0&&p.z>-.19?.61:1);
        }else if(joint===head){
          occlusion=1-.33*Math.max(0,Math.min(1,(p.y-.063)*14))*(p.y<.144?1:0);
        }
        const t=occlusion*shade*(1+ripple*(sin(a*7+k*2)*2+cos(a*4-k*3)));
        const dye=tone?tone(p,a,k,tint):tint;
        rgb.push(dye.r*t,dye.g*t,dye.b*t);
        skin.push(id,0,0,0);weights.push(1,0,0,0);
        if(k){
          const i=start+(k-1)*n+j,b=start+(k-1)*n+(j+1)%n;
          indices.push(i,b,i+n,b,b+n,i+n);
        }
      }
    }
    if(open)return;
    const end=start+(rows.length-1)*n;
    for(let i=1;i<n-1;i++)indices.push(start,start+i+1,start+i,end,end+i,end+i+1);
  }
  function pad(joint,c,x,y,z,w,h,d,shape=.58,tilt=0,n=6){
    loft(joint,c,[[y-h,w*.78,d*.73,0,.6],[y-h*.65,w,d],[y+h*.65,w,d],[y+h,w*.78,d*.73]],
      {x,z,shape,n,warp:p=>{p.x+=(p.y-y)*tilt;}});
  }
  function torso(){
    // Wind shell, separate reinforced hems, storm collar and life jacket.
    loft(body,jacket,[
      [.032,.173,.146,0,.44],[.055,.18,.145,0,.71],[.065,.169,.139,0,.48],
      [.076,.186,.146],[.099,.167,.139,0,.52],[.119,.179,.137],[.151,.158,.118,0,.61],
      [.312,.148,.114],[.456,.193,.125],[.501,.187,.104],[.539,.137,.088],[.557,.09,.077]],
      {ripple:.032,n:16,shape:.75,warp:(p,a,k)=>{if(k<7)p.y+=.009*sin(3*a+k*.27);}});
    // Neck gaiter and rolled collar sit below the jaw, rising behind the neck.
    loft(body,navy,[[.49,.111,.103],[.54,.124,.103],[.565,.115,.094,0,.44],
      [.581,.105,.093],[.598,.109,.092],[.607,.099,.09]],
      {ripple:.035,warp:(p,a)=>{p.y+=.037*cos(a);}});
    loft(body,vest,[
      [.117,.152,.126,0,.4],[.141,.179,.149],[.213,.179,.143],
      [.23,.173,.14,0,.67],[.25,.18,.145],[.336,.193,.157],
      [.425,.195,.156],[.483,.169,.138],[.532,.142,.112],[.554,.108,.091,0,.73]
    ],{n:20,shape:.77,ripple:.013,warp:(p,a,k)=>{
      // Shape the cut-outs at the neck and under the arms.
      if(k>5)p.y-=Math.pow(Math.max(0,-cos(a)),9)*.02*(k-5);
    }});
    for(const side of [-1,1]){
      const band={x:side*.113,n:8,shape:.4};
      loft(body,seam,[[.418,.038,.01,.139],[.486,.041,.012,.118],
        [.528,.041,.021,.086],[.553,.037,.072],[.566,.032,.046]],band);
      pad(body,trim,side*.115,.45,.145,.025,.034,.007,.45,-side*.07);
      pad(body,trim,side*.115,.492,.127,.024,.006,.007,.45);
      pad(body,seam,side*.078,.312,.15,.069,.06,.014);
      pad(body,0xbc4c23,side*.078,.314,.157,.062,.052,.014);
      pad(body,web,side*.078,.354,.172,.057,.004,.002);
      pad(body,leather,side*.122,.345,.176,.006,.015,.002);
      // Front reflective shoulder tapes curve around the chest onto the shoulders.
      loft(body,seam,[[.403,.041,.013,-.144],[.464,.041,.014,-.126],
        [.522,.039,.02,-.098],[.554,.037,.042,-.041]],band);
      loft(body,trim,[[.418,.025,.004,-.159],[.451,.025,.004,-.149],
        [.484,.025,.004,-.133]],{...band,n:6});
      pad(body,seam,side*.09,.315,-.155,.072,.08,.026);
      pad(body,0xc95324,side*.09,.311,-.163,.069,.067,.026);
      pad(body,web,side*.092,.355,-.19,.061,.006,.004);
      pad(body,trim,side*.133,.345,-.193,.006,.013,.002);
    }
    for(const [y,w,d] of [[.171,.184,.152],[.226,.182,.15],[.397,.2,.164]]){
      loft(body,web,[[y-.014,w,d,0,.56],[y-.011,w+.002,d+.002],[y+.013,w,d]],
        {shape:.77,n:20,open:true});
      pad(body,coal,0,y,-d,.044,.018,.012);
      pad(body,0x536060,0,y,-d-.012,.022,.012,.003,.39);
    }
    loft(body,web,[[.134,.011,.004,-.15],[.228,.01,.005,-.15],[.369,.01,.005,-.165],
      [.42,.01,.005,-.157],[.47,.011,.004,-.133]],{n:6,shape:.5});
    pad(body,navy,0,.453,.156,.041,.021,.006);
    pad(body,trim,0,.452,.164,.025,.005,.003);
  }
  function face(){
    // Continuous cheek, jaw and chin. Keep the stubble in the skin surface
    // so the chin follows the jaw in profile rather than intersecting it.
    const beard=new T.Color(0x694635).convertSRGBToLinear();
    const shade=new T.Color(0x986147).convertSRGBToLinear();
    loft(head,skinTone,[
      [-.076,.062,.056,.012,.62],[-.002,.055,.056,.012,.83],
      [.012,.035,.049,-.057,.54],[.023,.051,.072,-.042],[.039,.065,.085,-.028],
      [.055,.073,.088,-.019],[.074,.078,.094,-.012],[.088,.081,.096,-.008],
      [.108,.081,.09,-.006,.89],[.124,.083,.097,-.004],[.158,.084,.102],
      [.203,.073,.091]
    ],{n:24,warp:(p,a,k)=>{
      if(k>=3&&k<=7)p.y+=.007*(1+cos(a));
      if(k>=5&&k<=9)p.z-=.006*Math.pow(Math.sin(2*a),2);
    },tone:(p,a,k,skin)=>{
      if(k<2)return shade;
      const side=Math.abs(p.x);
      if(k<=3||(k<=4&&side>.015)||(k<=5&&side>.045))return beard;
      return k===4||side>.077?shade:skin;
    }});
    loft(head,0x352922,[[.033,.066,.042,.052],[.068,.09,.057,.049],
      [.128,.09,.088,.022],[.194,.083,.088]],{ripple:.037,n:14});
    // Tapered bridge, tip, mouth and a narrow contrasting moustache.
    loft(head,skinTone,[[.059,.007,.008,-.107,.55],[.065,.016,.012,-.111,.92],
      [.073,.012,.016,-.116],[.097,.009,.008,-.103],[.116,.008,.006,-.098]],{n:8});
    loft(head,0x64392c,[[.04,.009,.003,-.111],[.043,.023,.004,-.112],
      [.046,.018,.004,-.11]],{n:8});
    loft(head,0x704536,[[.046,.021,.006,-.108,.7],[.05,.028,.006,-.108],[.056,.014,.006,-.108]],
      {n:10,warp:p=>{p.y-=.005*Math.abs(p.x)/.028;}});
    for(const side of [-1,1]){
      pad(head,skinTone,side*.084,.081,.003,.012,.025,.015);
      pad(head,0x995e42,side*.093,.082,.003,.003,.013,.009);
      // Wraparound sunglasses. The brighter top edge reflects the sky.
      const lens={x:side*.041,z:-.106,shape:.71,n:8,
        warp:p=>{p.z+=.33*(Math.abs(p.x)-.041);}};
      loft(head,coal,[[.08,.018,.006],[.09,.034,.007],[.112,.039,.008],
        [.117,.034,.006]],lens);
      loft(head,0x477882,[[.084,.016,.004,-.005,.16],[.092,.029,.004,-.008,.22],
        [.106,.034,.005,-.008,.67],[.113,.032,.004,-.006,1.4]],lens);
      pad(head,web,side*.078,.108,-.04,.005,.005,.049);
      pad(head,trim,side*.083,.109,-.07,.002,.002,.008);
    }
    pad(head,coal,0,.105,-.116,.012,.004,.003);
    // A soft brim shading the back of the neck, turned up in front.
    const brim=(p,a)=>{p.y+=.009*sin(2*a)-.017*cos(a)+.003*sin(4*a);};
    loft(head,hat,[[.127,.145,.159,0,.44],[.133,.154,.165,0,.72],
      [.14,.153,.165],[.156,.105,.115]],{warp:brim,n:24});
    loft(head,hat,[[.146,.103,.115],[.182,.101,.114],[.217,.094,.108],
      [.233,.083,.101],[.235,.063,.081],[.225,.042,.062,0,.82]],{ripple:.022,n:20});
    loft(head,0x534836,[[.158,.108,.12],[.161,.109,.119],[.184,.106,.118]],
      {n:20,open:true});
    for(const side of [-1,1]){
      pad(head,leather,side*.103,.17,0,.009,.019,.012);
      for(const z of [-.028,.006])pad(head,web,side*.097,.202,z,.004,.005,.006);
    }
  }
  function sleeves(){
    for(const {side,upper,lower,hand} of arms){
      // The shoulder cap and gusset overlap the elbow throughout the stroke.
      const folds=(p,a,k)=>{p.y+=.013*sin(a*2+k*.62)+.005*sin(a*3-k*.27);};
      loft(upper,jacket,[[-.058,.032],[-.036,.065],[.012,.075],[.079,.066],
        [.126,.07],[.147,.058,.054,0,.59],[.17,.071],[.204,.064],[.238,.057,.051,0,.6],
        [.259,.063],[.28,.057],[.303,.065],[.335,.057],[.363,.039]],
        {ripple:.044,n:12,warp:folds});
      loft(upper,navy,[[.049,.076],[.083,.075],[.108,.072]]);
      loft(upper,trim,[[.089,.076],[.096,.075]],{open:true});
      loft(upper,0x35454d,[[.27,.059],[.293,.067],[.315,.068],[.33,.062]],{ripple:.037});
      loft(lower,jacket,[[-.048,.037],[-.025,.056],[.014,.061],[.051,.063],
        [.086,.053,.053,0,.59],[.112,.062],[.145,.056],[.168,.045,.05,0,.72],
        [.189,.058],[.216,.045],[.233,.05],[.252,.042]],
        {n:12,ripple:.047,warp:folds});
      loft(lower,navy,[[.224,.046],[.249,.047],[.267,.039],[.318,.032]]);
      loft(lower,web,[[.236,.051],[.257,.049]]);
      // Palm above the shaft. Gloved fingers curl down the outer side,
      // leaving the heel of the hand and thumb behind the shaft.
      pad(hand,coal,0,.017,.009,.048,.025,.035);
      for(let i=-1.5;i<=1.5;i++){
        const dy=.004*(i*side+.5);
        loft(hand,0x313a3d,[[-.021+dy,.008,.008,-.011],[-.014+dy,.009,.009,-.022],
          [.012,.009,.009,-.027],[.024,.01,.013,-.018]],{x:i*.02,n:6});
      }
      pad(hand,leather,-side*.034,-.01,.013,.015,.019,.023,.69,side*.42);
      pad(hand,web,0,.04,.008,.032,.004,.017);
    }
  }
  function trousers(yacht){
    pad(seat,navy,0,.011,0,.161,yacht?.114:.107,.127,.7,0,10);
    for(const s of [-1,1]){
      const x=s*.113;
      // Splay the knees slightly and keep the boots planted.
      const spread=yacht?.006:.042;
      loft(seat,navy,[[0,.086,.096,0,.45],[.052,.096,.102],[.17,.085,.087],
        [.254,.077,.075],[.276,.069,.071,0,.6],[.295,.077,.079],
        [.325,.081,.083],[.346,.073,.074,0,.65],[.37,.075,.078],[.407,.069,.069]],
        {x,shape:.9,ripple:.043,warp:(p,a,k)=>{
          const t=p.y;p.y=p.z+t*(yacht?-.42:.12);p.z=-t;
          p.x+=s*((spread+.024)*t/.407-.024);
          if(k>2&&k<8)p.z+=.013*sin(a+k*.51);
        }});
      // The sole is 60 mm below the ankle. Match the surveyed deck
      // (.106 m) and sole boards (-.183 m) relative to each seat pivot.
      const ankle=yacht?-.692:-.397;
      const knee=yacht?-.17:.049;
      const shin=p=>{p.z+=(p.y-knee)*(yacht?-.10:.52);p.x+=s*spread*(p.y-ankle)/(knee-ankle);};
      loft(seat,navy,[[ankle,.052],[ankle+.071,.068],[ankle+.117,.053,.052,0,.46],
        [ankle+.146,.066],[ankle+.178,.058],[knee-.133,.071],[knee-.078,.063,.063,0,.54],
        [knee-.056,.074],[knee-.028,.065,.062,0,.57],[knee,.079],[knee+.041,.067],[knee+.07,.051]],
        {x,z:-.386,ripple:.041,warp:(p,a,k)=>{
          if(k<8)p.y+=.013*sin(2*a-k*.34);
          shin(p);
        }});
      const z=yacht?-.36:-.672;
      loft(seat,web,[[ankle,.055],[ankle+.075,.064],[ankle+.096,.07],[ankle+.101,.068]],
        {x,z:-.386,warp:shin});
      loft(seat,coal,[[ankle-.043,.066,.133],[ankle+.011,.068,.128],
        [ankle+.027,.064,.114,.009],[ankle+.066,.058,.065,.045]],
        {x,z,n:10,shape:.72});
      pad(seat,web,x,ankle-.045,z,.07,.015,.136,.61,0,10);
    }
  }
  function paddleWood(paddle){
    // Use the same shaft, blade profiles and dimensions as the first-person
    // paddle. Feather the blade into the water and pick out the laminate.
    const p=V(),axis=V(1,0,0),id=joints.indexOf(shaft);
    for(const m of paddle.children){
      const {attributes:{position:a},index}=m.geometry,offset=pos.length/3;
      const blade=m.geometry.type==='SphereGeometry';
      const c=new T.Color(blade?0x97572c:0x9b683b).convertSRGBToLinear();
      m.updateMatrix();
      for(let i=0;i<a.count;i++){
        p.fromBufferAttribute(a,i).applyMatrix4(m.matrix);
        const u=Math.abs(p.x);
        let t=.96+.08*sin(180*p.z+24*p.x);
        if(blade){
          // Laminate, darker end grain and a broad tip tapering into the throat.
          const span=Math.abs(p.z);
          const width=Math.max(-1,Math.min(1,(u-1.22)/.24));
          t*=u>1.431?.36:span<.014?1.76:span>.06?.61:1;
          p.z*=1+width*.39;
          p.applyAxisAngle(axis,1.19);
        }
        pos.push(p.x,p.y,p.z);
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
      const folds=19*sin(5*b+2*sin(a*3))+13*cos(6*a+4*b);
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
  let mesh,bodiless=false;
  // Once the real protagonist is loaded he sits here himself (src/angler.js)
  // and only the paddle is still drawn. The pose below keeps driving both.
  function drop(){if(!mesh)return;mesh.parent?.remove(mesh);mesh.geometry.dispose();mesh.material.map?.dispose();mesh.material.dispose();mesh.skeleton.dispose();mesh=null;}
  function build(yacht,paddle){
    if(!bodiless){torso();face();sleeves();trousers(yacht);}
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
  const pose={boat:null,on:false,deck:0,seat:seat.position,body:body.rotation,head:head.rotation,shaft,left:arms[0].hand,right:arms[1].hand};
  function update({boat,yacht=false,visible,dt,time,speed=0,turn=0,paddle,phase=0,effort=0,drive=1,day=1,exposure=1,crew=false}){
    pose.boat=boat;pose.on=!!visible;
    if(!visible){if(mesh)mesh.visible=false;return;}
    if(crew!==bodiless){bodiless=crew;drop();}
    if(!mesh&&!(crew&&yacht))build(yacht,paddle);
    if(mesh){if(mesh.parent!==boat)boat.add(mesh);mesh.visible=true;}
    fill.value.set(.33+.26*day,.44+.12*day,.63-.12*day).multiplyScalar(.56/Math.max(.15,exposure));
    // A pivot uses a forward stroke on one side and a backing stroke on
    // the other. Ease the sweep across the recovery instead of teleporting.
    const pivot=Math.abs(drive)<.05&&Math.abs(turn)>.035;
    const direction=pivot?Math.tanh(4*sin(phase)*Math.sign(turn)):Math.sign(drive)||1;
    sweep+=(direction-sweep)*(1-Math.exp(-dt*(pivot?18:9)));
    // Quicker catch, slightly longer pull. Ease down to a low, relaxed
    // two-handed carry when drifting rather than holding the paddle aloft.
    const stroke=sin(phase);
    const wave=stroke*(1.18-.18*stroke*stroke)*effort,push=cos(phase)*effort*sweep;
    const rest=yacht?0:(1-effort)*(1-effort);
    const lean=Math.min(1,Math.abs(speed)/(yacht?15:2));
    steering+=(Math.max(-1,Math.min(1,turn/.64))-steering)*(1-Math.exp(-dt*8));
    const helm=boat.userData.stations?.helm;
    // Scout cushion at y=.755 m, wheel centre at (-.192,1.044,.516).
    // While the GLB loads, align the whole pose to the temporary deck.
    const deck=yacht?(helm?.deck??.106)-.106:0;
    pose.deck=deck;
    if(yacht)seat.position.set(-.135,deck+.858,1.049);
    else seat.position.set(0,.274,-.222);
    body.position.copy(seat.position);
    const breath=sin(time*1.95);
    body.position.y+=.004*breath;
    body.rotation.set(-.089-.07*lean+.013*breath-.04*push*push,
      yacht?-.12*steering:-.28*push-.036*rest*sin(time*.87),yacht?-.083*steering:.156*wave-.02*rest,'YXZ');
    head.position.set(0,.586,-.031).applyQuaternion(body.quaternion).add(body.position);
    const glance=(.17*rest+.048)*(sin(time*.72)+.34*cos(time*1.57));
    head.rotation.set(.066+.025*cos(time*1.45)-.053*rest,-.39*steering-.084*push+glance,
      -.04*steering+.055*wave+.024*rest*sin(time*1.8),'YXZ');
    if(!yacht){
      // Reach the low side just beyond the gunwale. The sweep reverses for
      // backing strokes. The opposite blade clears the water on recovery.
      shaft.position.set(-.286*wave*(1-.23*push*push)+.018*rest,.694-.042*wave*wave-.231*rest+.004*breath,
        -.688+.11*rest+(crew?.10:0));   // the real character has shorter arms than the old figure
      shaft.rotation.set(.22*wave-.41*rest,-.45*push-.045*rest,.611*wave+.022*rest,'YZX');
    }
    for(const arm of arms){
      const {upper,hand,side}=arm;
      upper.position.set(side*.195,.482,.004).applyQuaternion(body.quaternion).add(body.position);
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
    return out.set(side*1.43,0,0).applyQuaternion(shaft.quaternion).add(shaft.position);
  }
  return {update,tip,pose};
}
if(typeof module!=='undefined'&&module.exports)module.exports={createBoatAngler};
