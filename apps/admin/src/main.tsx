import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { bootstrap } from '@/lib/api';
import './styles/index.css';

const mount = document.getElementById( bootstrap.mountId );

// The page always renders the node, so a missing mount means the screen was
// changed underneath us — bail rather than throw into the admin console.
if ( mount ) {
	createRoot( mount ).render(
		<StrictMode>
			<App />
		</StrictMode>
	);
}
