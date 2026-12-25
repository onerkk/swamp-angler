( function () {

	// The same, versioned file serves as an ordinary same-origin worker.
	// No blob worker or generated script is needed in an embedded browser.
	if ( typeof document === 'undefined' && typeof importScripts === 'function' && typeof THREE === 'undefined' ) {
		DRACOWorker();
		return;
	}

	// 首頁把這個檔案的內容直接執行時（引擎存在手機裡），網址改放在 data-src
	const workerSource = typeof document !== 'undefined' && ( document.currentScript?.src || document.currentScript?.dataset?.src );
	const _taskCache = new WeakMap();

	class DRACOLoader extends THREE.Loader {

		constructor( manager ) {

			super( manager );
			this.decoderPath = '';
			this.decoderConfig = {};
			this.decoderBinary = null;
			this.decoderPending = null;
			this.workerLimit = 4;
			this.workerPool = [];
			this.workerNextTaskID = 1;
			this.workerSourceURL = workerSource;
			this.defaultAttributeIDs = {
				position: 'POSITION',
				normal: 'NORMAL',
				color: 'COLOR',
				uv: 'TEX_COORD'
			};
			this.defaultAttributeTypes = {
				position: 'Float32Array',
				normal: 'Float32Array',
				color: 'Float32Array',
				uv: 'Float32Array'
			};

		}

		setDecoderPath( path ) {

			this.decoderPath = path;
			return this;

		}

		setDecoderConfig( config ) {

			this.decoderConfig = config;
			return this;

		}

		setWorkerLimit( workerLimit ) {

			this.workerLimit = workerLimit;
			return this;

		}

		load( url, onLoad, onProgress, onError ) {

			const loader = new THREE.FileLoader( this.manager );
			loader.setPath( this.path );
			loader.setResponseType( 'arraybuffer' );
			loader.setRequestHeader( this.requestHeader );
			loader.setWithCredentials( this.withCredentials );
			loader.load( url, buffer => {

				const taskConfig = {
					attributeIDs: this.defaultAttributeIDs,
					attributeTypes: this.defaultAttributeTypes,
					useUniqueIDs: false
				};
				this.decodeGeometry( buffer, taskConfig ).then( onLoad ).catch( onError );

			}, onProgress, onError );

		}
		/** @deprecated Kept for backward-compatibility with previous DRACOLoader versions. */


		decodeDracoFile( buffer, callback, attributeIDs, attributeTypes, onError ) {

			const taskConfig = {
				attributeIDs: attributeIDs || this.defaultAttributeIDs,
				attributeTypes: attributeTypes || this.defaultAttributeTypes,
				useUniqueIDs: !! attributeIDs
			};
			return this.decodeGeometry( buffer, taskConfig ).then( callback ).catch( onError );

		}

		decodeGeometry( buffer, taskConfig ) {

			// TODO: For backward-compatibility, support 'attributeTypes' objects containing
			// references (rather than names) to typed array constructors. These must be
			// serialized before sending them to the worker.
			for ( const attribute in taskConfig.attributeTypes ) {

				const type = taskConfig.attributeTypes[ attribute ];

				if ( type.BYTES_PER_ELEMENT !== undefined ) {

					taskConfig.attributeTypes[ attribute ] = type.name;

				}

			} //


			const taskKey = JSON.stringify( taskConfig ); // Check for an existing task using this buffer. A transferred buffer cannot be transferred
			// again from this thread.

			if ( _taskCache.has( buffer ) ) {

				const cachedTask = _taskCache.get( buffer );

				if ( cachedTask.key === taskKey ) {

					return cachedTask.promise;

				} else if ( buffer.byteLength === 0 ) {

					// Technically, it would be possible to wait for the previous task to complete,
					// transfer the buffer back, and decode again with the second configuration. That
					// is complex, and I don't know of any reason to decode a Draco buffer twice in
					// different ways, so this is left unimplemented.
					throw new Error( 'THREE.DRACOLoader: Unable to re-decode a buffer with different ' + 'settings. Buffer has already been transferred.' );

				}

			} //


			let worker;
			const taskID = this.workerNextTaskID ++;
			const taskCost = buffer.byteLength; // Obtain a worker and assign a task, and construct a geometry instance
			// when the task completes.

			const geometryPending = this._getWorker( taskID, taskCost ).then( _worker => {

				if ( ! _worker ) return this._localDecode( buffer, taskConfig );
				worker = _worker;
				return new Promise( ( resolve, reject ) => {

					worker._callbacks[ taskID ] = {
						resolve,
						reject
					};
					worker.postMessage( {
						type: 'decode',
						id: taskID,
						taskConfig,
						buffer
					}, [ buffer ] ); // this.debug();

				} );

			} ).then( message => this._createGeometry( message.geometry ) ); // Remove task from the task list.
			// Note: replaced '.finally()' with '.catch().then()' block - iOS 11 support (#19416)


			geometryPending.catch( () => true ).then( () => {

				if ( worker && taskID ) {

					this._releaseTask( worker, taskID ); // this.debug();

				}

			} ); // Cache the task result.

			_taskCache.set( buffer, {
				key: taskKey,
				promise: geometryPending
			} );

			return geometryPending;

		}

		_createGeometry( geometryData ) {

			const geometry = new THREE.BufferGeometry();

			if ( geometryData.index ) {

				geometry.setIndex( new THREE.BufferAttribute( geometryData.index.array, 1 ) );

			}

			for ( let i = 0; i < geometryData.attributes.length; i ++ ) {

				const attribute = geometryData.attributes[ i ];
				const name = attribute.name;
				const array = attribute.array;
				const itemSize = attribute.itemSize;
				geometry.setAttribute( name, new THREE.BufferAttribute( array, itemSize ) );

			}

			return geometry;

		}

		_loadLibrary( url, responseType ) {

			const loader = new THREE.FileLoader( this.manager );
			loader.setPath( this.decoderPath );
			loader.setResponseType( responseType );
			loader.setWithCredentials( this.withCredentials );
			return new Promise( ( resolve, reject ) => {

				loader.load( url, resolve, undefined, reject );

			} );

		}

		preload() {

			this._initDecoder().catch( () => {} );

			return this;

		}

		// 解壓縮程式先由頁面下載好（會自動重試），再交給背景執行緒。以前由背景執行緒自己下載並限時 12～15 秒，
		// 網路慢就逾時，而且整場不再重試：船、岩體、樹全部消失。
		_initDecoder() {

			if ( this.decoderPending ) return this.decoderPending;
			const build = async ( file, config ) => {

				const code = await this._loadLibrary( file, 'text' );
				return { src: URL.createObjectURL( new Blob( [ code ], { type: 'text/javascript' } ) ), config };

			};
			const pending = ( async () => {

				if ( typeof WebAssembly === 'object' && this.decoderConfig.type !== 'js' ) {

					try {

						const [ binary, spec ] = await Promise.all( [ this._loadLibrary( 'draco_decoder.wasm', 'arraybuffer' ), build( 'draco_wasm_wrapper.js', this.decoderConfig ) ] );
						if ( WebAssembly.validate( binary ) ) {

							spec.config = { ...this.decoderConfig, wasmBinary: binary };
							return spec;

						}

					} catch ( error ) { /* The JS decoder works without WASM. */ }

				}

				return build( 'draco_decoder.js', { type: 'js' } );

			} )();
			this.decoderPending = pending;
			pending.catch( () => { if ( this.decoderPending === pending ) this.decoderPending = null; } );
			return pending;

		}

		// Do not transfer compressed data until the worker acknowledges a working
		// decoder. A failed worker must also release any jobs already in flight.
		async _startWorker( spec ) {

			const worker = new Worker( this.workerSourceURL );
			worker._callbacks = {};
			worker._taskCosts = {};
			worker._taskLoad = 0;
			let watchdog;
			const ready = new Promise( ( resolve, reject ) => {
				const fail = error => {
					clearTimeout( watchdog );
					worker.terminate();
					const i = this.workerPool.indexOf( worker );
					if ( i >= 0 ) this.workerPool.splice( i, 1 );
					worker.dead = true;
					reject( error );
					for ( const job of Object.values( worker._callbacks ) ) job.reject( error );
				};
				worker.onmessageerror = () => fail( new Error( 'Draco worker message failed' ) );
				worker.onerror = e => { e.preventDefault(); fail( new Error( e.message || 'Draco worker failed' ) ); };
				worker.arm = () => {
					clearTimeout( watchdog );
					// 畫面在背景時執行緒會被暫停，那不是當掉
					if ( worker._taskLoad ) watchdog = setTimeout( () => document.hidden ? worker.arm() : fail( new Error( 'Draco worker stalled' ) ), 40000 );
				};
				worker.onmessage = ( { data } ) => {
					if ( data.type === 'ready' ) return resolve();
					if ( data.type === 'failed' ) return fail( new Error( data.error ) );
					const job = worker._callbacks[ data.id ];
					if ( ! job ) return;
					if ( data.type === 'decode' ) job.resolve( data );
					else job.reject( new Error( data.error || 'Draco geometry failed' ) );
				};
				worker.postMessage( { type: 'init', src: spec.src, config: spec.config } );
			} );
			try {
				await timed( ready, 15000 );
				this.workerPool.push( worker );
			} catch ( error ) {
				worker.terminate();
				throw error;
			}

		}

		async _getWorker( taskID, taskCost ) {

			const spec = await this._initDecoder();
			if ( this.localOnly ) return null;
			if ( this.workerPool.length < this.workerLimit && ! this.starting ) {
				this.starting = this._startWorker( spec ).catch( error => {
					// A WASM wrapper failure need not move hundreds of jobs onto the UI thread.
					if ( spec.config.type === 'js' || error.name === 'SecurityError' ) throw error;
					return this._loadLibrary( 'draco_decoder.js', 'text' ).then( code => this._startWorker( { src: URL.createObjectURL( new Blob( [ code ], { type: 'text/javascript' } ) ), config: { type: 'js' } } ) );
				} ).catch( () => {
					// 只暫時改在主執行緒解壓縮，過一會兒再試背景執行緒
					if ( ! this.workerPool.length ) {
						this.localOnly = true;
						setTimeout( () => { this.localOnly = false; }, 60000 );
					}
				} ).finally( () => { this.starting = null; } );
			}
			if ( ! this.workerPool.length ) await this.starting;
			if ( ! this.workerPool.length ) return null;
			const worker = this.workerPool.reduce( ( a, b ) => a._taskLoad <= b._taskLoad ? a : b );
			worker._taskCosts[ taskID ] = taskCost;
			const idle = worker._taskLoad === 0;
			worker._taskLoad += taskCost;
			if ( idle ) worker.arm();
			return worker;

		}

		// Last resort for webviews that disallow Worker altogether. Keep one
		// decoder and yield between batches to avoid blocking input for a scene.
		async _localDecode( buffer, taskConfig ) {

			if ( ! localModule ) {
				localModule = this._loadLibrary( 'draco_decoder.js', 'text' ).then( code => timed( new Promise( ( resolve, reject ) => {

					const script = document.createElement( 'script' ), src = script.src = URL.createObjectURL( new Blob( [ code ], { type: 'text/javascript' } ) );
					script.onerror = () => reject( new Error( 'Draco JS unavailable' ) );
					script.onload = () => { script.remove(); URL.revokeObjectURL( src ); resolve( openModule( { type: 'js' } ) ); };
					document.head.appendChild( script );

				} ), 20000 ) );
				localModule.catch( () => { localModule = null; } );

			}
			const { draco } = await localModule;
			const job = localQueue.then( async () => {
				if ( performance.now() - sliceStart > 5 ) {
					await new Promise( resolve => setTimeout( resolve, 0 ) );
					sliceStart = performance.now();
				}
				return { geometry: localRun( draco, buffer, taskConfig ) };
			} );
			localQueue = job.catch( () => {} );
			return job;

		}

		_releaseTask( worker, taskID ) {

			worker._taskLoad -= worker._taskCosts[ taskID ];
			delete worker._callbacks[ taskID ];
			delete worker._taskCosts[ taskID ];
			if ( ! worker.dead ) worker.arm();

		}

		debug() {

			console.log( 'Task load: ', this.workerPool.map( worker => worker._taskLoad ) );

		}

		dispose() {

			for ( let i = 0; i < this.workerPool.length; ++ i ) {

				const worker = this.workerPool[ i ];
				worker.dead = true;
				worker.terminate();
				for ( const job of Object.values( worker._callbacks ) ) job.reject( new Error( 'Draco loader disposed' ) );
				worker._taskLoad = 0;
				worker.arm();

			}

			this.workerPool.length = 0;
			return this;

		}

	}
	let localModule, localQueue = Promise.resolve(), sliceStart = 0;
	const localRun = DRACOWorker( true );

	function timed( pending, ms ) {
		let timer;
		const limit = new Promise( ( _, reject ) => {
			timer = setTimeout( () => reject( new Error( 'Draco initialization timeout' ) ), ms );
		} );
		return Promise.race( [ pending, limit ] ).finally( () => clearTimeout( timer ) );
	}

	function openModule( config ) {
		return new Promise( ( resolve, reject ) => {
			// The module is itself thenable. Wrap it before resolving.
			config.onModuleLoaded = draco => resolve( { draco } );
			config.onAbort = reason => reject( new Error( String( reason ) ) );
			const module = self.DracoDecoderModule( config );
			if ( module && typeof module.catch === 'function' ) module.catch( reject );
		} );
	}

	function DRACOWorker( local ) {

		if ( local ) return run;
		let draco;
		self.onmessage = async ( { data } ) => {
			if ( data.type === 'init' ) {
				try {
					importScripts( data.src );
					draco = ( await openModule( data.config ) ).draco;
					self.postMessage( { type: 'ready' } );
				} catch ( error ) {
					self.postMessage( { type: 'failed', error: String( error ) } );
				}
				return;
			}
			try {
				const geometry = run( draco, data.buffer, data.taskConfig );
				const buffers = geometry.attributes.map( attr => attr.array.buffer );
				if ( geometry.index ) buffers.push( geometry.index.array.buffer );
				self.postMessage( { type: 'decode', id: data.id, geometry }, buffers );
			} catch ( error ) {
				self.postMessage( { type: 'error', id: data.id, error: String( error ) } );
			}
		};

		function run( draco, buffer, taskConfig ) {
			const decoder = new draco.Decoder();
			const decoderBuffer = new draco.DecoderBuffer();
			try {
				decoderBuffer.Init( new Int8Array( buffer ), buffer.byteLength );
				return decodeGeometry( draco, decoder, decoderBuffer, taskConfig );
			} finally {
				draco.destroy( decoderBuffer );
				draco.destroy( decoder );
			}
		}

		function decodeGeometry( draco, decoder, decoderBuffer, taskConfig ) {

			const attributeIDs = taskConfig.attributeIDs;
			const attributeTypes = taskConfig.attributeTypes;
			let dracoGeometry;
			let decodingStatus;
			const geometryType = decoder.GetEncodedGeometryType( decoderBuffer );

			if ( geometryType === draco.TRIANGULAR_MESH ) {

				dracoGeometry = new draco.Mesh();
				decodingStatus = decoder.DecodeBufferToMesh( decoderBuffer, dracoGeometry );

			} else if ( geometryType === draco.POINT_CLOUD ) {

				dracoGeometry = new draco.PointCloud();
				decodingStatus = decoder.DecodeBufferToPointCloud( decoderBuffer, dracoGeometry );

			} else {

				throw new Error( 'THREE.DRACOLoader: Unexpected geometry type.' );

			}

			if ( ! decodingStatus.ok() || dracoGeometry.ptr === 0 ) {

				const message = decodingStatus.error_msg();
				draco.destroy( dracoGeometry );
				throw new Error( 'THREE.DRACOLoader: Decoding failed: ' + message );

			}

			const geometry = {
				index: null,
				attributes: []
			}; // Gather all vertex attributes.

			for ( const attributeName in attributeIDs ) {

				const attributeType = self[ attributeTypes[ attributeName ] ];
				let attribute;
				let attributeID; // A Draco file may be created with default vertex attributes, whose attribute IDs
				// are mapped 1:1 from their semantic name (POSITION, NORMAL, ...). Alternatively,
				// a Draco file may contain a custom set of attributes, identified by known unique
				// IDs. glTF files always do the latter, and `.drc` files typically do the former.

				if ( taskConfig.useUniqueIDs ) {

					attributeID = attributeIDs[ attributeName ];
					attribute = decoder.GetAttributeByUniqueId( dracoGeometry, attributeID );

				} else {

					attributeID = decoder.GetAttributeId( dracoGeometry, draco[ attributeIDs[ attributeName ] ] );
					if ( attributeID === - 1 ) continue;
					attribute = decoder.GetAttribute( dracoGeometry, attributeID );

				}

				geometry.attributes.push( decodeAttribute( draco, decoder, dracoGeometry, attributeName, attributeType, attribute ) );

			} // Add index.


			if ( geometryType === draco.TRIANGULAR_MESH ) {

				geometry.index = decodeIndex( draco, decoder, dracoGeometry );

			}

			draco.destroy( dracoGeometry );
			return geometry;

		}

		function decodeIndex( draco, decoder, dracoGeometry ) {

			const numFaces = dracoGeometry.num_faces();
			const numIndices = numFaces * 3;
			const byteLength = numIndices * 4;

			const ptr = draco._malloc( byteLength );

			decoder.GetTrianglesUInt32Array( dracoGeometry, byteLength, ptr );
			const index = new Uint32Array( draco.HEAPF32.buffer, ptr, numIndices ).slice();

			draco._free( ptr );

			return {
				array: index,
				itemSize: 1
			};

		}

		function decodeAttribute( draco, decoder, dracoGeometry, attributeName, attributeType, attribute ) {

			const numComponents = attribute.num_components();
			const numPoints = dracoGeometry.num_points();
			const numValues = numPoints * numComponents;
			const byteLength = numValues * attributeType.BYTES_PER_ELEMENT;
			const dataType = getDracoDataType( draco, attributeType );

			const ptr = draco._malloc( byteLength );

			decoder.GetAttributeDataArrayForAllPoints( dracoGeometry, attribute, dataType, byteLength, ptr );
			const array = new attributeType( draco.HEAPF32.buffer, ptr, numValues ).slice();

			draco._free( ptr );

			return {
				name: attributeName,
				array: array,
				itemSize: numComponents
			};

		}

		function getDracoDataType( draco, attributeType ) {

			switch ( attributeType ) {

				case Float32Array:
					return draco.DT_FLOAT32;

				case Int8Array:
					return draco.DT_INT8;

				case Int16Array:
					return draco.DT_INT16;

				case Int32Array:
					return draco.DT_INT32;

				case Uint8Array:
					return draco.DT_UINT8;

				case Uint16Array:
					return draco.DT_UINT16;

				case Uint32Array:
					return draco.DT_UINT32;

			}

		}

	}

	THREE.DRACOLoader = DRACOLoader;

} )();
