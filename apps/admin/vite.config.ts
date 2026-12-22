/// <reference types="vitest" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import { wpReactGlobals } from './wp-react-globals';

/**
 * Wrap the finished bundle in an IIFE.
 *
 * WordPress enqueues this with a plain `<script src>`, so it executes as a
 * classic script and every minified top-level `var` becomes a property of
 * `window`. Rollup names one of react-dom's guard variables `wp`, which
 * collides with WordPress' own `window.wp`: `if (wp) return exports` then
 * short-circuits react-dom's initialiser, `createRoot` comes back undefined,
 * and the admin screen renders blank with no other symptom.
 *
 * This runs in `generateBundle`, which is after minification. `output.banner`
 * is applied *before* esbuild minifies, and esbuild unwraps the
 * redundant-looking IIFE and hoists every declaration straight back out.
 * `format: 'iife'` fixes the scoping too, but Vite then inlines the stylesheet
 * into the JS, and the plugin needs a real .css file to enqueue.
 */
function wrapInIife(): Plugin {
	return {
		name: 'fd-wrap-iife',
		enforce: 'post',
		generateBundle( _options, bundle ) {
			for ( const file of Object.values( bundle ) ) {
				if ( file.type === 'chunk' && file.fileName.endsWith( '.js' ) ) {
					file.code = `(function(){\n${ file.code }\n})();\n`;
				}
			}
		},
	};
}

/**
 * Emits fixed filenames straight into the plugin's assets/dist/admin directory.
 *
 * No hashing and no manifest: PHP enqueues app.js/app.css directly and busts the
 * cache with filemtime(), which keeps the WordPress side free of build-tool
 * knowledge.
 */
export default defineConfig( {
	// Emit asset URLs relative to the stylesheet, not to the server root. The
	// bundle is served from wp-content/plugins/<dir>/assets/dist/admin/, so the
	// default base of '/' would point the @font-face at the domain root.
	base: './',
	plugins: [ wpReactGlobals(), react(), tailwindcss(), wrapInIife() ],
	resolve: {
		alias: { '@': resolve( __dirname, 'src' ) },
	},
	test: {
		environment: 'jsdom',
		globals: false,
		include: [ 'src/**/*.test.tsx' ],
		// The local WordPress plugin path contains spaces and Vitest's default
		// worker fan-out intermittently stalls under Windows. A single worker is
		// deterministic here and still keeps this small UI suite fast.
		maxWorkers: 1,
		// Mounting the whole app under jsdom takes a few seconds on a cold
		// transform; the default 5s fires before the tree has settled.
		testTimeout: 30000,
	},
	build: {
		outDir: resolve( __dirname, '../../assets/dist/admin' ),
		emptyOutDir: true,
		sourcemap: false,
		rollupOptions: {
			input: resolve( __dirname, 'src/main.tsx' ),
			output: {
				entryFileNames: 'app.js',
				chunkFileNames: '[name].js',
				// The stylesheet keeps a fixed name so PHP can enqueue it, but the
				// bundled font must keep its own so the @font-face URL Vite
				// rewrites stays unique and cacheable.
				assetFileNames: ( asset ) =>
					asset.names?.[ 0 ]?.endsWith( '.css' ) ? 'app.css' : '[name][extname]',
			},
		},
	},
} );
