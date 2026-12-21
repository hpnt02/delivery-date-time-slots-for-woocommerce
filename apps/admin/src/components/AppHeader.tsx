import type { ReactNode } from 'react';
import { CalendarRange, ClipboardList } from 'lucide-react';
import { cn } from '@/lib/cn';
import { __ } from '@/lib/i18n';
import { GROUPS, type GroupId } from '@/features/settings/tabs';

export type Destination = 'operations' | GroupId;

interface Props {
	status?: ReactNode;
	/** The tab on screen. */
	current: Destination;
	onSelect: ( target: Destination ) => void;
}

/**
 * Underline marks the open tab; a soft pill on hover. The label sits in its own
 * span so the hover background does not touch the underline.
 */
const tabClass = ( active: boolean ) =>
	cn(
		'fd:group fd:inline-flex fd:cursor-pointer fd:items-stretch fd:whitespace-nowrap fd:border-0 fd:border-b-2 fd:border-solid fd:bg-transparent fd:px-0 fd:pt-1 fd:pb-1.5 fd:text-sm fd:font-medium fd:transition-colors fd:focus:shadow-none',
		active
			? 'fd:border-brand-500 fd:text-brand-600 fd:dark:text-brand-300'
			: 'fd:border-transparent fd:text-slate-500 fd:hover:text-brand-600 fd:dark:text-slate-400 fd:dark:hover:text-brand-300'
	);

const tabInner = ( active: boolean ) =>
	cn(
		'fd:inline-flex fd:items-center fd:gap-2 fd:rounded-md fd:px-2.5 fd:py-1.5 fd:transition-colors',
		active
			? 'fd:group-hover:bg-brand-50 fd:dark:group-hover:bg-brand-500/15'
			: 'fd:group-hover:bg-brand-50 fd:dark:group-hover:bg-brand-500/15'
	);

/**
 * Brand strip and the tabs of the single Flexa Delivery screen.
 *
 * Delivery operations comes first because it is the screen opened every day;
 * the settings groups follow after a divider.
 */
export function AppHeader( { status, current, onSelect }: Props ) {
	const tabs: Array< { id: Destination; label: string; icon: typeof ClipboardList } > = [
		{ id: 'operations', label: __( 'Delivery operations' ), icon: ClipboardList },
		...GROUPS.map( ( g ) => ( { id: g.id, label: g.label, icon: g.icon } ) ),
	];

	return (
		<div className="fd-masthead fd:border-b fd:border-slate-200 fd:dark:border-slate-700">
			<div className="fd:mx-auto fd:flex fd:max-w-7xl fd:items-center fd:gap-4 fd:px-6 fd:pt-3">
				<span
					aria-hidden="true"
					className="fd:flex fd:size-10 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg fd:bg-brand-500 fd:text-white fd:shadow-sm"
				>
					<CalendarRange className="fd:size-5" />
				</span>
				<div className="fd:leading-tight">
					<div className="fd:text-sm fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">
						{ __( 'Flexa Delivery' ) }
					</div>
					<div className="fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">
						{ __( 'for WooCommerce' ) }
					</div>
				</div>
				{ status ? <div className="fd:ml-auto">{ status }</div> : null }
			</div>

			<nav
				aria-label={ __( 'Flexa Delivery screens' ) }
				className="fd-no-scrollbar fd:mx-auto fd:flex fd:max-w-7xl fd:items-stretch fd:gap-2 fd:overflow-x-auto fd:overflow-y-hidden fd:px-4 fd:pt-2"
			>
				{ tabs.map( ( tab, index ) => (
					<span key={ tab.id } className="fd:flex fd:items-stretch fd:gap-2">
						{ 1 === index ? (
							<span aria-hidden="true" className="fd:mx-2 fd:my-3 fd:w-px fd:shrink-0 fd:bg-slate-200 fd:dark:bg-slate-700" />
						) : null }
						<button
							type="button"
							aria-current={ current === tab.id ? 'page' : undefined }
							onClick={ () => onSelect( tab.id ) }
							className={ tabClass( current === tab.id ) }
						>
							<span className={ tabInner( current === tab.id ) }>
								<tab.icon aria-hidden="true" className="fd:size-4" />
								{ tab.label }
							</span>
						</button>
					</span>
				) ) }
			</nav>
		</div>
	);
}
