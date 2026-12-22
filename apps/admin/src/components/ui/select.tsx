import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Popover, usePopoverState } from './popover';

export interface SelectOption {
	value: string;
	label: string;
}

export interface SelectProps {
	options: SelectOption[];
	value: string;
	/** Same shape as a native change event, so callers read event.target.value. */
	onChange: ( event: { target: { value: string } } ) => void;
	id?: string;
	disabled?: boolean;
	className?: string;
	'aria-label'?: string;
}

/**
 * A listbox in the Flexa style. The native <select> opens an OS menu that
 * cannot be styled and looked out of place next to the rest of the screen.
 */
export function Select( { options, value, onChange, id, disabled, className, ...aria }: SelectProps ) {
	const { open, setOpen, anchor, close } = usePopoverState< HTMLButtonElement >();
	const listId = useId();
	const selectedIndex = Math.max( 0, options.findIndex( ( o ) => o.value === value ) );
	const [ active, setActive ] = useState( selectedIndex );
	// State, not a ref: the list mounts a render after `open` flips, and the
	// focus effect has to run again once it exists.
	const [ list, setList ] = useState< HTMLDivElement | null >( null );
	const typed = useRef( { text: '', at: 0 } );
	const current = options.find( ( o ) => o.value === value );

	const openList = () => {
		setActive( selectedIndex );
		setOpen( true );
	};

	const choose = ( index: number ) => {
		const option = options[ index ];
		if ( option ) {
			onChange( { target: { value: option.value } } );
		}
		close( true );
	};

	// Keep the active option in view and focused for screen readers.
	useEffect( () => {
		if ( open ) {
			const el = list?.querySelector< HTMLElement >( `[data-index="${ active }"]` );
			el?.focus( { preventScroll: true } );
			el?.scrollIntoView( { block: 'nearest' } );
		}
	}, [ open, active, list ] );

	const onListKey = ( e: React.KeyboardEvent ) => {
		const last = options.length - 1;
		const moves: Record< string, () => number > = {
			ArrowDown: () => Math.min( last, active + 1 ),
			ArrowUp: () => Math.max( 0, active - 1 ),
			Home: () => 0,
			End: () => last,
		};

		if ( e.key in moves ) {
			e.preventDefault();
			setActive( moves[ e.key ]!() );
		} else if ( 'Enter' === e.key || ' ' === e.key ) {
			e.preventDefault();
			choose( active );
		} else if ( 'Tab' === e.key ) {
			close( false );
		} else if ( 1 === e.key.length ) {
			// Type-ahead, as a native select does.
			const now = Date.now();
			typed.current = { text: ( now - typed.current.at < 600 ? typed.current.text : '' ) + e.key.toLowerCase(), at: now };
			const hit = options.findIndex( ( o ) => o.label.toLowerCase().startsWith( typed.current.text ) );
			if ( hit >= 0 ) {
				setActive( hit );
			}
		}
	};

	return (
		<>
			<button
				ref={ anchor }
				id={ id }
				type="button"
				disabled={ disabled }
				aria-haspopup="listbox"
				aria-expanded={ open }
				aria-controls={ open ? listId : undefined }
				aria-label={ aria[ 'aria-label' ] }
				onClick={ () => ( open ? close( true ) : openList() ) }
				onKeyDown={ ( e ) => {
					if ( ! open && ( 'ArrowDown' === e.key || 'ArrowUp' === e.key ) ) {
						e.preventDefault();
						openList();
					}
				} }
				className={ cn(
					'fd-control',
					'fd:inline-flex fd:h-9 fd:w-full fd:cursor-pointer fd:items-center fd:gap-2 fd:rounded-md fd:pl-3 fd:pr-2 fd:text-left fd:text-sm',
					'fd:disabled:cursor-not-allowed fd:disabled:opacity-50',
					open && 'fd-control-open',
					className
				) }
			>
				<span className="fd:min-w-0 fd:flex-1 fd:truncate">{ current?.label ?? '' }</span>
				<ChevronDown
					aria-hidden="true"
					className={ cn( 'fd:size-4 fd:shrink-0 fd:text-slate-400 fd:transition-transform', open && 'fd:rotate-180' ) }
				/>
			</button>

			<Popover open={ open } anchor={ anchor } onClose={ close } matchWidth className="fd:p-1">
				<div
					ref={ setList }
					id={ listId }
					role="listbox"
					aria-labelledby={ id }
					onKeyDown={ onListKey }
					className="fd-scroll fd:max-h-72 fd:overflow-y-auto"
				>
					{ options.map( ( option, index ) => {
						const selected = option.value === value;

						return (
							<div
								key={ option.value }
								role="option"
								data-index={ index }
								tabIndex={ index === active ? 0 : -1 }
								aria-selected={ selected }
								onMouseEnter={ () => setActive( index ) }
								onClick={ () => choose( index ) }
								className={ cn(
									'fd:flex fd:cursor-pointer fd:items-center fd:gap-2 fd:rounded-md fd:px-2.5 fd:py-2 fd:text-sm fd:outline-none fd:transition-colors',
									selected
										? 'fd:bg-brand-600 fd:font-medium fd:text-white'
										: 'fd:text-slate-700 fd:hover:bg-brand-100 fd:hover:text-brand-700 fd:dark:text-slate-200 fd:dark:hover:bg-brand-500/25',
									// Keyboard position, when the pointer is not driving.
									index === active && ! selected && 'fd:bg-brand-100 fd:text-brand-700 fd:dark:bg-brand-500/25'
								) }
							>
								<span className="fd:min-w-0 fd:flex-1 fd:truncate">{ option.label }</span>
								{ selected ? <Check aria-hidden="true" className="fd:size-4 fd:shrink-0 fd:text-white" /> : null }
							</div>
						);
					} ) }
				</div>
			</Popover>
		</>
	);
}
