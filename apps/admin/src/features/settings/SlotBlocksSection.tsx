import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { PanelProps } from './panel';
import { DatePicker } from '@/components/ui/date-picker';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { __, sprintf } from '@/lib/i18n';

/** "14 Feb 2026" — matches the chips in the blocked-dates list above. */
function readable( iso: string ): string {
	const [ y, m, d ] = iso.split( '-' ).map( Number );

	if ( ! y || ! m || ! d ) {
		return iso;
	}

	return new Date( Date.UTC( y, m - 1, d ) ).toLocaleDateString( undefined, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC',
	} );
}

/**
 * Close individual slots on individual dates.
 *
 * The blocked-dates list above closes a whole day. This is the finer cut a
 * weekday rule cannot express — "no evening run on the 24th" — and it is the
 * one thing competitors ship in their free tier that the weekday toggles on
 * each slot do not already cover.
 */
export function SlotBlocksSection( { draft, update }: PanelProps ) {
	const [ date, setDate ] = useState( '' );
	const [ error, setError ] = useState< string | null >( null );

	// A third party can rewrite the whole settings array through the
	// `flexa_delivery/settings` filter, so a missing key is reachable in production and
	// must not take the panel down with it.
	const blocks = draft.slot_date_blocks ?? {};
	const dates = Object.keys( blocks ).sort();
	const slots = draft.time_slots ?? [];

	const addDate = () => {
		if ( ! /^\d{4}-\d{2}-\d{2}$/.test( date ) ) {
			setError( __( 'Pick a date first.' ) );

			return;
		}

		if ( ( draft.blocked_dates ?? [] ).includes( date ) ) {
			setError( __( 'That date is already closed completely, above.' ) );

			return;
		}

		if ( blocks[ date ] ) {
			setError( __( 'That date is already in the list.' ) );

			return;
		}

		setError( null );
		// Seeded with the first slot rather than empty: an empty row would be
		// dropped the moment it is saved, so it would vanish on reload.
		update( {
			slot_date_blocks: { ...blocks, [ date ]: slots[ 0 ] ? [ slots[ 0 ].id ] : [] },
		} );
		setDate( '' );
	};

	const toggleSlot = ( iso: string, slotId: string ) => {
		const current = blocks[ iso ] ?? [];
		const next = current.includes( slotId )
			? current.filter( ( id ) => id !== slotId )
			: [ ...current, slotId ];

		update( { slot_date_blocks: { ...blocks, [ iso ]: next } } );
	};

	const removeDate = ( iso: string ) => {
		const next = { ...blocks };

		delete next[ iso ];
		update( { slot_date_blocks: next } );
	};

	return (
		<div className="fd:border-t fd:border-slate-150 fd:px-6 fd:py-5 fd:dark:border-slate-800">
			<h3 className="fd:text-[0.875rem] fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">
				{ __( 'Close single slots on one date' ) }
			</h3>
			<p className="fd:mt-1 fd:max-w-[54ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
				{ __(
					'For a day that still runs, but not every window — no evening delivery on Christmas Eve, say. To close a day outright, block it above.'
				) }
			</p>

			{ slots.length === 0 ? (
				<p className="fd:mt-4 fd:rounded-lg fd:border fd:border-slate-200 fd:bg-slate-50/60 fd:px-4 fd:py-3 fd:text-[0.8125rem] fd:text-slate-500 fd:dark:border-slate-800 fd:dark:bg-slate-800/30 fd:dark:text-slate-400">
					{ __( 'Add a time slot first — there is nothing to close yet.' ) }
				</p>
			) : (
				<>
					<div className="fd:mt-4 fd:flex fd:flex-wrap fd:items-center fd:gap-2">
						<DatePicker
							aria-label={ __( 'Date to close slots on' ) }
							className="fd:w-48"
							value={ date }
							onChange={ ( next ) => {
								setDate( next );
								setError( null );
							} }
						/>
						<Button size="sm" variant="outline" onClick={ addDate }>
							<Plus aria-hidden="true" />
							{ __( 'Add date' ) }
						</Button>
					</div>

					{ error ? (
						<p className="fd:mt-2 fd:text-[0.8125rem] fd:text-red-700 fd:dark:text-red-400">
							{ error }
						</p>
					) : null }

					{ dates.length > 0 ? (
						<ul className="fd:mt-4 fd:flex fd:flex-col fd:gap-2">
							{ dates.map( ( iso ) => {
								const closed = blocks[ iso ] ?? [];

								return (
									<li
										key={ iso }
										className="fd:rounded-lg fd:border fd:border-slate-200 fd:bg-white fd:px-3 fd:py-2.5 fd:dark:border-slate-800 fd:dark:bg-slate-900/40"
									>
										<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-x-3 fd:gap-y-2">
											<span className="fd:text-[0.8125rem] fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">
												{ readable( iso ) }
											</span>

											<span className="fd:text-[0.75rem] fd:text-slate-400 fd:dark:text-slate-500">
												{ __( 'closed:' ) }
											</span>

											<div className="fd:flex fd:flex-wrap fd:gap-1">
												{ slots.map( ( slot ) => {
													const off = closed.includes( slot.id );
													const name =
														slot.label || `${ slot.start }–${ slot.end }`;

													return (
														<button
															key={ slot.id }
															type="button"
															aria-pressed={ off }
															onClick={ () => toggleSlot( iso, slot.id ) }
															className={ cn(
																'fd-press fd:cursor-pointer fd:rounded-md fd:px-2 fd:py-1',
																'fd:text-[0.75rem] fd:font-medium',
																'fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300',
																off
																	? 'fd:bg-red-50 fd:text-red-700 fd:line-through fd:dark:bg-red-500/15 fd:dark:text-red-300'
																	: 'fd:bg-slate-100 fd:text-slate-500 fd:hover:bg-slate-200 fd:dark:bg-slate-800 fd:dark:text-slate-400'
															) }
														>
															{ name }
														</button>
													);
												} ) }
											</div>

											<button
												type="button"
												aria-label={ sprintf(
													/* translators: %s: a date. */
													__( 'Remove the slot closures on %s' ),
													readable( iso )
												) }
												onClick={ () => removeDate( iso ) }
												className="fd:ml-auto fd:flex fd:size-6 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded fd:text-slate-400 fd:transition-colors fd:hover:bg-red-50 fd:hover:text-red-700 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:hover:bg-red-500/15 fd:dark:hover:text-red-300"
											>
												<X aria-hidden="true" className="fd:size-3.5" />
											</button>
										</div>

										{ /* Every slot struck through is a closed day written the
										     long way; say so rather than let it look deliberate. */ }
										{ closed.length === slots.length ? (
											<p className="fd:mt-2 fd:text-[0.75rem] fd:text-amber-700 fd:dark:text-amber-400">
												{ __(
													'Every slot is closed, so this date offers nothing. Blocking the date above says the same thing more clearly.'
												) }
											</p>
										) : null }
									</li>
								);
							} ) }
						</ul>
					) : null }
				</>
			) }
		</div>
	);
}
