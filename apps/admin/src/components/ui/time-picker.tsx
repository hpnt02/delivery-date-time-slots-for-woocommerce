import { useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '@/lib/cn';
import { __ } from '@/lib/i18n';
import { Popover, usePopoverState } from './popover';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const HOURS = Array.from( { length: 24 }, ( _, h ) => String( h ).padStart( 2, '0' ) );
const MINUTES = Array.from( { length: 60 }, ( _, i ) => String( i ).padStart( 2, '0' ) );

/** "14:30" in the site's own clock style: "2:30 PM" in English, "14:30" in Vietnamese. */
export function formatTime( hhmm: string ): string {
	const m = TIME_RE.exec( hhmm );
	if ( ! m ) {
		return hhmm;
	}
	try {
		return new Intl.DateTimeFormat( document.documentElement.lang || 'en-US', {
			hour: 'numeric',
			minute: '2-digit',
			timeZone: 'UTC',
		} ).format( new Date( Date.UTC( 2024, 0, 1, Number( m[ 1 ] ), Number( m[ 2 ] ) ) ) );
	} catch {
		return hhmm;
	}
}

export interface TimePickerProps {
	/** HH:MM, or '' for none. */
	value: string;
	onChange: ( value: string ) => void;
	id?: string;
	className?: string;
	placeholder?: string;
	'aria-label'?: string;
	disabled?: boolean;
}

/**
 * Time field in the Flexa style: an hour column and a minute column, in place
 * of the browser's own time control. Values stay HH:MM.
 */
export function TimePicker( { value, onChange, id, className, placeholder, disabled, ...aria }: TimePickerProps ) {
	const { open, setOpen, anchor, close } = usePopoverState< HTMLButtonElement >();
	const m = TIME_RE.exec( value );
	const hour = m?.[ 1 ] ?? '';
	const minute = m?.[ 2 ] ?? '';
	const panelRef = useRef< HTMLDivElement >( null );

	// Bring the chosen hour and minute into view, centred, when opening.
	useEffect( () => {
		if ( ! open ) {
			return;
		}
		const id = window.requestAnimationFrame( () => {
			panelRef.current?.querySelectorAll< HTMLElement >( '[aria-selected="true"]' ).forEach( ( el ) => {
				const col = el.parentElement;
				if ( col ) {
					col.scrollTop = el.offsetTop - col.clientHeight / 2 + el.offsetHeight / 2;
				}
			} );
			( panelRef.current?.querySelector< HTMLElement >( '[aria-selected="true"]' ) ??
				panelRef.current?.querySelector< HTMLElement >( 'button' ) )?.focus();
		} );
		return () => window.cancelAnimationFrame( id );
	}, [ open ] );

	const setHour = ( h: string ) => onChange( `${ h }:${ minute || '00' }` );
	const setMinute = ( mm: string ) => {
		onChange( `${ hour || '00' }:${ mm }` );
		close( true );
	};

	const column = ( label: string, items: string[], selected: string, pick: ( v: string ) => void ) => (
		<div className="fd:flex fd:w-[4.5rem] fd:flex-col">
			<div className="fd:pb-1 fd:text-center fd:text-[0.6875rem] fd:font-medium fd:text-slate-400">{ label }</div>
			<div
				role="listbox"
				aria-label={ label }
				className="fd-scroll fd:relative fd:h-56 fd:space-y-0.5 fd:overflow-y-auto fd:pr-1"
				onKeyDown={ ( e ) => {
					if ( 'ArrowDown' !== e.key && 'ArrowUp' !== e.key ) {
						return;
					}
					e.preventDefault();
					const buttons = [ ...e.currentTarget.querySelectorAll< HTMLButtonElement >( 'button' ) ];
					const at = buttons.indexOf( document.activeElement as HTMLButtonElement );
					buttons[ Math.min( buttons.length - 1, Math.max( 0, at + ( 'ArrowDown' === e.key ? 1 : -1 ) ) ) ]?.focus();
				} }
			>
				{ items.map( ( item ) => {
					const on = item === selected;
					return (
						<button
							key={ item }
							type="button"
							role="option"
							aria-selected={ on }
							onClick={ () => pick( item ) }
							className={ cn(
								'fd:flex fd:h-8 fd:w-full fd:cursor-pointer fd:items-center fd:justify-center fd:rounded-md fd:border-0 fd:text-sm fd:tabular-nums fd:transition-colors',
								'fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-500',
								on
									? 'fd:bg-brand-600 fd:font-semibold fd:text-white fd:hover:bg-brand-700'
									: 'fd:bg-transparent fd:text-slate-700 fd:hover:bg-brand-100 fd:hover:text-brand-700 fd:dark:text-slate-200 fd:dark:hover:bg-brand-500/25'
							) }
						>
							{ item }
						</button>
					);
				} ) }
			</div>
		</div>
	);

	return (
		<>
			<button
				ref={ anchor }
				id={ id }
				type="button"
				disabled={ disabled }
				aria-haspopup="dialog"
				aria-expanded={ open }
				aria-label={ aria[ 'aria-label' ] ? `${ aria[ 'aria-label' ] }${ m ? `: ${ formatTime( value ) }` : '' }` : undefined }
				onClick={ () => ( open ? close( true ) : setOpen( true ) ) }
				className={ cn(
					'fd-control',
					'fd:inline-flex fd:h-9 fd:w-full fd:cursor-pointer fd:items-center fd:gap-2 fd:rounded-md fd:px-3 fd:text-left fd:text-sm fd:tabular-nums',
					'fd:disabled:cursor-not-allowed fd:disabled:opacity-50',
					open && 'fd-control-open',
					className
				) }
			>
				<Clock aria-hidden="true" className="fd:size-4 fd:shrink-0 fd:text-slate-400" />
				<span className={ cn( 'fd:min-w-0 fd:flex-1 fd:truncate', ! m && 'fd:text-slate-400' ) }>
					{ m ? formatTime( value ) : placeholder ?? '--:--' }
				</span>
			</button>

			<Popover
				open={ open }
				anchor={ anchor }
				onClose={ close }
				role="dialog"
				aria-label={ aria[ 'aria-label' ] ?? __( 'Choose a time' ) }
				className="fd:p-2"
			>
				<div ref={ panelRef } className="fd:flex fd:gap-1">
					{ column( __( 'Hour' ), HOURS, hour, setHour ) }
					<div aria-hidden="true" className="fd:w-px fd:self-stretch fd:bg-slate-100 fd:dark:bg-slate-700" />
					{ column( __( 'Minute' ), MINUTES, minute, setMinute ) }
				</div>
			</Popover>
		</>
	);
}
