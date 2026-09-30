import { X, Repeat } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/cn';
import { __, sprintf } from '@/lib/i18n';

export interface BlockedRow {
	/** A full ISO date, or an MM-DD for a closure that repeats every year. */
	key: string;
	label: string;
	recurring: boolean;
}

interface Props {
	rows: BlockedRow[];
	onRename: ( key: string, label: string ) => void;
	onRemove: ( key: string, recurring: boolean ) => void;
}

const MONTHS = [
	__( 'January' ),
	__( 'February' ),
	__( 'March' ),
	__( 'April' ),
	__( 'May' ),
	__( 'June' ),
	__( 'July' ),
	__( 'August' ),
	__( 'September' ),
	__( 'October' ),
	__( 'November' ),
	__( 'December' ),
];

/** "24 Dec 2026", or "24 December" for a closure with no year. */
function readable( key: string, recurring: boolean ): string {
	if ( recurring ) {
		const [ m, d ] = key.split( '-' ).map( Number );

		return m && d ? `${ d } ${ MONTHS[ m - 1 ] ?? m }` : key;
	}

	const [ y, m, d ] = key.split( '-' ).map( Number );

	if ( ! y || ! m || ! d ) {
		return key;
	}

	return new Date( Date.UTC( y, m - 1, d ) ).toLocaleDateString( undefined, {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC',
	} );
}

/**
 * The closure list.
 *
 * A table rather than chips because each closure now carries a name, and a
 * name is the thing a merchant scans for — "which one is Tet?" is unanswerable
 * from a row of bare dates.
 */
export function BlockedDatesTable( { rows, onRename, onRemove }: Props ) {
	return (
		<div className="ddts:mt-4 ddts:overflow-x-auto">
			<table className="ddts:w-full ddts:border-collapse ddts:text-[0.8125rem]">
				<thead>
					<tr className="ddts:border-b ddts:border-stone-200 ddts:text-left ddts:dark:border-stone-800">
						<th className="ddts:w-48 ddts:pb-2 ddts:pr-3 ddts:font-medium ddts:text-stone-500 ddts:dark:text-stone-400">
							{ __( 'Date' ) }
						</th>
						<th className="ddts:pb-2 ddts:pr-3 ddts:font-medium ddts:text-stone-500 ddts:dark:text-stone-400">
							{ __( 'Name' ) }
						</th>
						<th className="ddts:w-10 ddts:pb-2">
							<span className="ddts:sr-only">{ __( 'Remove' ) }</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{ rows.map( ( row ) => (
						<tr
							key={ `${ row.recurring ? 'r' : 'd' }-${ row.key }` }
							className="ddts:border-b ddts:border-stone-150 ddts:last:border-b-0 ddts:dark:border-stone-800/70"
						>
							<td className="ddts:py-2 ddts:pr-3 ddts:align-middle">
								<span
									className={ cn(
										'ddts:inline-flex ddts:items-center ddts:gap-1.5',
										'ddts:text-stone-800 ddts:dark:text-stone-100'
									) }
								>
									{ readable( row.key, row.recurring ) }
									{ row.recurring ? (
										<span
											title={ __( 'Repeats every year' ) }
											className="ddts:inline-flex ddts:items-center ddts:gap-1 ddts:rounded ddts:bg-brand-50 ddts:px-1.5 ddts:py-0.5 ddts:text-[0.6875rem] ddts:font-medium ddts:text-brand-700 ddts:dark:bg-brand-900/40 ddts:dark:text-brand-300"
										>
											<Repeat aria-hidden="true" className="ddts:size-3" />
											{ __( 'every year' ) }
										</span>
									) : null }
								</span>
							</td>

							<td className="ddts:py-1.5 ddts:pr-3 ddts:align-middle">
								{ /* Editable: an imported name is a starting point, and a
								     hand-added closure has none until it is typed. */ }
								<Input
									type="text"
									aria-label={ sprintf(
										/* translators: %s: a blocked date. */
										__( 'Name for %s' ),
										readable( row.key, row.recurring )
									) }
									placeholder={ __( 'Optional name' ) }
									className="ddts:h-8"
									value={ row.label }
									onChange={ ( event ) => onRename( row.key, event.target.value ) }
								/>
							</td>

							<td className="ddts:py-2 ddts:align-middle">
								<button
									type="button"
									aria-label={ sprintf(
										/* translators: %s: a blocked date. */
										__( 'Unblock %s' ),
										readable( row.key, row.recurring )
									) }
									onClick={ () => onRemove( row.key, row.recurring ) }
									className="ddts:flex ddts:size-6 ddts:cursor-pointer ddts:items-center ddts:justify-center ddts:rounded ddts:text-stone-400 ddts:transition-colors ddts:hover:bg-red-50 ddts:hover:text-red-700 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:hover:bg-red-500/15 ddts:dark:hover:text-red-300"
								>
									<X aria-hidden="true" className="ddts:size-3.5" />
								</button>
							</td>
						</tr>
					) ) }
				</tbody>
			</table>
		</div>
	);
}
