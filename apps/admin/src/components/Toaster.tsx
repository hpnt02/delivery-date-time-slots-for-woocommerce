import * as React from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/lib/store';

/**
 * Module-level claim.
 *
 * Several React roots can mount on one admin screen. Without this, every
 * mounted Toaster renders and each toast appears N times.
 */
const claim = { holder: null as symbol | null };

export function Toaster(): React.ReactElement | null {
	const id = React.useRef( Symbol( 'ddts-toaster' ) );
	const [ owns, setOwns ] = React.useState( false );

	React.useEffect( () => {
		const token = id.current;

		if ( claim.holder === null ) {
			claim.holder = token;
			setOwns( true );
		}

		return () => {
			if ( claim.holder === token ) {
				claim.holder = null;
			}
		};
	}, [] );

	const toasts = useUiStore( ( s ) => s.toasts );
	const dismiss = useUiStore( ( s ) => s.dismissToast );

	React.useEffect( () => {
		if ( ! owns || toasts.length === 0 ) {
			return;
		}

		const timers = toasts.map( ( toast ) =>
			window.setTimeout( () => dismiss( toast.id ), 2500 )
		);

		return () => timers.forEach( window.clearTimeout );
	}, [ owns, toasts, dismiss ] );

	if ( ! owns || toasts.length === 0 ) {
		return null;
	}

	return createPortal(
		<div
			className="ddts:pointer-events-none ddts:fixed ddts:left-1/2 ddts:top-10 ddts:z-[160003] ddts:flex ddts:-translate-x-1/2 ddts:flex-col ddts:gap-2"
			role="status"
			aria-live="polite"
		>
			{ toasts.map( ( toast ) => (
				<div
					key={ toast.id }
					className={ cn(
						'ddts:pointer-events-auto ddts:flex ddts:items-center ddts:gap-2 ddts:rounded-md ddts:px-3 ddts:py-2',
						'ddts:text-sm ddts:shadow-lg ddts:animate-in ddts:fade-in-0 ddts:slide-in-from-top-2',
						toast.tone === 'error'
							? 'ddts:bg-red-600 ddts:text-white'
							: 'ddts:bg-stone-900 ddts:text-white'
					) }
				>
					{ toast.tone === 'error' ? (
						<AlertCircle aria-hidden="true" className="ddts:size-4" />
					) : (
						<CheckCircle2 aria-hidden="true" className="ddts:size-4" />
					) }
					<span>{ toast.message }</span>
				</div>
			) ) }
		</div>,
		document.body
	);
}
