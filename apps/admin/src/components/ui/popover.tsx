import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';

/**
 * Floating panel anchored to a trigger: the shared base of the date, time and
 * select pickers.
 *
 * It is portalled so a card's overflow:hidden cannot clip it. The portal goes
 * into the trigger's Radix dialog when there is one — outside it, the dialog
 * would read every click in the panel as "outside" and close — and otherwise
 * into the app's themed root, so dark mode and the wp-admin overrides apply.
 */
export function Popover( {
	open,
	anchor,
	onClose,
	children,
	className,
	matchWidth = false,
	...aria
}: {
	open: boolean;
	anchor: RefObject< HTMLElement | null >;
	/** refocus: whether focus should go back to the trigger. */
	onClose: ( refocus: boolean ) => void;
	children: ReactNode;
	className?: string;
	/** Make the panel at least as wide as the trigger (selects). */
	matchWidth?: boolean;
	role?: string;
	'aria-label'?: string;
	id?: string;
} ) {
	const panelRef = useRef< HTMLDivElement >( null );
	const [ style, setStyle ] = useState< React.CSSProperties >( { top: -9999, left: -9999 } );
	const [ container, setContainer ] = useState< Element | null >( null );

	useLayoutEffect( () => {
		if ( open ) {
			const el = anchor.current;
			setContainer( el?.closest( '[role="dialog"]' ) ?? document.querySelector( '.fd-themed' ) ?? document.body );
		}
	}, [ open, anchor ] );

	const place = useCallback( () => {
		const t = anchor.current?.getBoundingClientRect();
		const panel = panelRef.current;

		if ( ! t || ! panel || ! container ) {
			return;
		}

		const h = panel.offsetHeight;
		const w = Math.max( panel.offsetWidth, matchWidth ? t.width : 0 );
		const below = t.bottom + 6 + h <= window.innerHeight || t.top - 6 - h < 8;
		let top = below ? t.bottom + 6 : t.top - 6 - h;
		let left = Math.min( Math.max( 8, t.left ), window.innerWidth - w - 8 );

		// A transformed container (Radix centres its dialog with translate)
		// becomes the containing block for fixed children.
		if ( 'none' !== getComputedStyle( container ).transform ) {
			const c = container.getBoundingClientRect();
			top -= c.top;
			left -= c.left;
		}

		const minWidth = matchWidth ? t.width : undefined;
		// Runs after every render, so only commit a real move — a fresh object
		// each time would re-render for ever.
		setStyle( ( prev ) =>
			prev.top === top && prev.left === left && prev.minWidth === minWidth ? prev : { top, left, minWidth }
		);
	}, [ anchor, container, matchWidth ] );

	useLayoutEffect( () => {
		if ( open && container ) {
			place();
		}
	} );

	useEffect( () => {
		if ( ! open ) {
			return;
		}

		const onDown = ( e: PointerEvent ) => {
			const target = e.target as Node;
			if ( ! panelRef.current?.contains( target ) && ! anchor.current?.contains( target ) ) {
				onClose( false );
			}
		};

		window.addEventListener( 'pointerdown', onDown, true );
		window.addEventListener( 'resize', place );
		window.addEventListener( 'scroll', place, true );

		return () => {
			window.removeEventListener( 'pointerdown', onDown, true );
			window.removeEventListener( 'resize', place );
			window.removeEventListener( 'scroll', place, true );
		};
	}, [ open, onClose, place, anchor ] );

	if ( ! open || ! container ) {
		return null;
	}

	return createPortal(
		<div
			ref={ panelRef }
			{ ...aria }
			onKeyDown={ ( e ) => {
				if ( 'Escape' === e.key ) {
					// Close the picker, not the dialog it may sit in.
					e.stopPropagation();
					e.preventDefault();
					onClose( true );
				}
			} }
			style={ style }
			className={ cn(
				'fd-popover fd:fixed fd:z-[100000] fd:rounded-xl fd:border fd:border-solid fd:border-slate-200 fd:bg-white fd:text-slate-900 fd:shadow-lg',
				'fd:dark:border-slate-700 fd:dark:bg-slate-800 fd:dark:text-slate-100',
				className
			) }
		>
			{ children }
		</div>,
		container
	);
}

/** Open/close state plus the trigger ref, with focus returned on close. */
export function usePopoverState< T extends HTMLElement >() {
	const [ open, setOpen ] = useState( false );
	const anchor = useRef< T >( null );
	const close = useCallback( ( refocus: boolean ) => {
		setOpen( false );
		if ( refocus ) {
			anchor.current?.focus();
		}
	}, [] );

	return { open, setOpen, anchor, close };
}
