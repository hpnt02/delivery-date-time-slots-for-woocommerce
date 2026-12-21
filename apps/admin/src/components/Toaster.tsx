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
	const id = React.useRef( Symbol( 'fd-toaster' ) );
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
			className="fd:pointer-events-none fd:fixed fd:left-1/2 fd:top-10 fd:z-[160003] fd:flex fd:-translate-x-1/2 fd:flex-col fd:gap-2"
			role="status"
			aria-live="polite"
		>
			{ toasts.map( ( toast ) => (
				<div
					key={ toast.id }
					className={ cn(
						'fd:pointer-events-auto fd:flex fd:items-center fd:gap-2 fd:rounded-md fd:px-3 fd:py-2',
						'fd:text-sm fd:shadow-lg fd:animate-in fd:fade-in-0 fd:slide-in-from-top-2',
						toast.tone === 'error'
							? 'fd:bg-red-600 fd:text-white'
							: 'fd:bg-slate-900 fd:text-white'
					) }
				>
					{ toast.tone === 'error' ? (
						<AlertCircle aria-hidden="true" className="fd:size-4" />
					) : (
						<CheckCircle2 aria-hidden="true" className="fd:size-4" />
					) }
					<span>{ toast.message }</span>
				</div>
			) ) }
		</div>,
		document.body
	);
}
