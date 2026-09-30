import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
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
	// `ddts/settings` filter, so a missing key is reachable in production and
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
		<div className="ddts:border-t ddts:border-stone-150 ddts:px-6 ddts:py-5 ddts:dark:border-stone-800">
			<h3 className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
				{ __( 'Close single slots on one date' ) }
			</h3>
			<p className="ddts:mt-1 ddts:max-w-[54ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
				{ __(
					'For a day that still runs, but not every window — no evening delivery on Christmas Eve, say. To close a day outright, block it above.'
				) }
			</p>

			{ slots.length === 0 ? (
				<p className="ddts:mt-4 ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:bg-stone-50/60 ddts:px-4 ddts:py-3 ddts:text-[0.8125rem] ddts:text-stone-500 ddts:dark:border-stone-800 ddts:dark:bg-stone-800/30 ddts:dark:text-stone-400">
					{ __( 'Add a time slot first — there is nothing to close yet.' ) }
				</p>
			) : (
				<>
					<div className="ddts:mt-4 ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-2">
						<Input
							type="date"
							aria-label={ __( 'Date to close slots on' ) }
							className="ddts:w-44"
							value={ date }
							onChange={ ( event ) => {
								setDate( event.target.value );
								setError( null );
							} }
						/>
						<Button size="sm" variant="outline" onClick={ addDate }>
							<Plus aria-hidden="true" />
							{ __( 'Add date' ) }
						</Button>
					</div>

					{ error ? (
						<p className="ddts:mt-2 ddts:text-[0.8125rem] ddts:text-red-700 ddts:dark:text-red-400">
							{ error }
						</p>
					) : null }

					{ dates.length > 0 ? (
						<ul className="ddts:mt-4 ddts:flex ddts:flex-col ddts:gap-2">
							{ dates.map( ( iso ) => {
								const closed = blocks[ iso ] ?? [];

								return (
									<li
										key={ iso }
										className="ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:bg-white ddts:px-3 ddts:py-2.5 ddts:dark:border-stone-800 ddts:dark:bg-stone-900/40"
									>
										<div className="ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-x-3 ddts:gap-y-2">
											<span className="ddts:text-[0.8125rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
												{ readable( iso ) }
											</span>

											<span className="ddts:text-[0.75rem] ddts:text-stone-400 ddts:dark:text-stone-500">
												{ __( 'closed:' ) }
											</span>

											<div className="ddts:flex ddts:flex-wrap ddts:gap-1">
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
																'ddts-press ddts:cursor-pointer ddts:rounded-md ddts:px-2 ddts:py-1',
																'ddts:text-[0.75rem] ddts:font-medium',
																'ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300',
																off
																	? 'ddts:bg-red-50 ddts:text-red-700 ddts:line-through ddts:dark:bg-red-500/15 ddts:dark:text-red-300'
																	: 'ddts:bg-stone-100 ddts:text-stone-500 ddts:hover:bg-stone-200 ddts:dark:bg-stone-800 ddts:dark:text-stone-400'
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
												className="ddts:ml-auto ddts:flex ddts:size-6 ddts:cursor-pointer ddts:items-center ddts:justify-center ddts:rounded ddts:text-stone-400 ddts:transition-colors ddts:hover:bg-red-50 ddts:hover:text-red-700 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:hover:bg-red-500/15 ddts:dark:hover:text-red-300"
											>
												<X aria-hidden="true" className="ddts:size-3.5" />
											</button>
										</div>

										{ /* Every slot struck through is a closed day written the
										     long way; say so rather than let it look deliberate. */ }
										{ closed.length === slots.length ? (
											<p className="ddts:mt-2 ddts:text-[0.75rem] ddts:text-amber-700 ddts:dark:text-amber-400">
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
