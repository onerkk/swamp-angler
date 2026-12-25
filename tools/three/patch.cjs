/* 把 three.js r128 改成「著色器在背景編譯、貼圖分批上傳」，產生 vendor/three.min.js。
   用法：npm pack three@0.128.0 解開後
     node tools/three/patch.cjs <package/build/three.js> <輸出.js>
     npx terser <輸出.js> -c -m --comments '/^!|@license/' -o vendor/three.min.js

   原版 r128 每遇到一支新著色器就停下整個遊戲等它編好（手機約 50～100 ms 一支，全遊戲兩百多支）。
   改法：送出編譯後先不等；還沒好的物件這一格先不畫，好了自然出現。黑幕後面會等到全部好才拉開。

   renderer.asyncShaders     只在允許「這一格先不畫」的畫面開著（主畫面、倒影、水下、手持）。
                             一次性的烘焙（環境貼圖、縮圖、標本）一定要關，否則會烘出缺東西的圖。
   renderer.beginBudget(n,b) 每一格開始時呼叫：最多新編 n 支、最多上傳 b 位元組的新貼圖。
   renderer.pendingDraws     這一格因為還沒準備好而沒畫的物件數；0 才算到齊。
   renderer.primeScene(n)    下一次畫主畫面時，順便把鏡頭外的物件也準備起來（每格看 n 個），轉頭才不會卡。
   renderer.primeLeft        鏡頭外還沒準備好的物件數（-1＝還沒看完一輪）；換地點時先 primeReset() */
const fs=require('fs');let s=fs.readFileSync(process.argv[2],'utf8');
function put(a,b,n=1){const k=s.split(a).length-1;if(k!==n)throw new Error('找到 '+k+' 處：'+a.slice(0,90));s=s.split(a).join(b);}

// 共用額度
put("	function WebGLTextures(_gl, extensions, state, properties, capabilities, utils, info) {",
"	const _budget = { lazy: false, programs: Infinity, bytes: Infinity, pending: 0 };\n\n	function WebGLTextures(_gl, extensions, state, properties, capabilities, utils, info) {");
// 晚到的貼圖：額度用完就先維持原樣，下一格再傳
put(`				} else {
					uploadTexture(textureProperties, texture, slot);
					return;
				}
			}

			state.activeTexture(_gl.TEXTURE0 + slot);
			state.bindTexture(_gl.TEXTURE_2D, textureProperties.__webglTexture);`,
`				} else if (_budget.lazy === false || texture.isDataTexture || textureProperties.__webglInit !== undefined || _budget.bytes > 0) {
					if (_budget.lazy === true && textureProperties.__webglInit === undefined) _budget.bytes -= (image.width || 1) * (image.height || 1) * 5.3;
					uploadTexture(textureProperties, texture, slot);
					return;
				} else {
					_budget.pending++;
				}
			}

			state.activeTexture(_gl.TEXTURE0 + slot);
			state.bindTexture(_gl.TEXTURE_2D, textureProperties.__webglTexture);`);

// 送出編譯後不查結果；等真的好了才讀，順便在那時回報錯誤
put("checkShaderErrors: true","checkShaderErrors: false");
put(`		let cachedUniforms;

		this.getUniforms = function () {
			if (cachedUniforms === undefined) {`,
`		let cachedUniforms;
		let ready = false;
		const parallel = renderer.extensions.has('KHR_parallel_shader_compile');

		// 沒有平行編譯功能的裝置：放一個路標，顯示晶片做完路標前的工作（包含這支編譯）才算好，一樣不必停下來等
		let mark = parallel === false && gl.fenceSync !== undefined ? gl.fenceSync(0x9117, 0) : null;

		this.isReady = function () {
			if (ready === false) {
				if (parallel === true) ready = gl.getProgramParameter(program, 0x91B1) === true;
				else if (mark === null) ready = true;
				else if (gl.getSyncParameter(mark, 0x9114) === 0x9119) {
					ready = true;
					gl.deleteSync(mark);
					mark = null;
				}
			}
			return ready;
		};

		this.getUniforms = function () {
			if (cachedUniforms === undefined) {
				if (renderer.debug.checkShaderErrors === false && gl.getProgramParameter(program, gl.LINK_STATUS) === false) console.error('THREE.WebGLProgram: shader error: ', parameters.shaderName, gl.getProgramInfoLog(program));`);

put("		this.renderBufferDirect = function (camera, scene, geometry, material, object, group) {\n			if (scene === null) scene = _emptyScene;",
`		this.asyncShaders = false;
		this.pendingDraws = 0;
		this.primeLeft = 0;
		let _primeStep = 0, _primeList = [], _primeAt = 0, _primeMiss = 0;

		this.beginBudget = function (programs, bytes) {
			_this.pendingDraws = _budget.pending;
			_budget.pending = 0;
			_budget.programs = programs;
			_budget.bytes = Math.min(bytes, (_budget.bytes === Infinity ? 0 : _budget.bytes) + bytes); // 傳了一張大圖，接下來幾格就歇著
		};

		this.primeScene = function (count) {
			_primeStep = count;
		};

		// 換地點：重新看一輪
		this.primeReset = function () {
			_primeList = []; _primeAt = 0; _primeMiss = 0; _this.primeLeft = -1;
		};

		const TEXTURE_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'lightMap', 'bumpMap', 'displacementMap', 'specularMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'gradientMap', 'matcap'];

		function primeTexture(texture) {
			if (!texture || texture.isTexture !== true || texture.version === 0 || texture.isCubeTexture || texture.isDataTexture || texture.isDataTexture2DArray || texture.isDataTexture3D || texture.isVideoTexture) return true;
			const p = properties.get(texture), image = texture.image;
			if (p.__webglInit !== undefined || p.__version === texture.version || !image || image.complete === false) return true;
			if (_budget.bytes <= 0) return false;
			textures.setTexture2D(texture, 0);
			return true;
		}

		// 第一次出現的材質：貼圖沒傳完就先不畫，免得一格傳一整組
		function primeTextures(material, materialProperties) {
			let ok = true;
			for (let i = 0; i < TEXTURE_KEYS.length; i++) if (material[TEXTURE_KEYS[i]] && primeTexture(material[TEXTURE_KEYS[i]]) === false) ok = false;
			const u = materialProperties.uniforms;
			if (u) for (const k in u) if (u[k] && u[k].value && u[k].value.isTexture === true && primeTexture(u[k].value) === false) ok = false;
			if (ok === true) materialProperties.primed = true;
			return ok;
		}

		function primeObject(object, scene) {
			const list = Array.isArray(object.material) ? object.material : [object.material];
			let ok = true;
			for (let i = 0; i < list.length; i++) {
				const material = list[i];
				if (!material || material.visible === false) continue;
				const p = properties.get(material);
				if (p.primed === true && p.currentProgram !== undefined) continue;
				if (p.currentProgram === undefined) {
					if (getProgram(material, scene, object, true) === null) { ok = false; continue; }
					p.__version = material.version;
				}
				if (primeTextures(material, p) === false) ok = false;
			}
			if (ok === true && object.geometry && object.geometry.isBufferGeometry) objects.update(object);
			return ok;
		}

		// 鏡頭外的東西：每格往前看一小段，看完一輪回報還差幾個
		function primeHidden(scene, camera) {
			if (_primeAt >= _primeList.length) {
				if (_primeList.length > 0) _this.primeLeft = _primeMiss;
				_primeList = []; _primeAt = 0; _primeMiss = 0;
				scene.traverseVisible(function (o) {
					if ((o.isMesh || o.isLine || o.isPoints || o.isSprite) && o.material && o.layers.test(camera.layers)) _primeList.push(o);
				});
			}
			const end = Math.min(_primeList.length, _primeAt + _primeStep);
			while (_primeAt < end) if (primeObject(_primeList[_primeAt++], scene) === false) _primeMiss++;
			_primeStep = 0;
		}

		this.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
			// scene 是 null 代表正在畫陰影
			const lazy = _this.asyncShaders === true && (scene === null || camera.isPerspectiveCamera === true);
			if (lazy === true && scene === null) _budget.shadow = true;
			if (scene === null) scene = _emptyScene;`);
put(`			const program = setProgram(camera, scene, material, object);
			state.setMaterial(material, frontFaceCW); //
`,`			const program = setProgram(camera, scene, material, object, lazy);
			if (program === null) return;
			state.setMaterial(material, frontFaceCW); //
`);
put("							getProgram(material2, scene, object);","							getProgram(material2, scene, object, _this.asyncShaders);");
put("						getProgram(material, scene, object);\n					}\n				}\n			});","						getProgram(material, scene, object, _this.asyncShaders);\n					}\n				}\n			});");

put(`		function getProgram(material, scene, object) {
			if (scene.isScene !== true) scene = _emptyScene; // scene could be a Mesh, Line, Points, ...

			const materialProperties = properties.get(material);`,
`		function getProgram(material, scene, object, lazy) {
			if (scene.isScene !== true) scene = _emptyScene; // scene could be a Mesh, Line, Points, ...

			const materialProperties = properties.get(material);
			if (lazy === true) {
				const w = materialProperties.waiting;
				if (w !== undefined && w.program !== undefined && w.isReady() === false) return null;
				if (_budget.programs <= 0 && w === undefined && materialProperties.currentProgram === undefined) return null;
			}`);
put(`			} else {
				parameters.uniforms = programCache.getUniforms(material);
				material.onBuild(parameters, _this);
				material.onBeforeCompile(parameters, _this);
				program = programCache.acquireProgram(parameters, programCacheKey);
				programs.set(programCacheKey, program);
				materialProperties.uniforms = parameters.uniforms;
			}
`,`			} else {
				parameters.uniforms = programCache.getUniforms(material);
				material.onBuild(parameters, _this);
				material.onBeforeCompile(parameters, _this);
				const known = programCache.programs.length;
				program = programCache.acquireProgram(parameters, programCacheKey);
				if (programCache.programs.length !== known) _budget.programs--;
				programs.set(programCacheKey, program);
				if (lazy === true) {
					// 編好之前沿用舊的一套，編好才換上
					if (materialProperties.nextUniforms === undefined) materialProperties.nextUniforms = new Map();
					materialProperties.nextUniforms.set(programCacheKey, parameters.uniforms);
				} else {
					materialProperties.uniforms = parameters.uniforms;
				}
			}

			if (lazy === true && program.isReady() === false) {
				materialProperties.waiting = program;
				return null;
			}

			materialProperties.waiting = undefined;
			if (materialProperties.nextUniforms !== undefined && materialProperties.nextUniforms.has(programCacheKey)) {
				materialProperties.uniforms = materialProperties.nextUniforms.get(programCacheKey);
				materialProperties.nextUniforms.delete(programCacheKey);
			}
`);
put("		function setProgram(camera, scene, material, object) {","		function setProgram(camera, scene, material, object, lazy) {");
put(`			if (needsProgramChange === true) {
				program = getProgram(material, scene, object);
			}
`,`			if (needsProgramChange === true) {
				const next = getProgram(material, scene, object, lazy);

				if (next === null) {
					_budget.pending++;
					materialProperties.__version = undefined; // 下一格再問一次
					// 同樣是（或不是）成批物件時，編好之前先用舊的畫；開燈、換天氣時整片場景才不會閃一下
					if (program === undefined || materialProperties.instancing !== (object.isInstancedMesh === true) || materialProperties.vertexAlphas !== vertexAlphas) return null;
				} else {
					program = next;
				}
			}

			if (lazy === true && materialProperties.primed !== true && primeTextures(material, materialProperties) === false) {
				_budget.pending++;
				return null;
			}
`);
// 早退檢查會先改掉環境、霧的紀錄；沿用舊程式那一格仍要指向同一套數值，所以只在真的換上時更新
put("				const program = setProgram(camera, scene, material, object);\n				state.setMaterial(material);","				const program = setProgram(camera, scene, material, object, false);\n				state.setMaterial(material);");
put("			shadowMap.render(shadowsArray, scene, camera);\n",`			_budget.shadow = false;
			const pendingBefore = _budget.pending;
			_budget.lazy = _this.asyncShaders;
			shadowMap.render(shadowsArray, scene, camera);
			if (_budget.shadow === true && _budget.pending !== pendingBefore) _this.shadowIncomplete = true; // 還缺影子：呼叫端下一格要重算
`);
put("			if (transparentObjects.length > 0) renderObjects(transparentObjects, scene, camera); //\n","			if (transparentObjects.length > 0) renderObjects(transparentObjects, scene, camera); //\n			if (_primeStep > 0 && _this.asyncShaders === true && camera.isPerspectiveCamera === true) primeHidden(scene, camera);\n			_budget.lazy = false;\n");
put("			u.setValue(gl, value[u.id], textures);\n		}\n	}; // --- Top-level ---","			const v = value[u.id];\n			if (v !== undefined) u.setValue(gl, v, textures); // 新的燈光比舊程式少：留著上一格的值\n		}\n	}; // --- Top-level ---");
put("				array[i].toArray(r, offset);","				if (array[i] !== undefined) array[i].toArray(r, offset);");
put("		if (firstElem <= 0 || firstElem > 0) return array; // unoptimized: ! isNaN( firstElem )","		if (firstElem === undefined || firstElem <= 0 || firstElem > 0) return array; // unoptimized: ! isNaN( firstElem )");
fs.writeFileSync(process.argv[3],s);
