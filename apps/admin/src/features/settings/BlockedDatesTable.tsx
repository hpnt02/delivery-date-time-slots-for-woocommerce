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
		<div className="fd:mt-4 fd:overflow-x-auto">
			<table className="fd:w-full fd:border-collapse fd:text-[0.8125rem]">
				<thead>
					<tr className="fd:border-b fd:border-slate-200 fd:text-left fd:dark:border-slate-800">
						<th className="fd:w-48 fd:pb-2 fd:pr-3 fd:font-medium fd:text-slate-500 fd:dark:text-slate-400">
							{ __( 'Date' ) }
						</th>
						<th className="fd:pb-2 fd:pr-3 fd:font-medium fd:text-slate-500 fd:dark:text-slate-400">
							{ __( 'Name' ) }
						</th>
						<th className="fd:w-10 fd:pb-2">
							<span className="fd:sr-only">{ __( 'Remove' ) }</span>
						</th>
					</tr>
				</thead>
				<tbody>
					{ rows.map( ( row ) => (
						<tr
							key={ `${ row.recurring ? 'r' : 'd' }-${ row.key }` }
							className="fd:border-b fd:border-slate-150 fd:last:border-b-0 fd:dark:border-slate-800/70"
						>
							<td className="fd:py-2 fd:pr-3 fd:align-middle">
								<span
									className={ cn(
										'fd:inline-flex fd:items-center fd:gap-1.5',
										'fd:text-slate-800 fd:dark:text-slate-100'
									) }
								>
									{ readable( row.key, row.recurring ) }
									{ row.recurring ? (
										<span
											title={ __( 'Repeats every year' ) }
											className="fd:inline-flex fd:items-center fd:gap-1 fd:rounded fd:bg-brand-50 fd:px-1.5 fd:py-0.5 fd:text-[0.6875rem] fd:font-medium fd:text-brand-700 fd:dark:bg-brand-900/40 fd:dark:text-brand-300"
										>
											<Repeat aria-hidden="true" className="fd:size-3" />
											{ __( 'every year' ) }
										</span>
									) : null }
								</span>
							</td>

							<td className="fd:py-1.5 fd:pr-3 fd:align-middle">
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
									className="fd:h-8"
									value={ row.label }
									onChange={ ( event ) => onRename( row.key, event.target.value ) }
								/>
							</td>

							<td className="fd:py-2 fd:align-middle">
								<button
									type="button"
									aria-label={ sprintf(
										/* translators: %s: a blocked date. */
										__( 'Unblock %s' ),
										readable( row.key, row.recurring )
									) }
									onClick={ () => onRemove( row.key, row.recurring ) }
									className="fd:flex fd:size-6 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded fd:text-slate-400 fd:transition-colors fd:hover:bg-red-50 fd:hover:text-red-700 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:hover:bg-red-500/15 fd:dark:hover:text-red-300"
								>
									<X aria-hidden="true" className="fd:size-3.5" />
								</button>
							</td>
						</tr>
					) ) }
				</tbody>
			</table>
		</div>
	);
}
