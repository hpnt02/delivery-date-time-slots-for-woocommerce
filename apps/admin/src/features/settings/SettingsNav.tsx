import { cn } from '@/lib/cn';
import { __ } from '@/lib/i18n';
import type { DeliverySettings } from '@/types';
import { TABS } from './tabs';

interface Props {
	activeId: string;
	onSelect: ( id: string ) => void;
	draft: DeliverySettings;
	/** The diff against the saved settings, so a section can flag its own edits. */
	changed: Partial< DeliverySettings >;
}

/**
 * The section rail.
 *
 * It is a real surface rather than a list of links floating on the canvas:
 * beside a bordered settings card, loose text reads as a caption belonging to
 * the card instead of as the navigation for the page.
 */
export function SettingsNav( { activeId, onSelect, draft, changed }: Props ) {
	return (
		<nav
			aria-label={ __( 'Settings sections' ) }
			className={ cn(
				'ddts:shrink-0 ddts:md:w-60',
				// Below md the rail turns into a scroller, so the card chrome
				// would be a box the content slides out of. Drop it there.
				'ddts:md:sticky ddts:md:top-8 ddts:md:self-start',
				'ddts:md:rounded-xl ddts:md:border ddts:md:border-stone-200/70 ddts:md:bg-white/60',
				'ddts:md:p-2 ddts:md:shadow-plate ddts:md:backdrop-blur-sm',
				'ddts:md:dark:border-stone-800 ddts:md:dark:bg-stone-900/50'
			) }
		>
			<ul
				className={ cn(
					'ddts:m-0 ddts:flex ddts:list-none ddts:flex-row ddts:gap-1 ddts:overflow-x-auto ddts:p-0',
					'ddts:md:flex-col ddts:md:gap-0.5 ddts:md:overflow-visible'
				) }
			>
				{ TABS.map( ( item ) => {
					const Icon = item.icon;
					const active = item.id === activeId;
					const touched = item.fields.some( ( field ) => field in changed );
					// An empty list is worth showing as 0 — it is the state that
					// explains why the storefront is offering nothing.
						const count = item.count ? item.count( draft ) : null;

					return (
						<li key={ item.id } className="ddts:m-0 ddts:shrink-0 ddts:md:shrink">
							<button
								type="button"
								aria-current={ active ? 'page' : undefined }
								onClick={ () => onSelect( item.id ) }
								className={ cn(
									'ddts-press ddts:group ddts:relative ddts:flex ddts:cursor-pointer ddts:md:w-full',
									'ddts:items-center ddts:gap-2.5 ddts:whitespace-nowrap ddts:rounded-lg',
									'ddts:py-1.5 ddts:pl-2 ddts:pr-2.5 ddts:text-[0.875rem]',
									'ddts:focus-visible:outline-none ddts:focus-visible:ring-3 ddts:focus-visible:ring-brand-200',
									active
										? 'ddts:bg-white ddts:font-medium ddts:text-stone-900 ddts:shadow-plate ddts:dark:bg-stone-800/80 ddts:dark:text-stone-50'
										: 'ddts:text-stone-500 ddts:hover:bg-white/70 ddts:hover:text-stone-800 ddts:dark:text-stone-400 ddts:dark:hover:bg-stone-900/60 ddts:dark:hover:text-stone-100'
								) }
							>
								{ /* The indicator is inset rather than flush: on a rounded
								     corner a flush bar looks clipped, which is what made the
								     old one read as a stray mark at the edge. */ }
								<span
									aria-hidden="true"
									className={ cn(
										'ddts:absolute ddts:left-0.5 ddts:top-1/2 ddts:w-0.5 ddts:-translate-y-1/2 ddts:rounded-full ddts:bg-brand-600',
										'ddts:transition-all ddts:duration-200',
										active ? 'ddts:h-5 ddts:opacity-100' : 'ddts:h-0 ddts:opacity-0'
									) }
								/>

								{ /* A filled chip is what separates the active row at a
								     glance; the label alone changes only in weight. */ }
								<span
									aria-hidden="true"
									className={ cn(
										'ddts:flex ddts:size-7 ddts:shrink-0 ddts:items-center ddts:justify-center',
										'ddts:rounded-md ddts:transition-colors ddts:duration-200',
										active
											? 'ddts:bg-linear-to-br ddts:from-brand-500 ddts:to-brand-700 ddts:text-white ddts:shadow-plate'
											: cn(
													'ddts:bg-stone-100 ddts:text-stone-500',
													'ddts:group-hover:bg-brand-50 ddts:group-hover:text-brand-700',
													'ddts:dark:bg-stone-800 ddts:dark:text-stone-400',
													'ddts:dark:group-hover:bg-brand-900/40 ddts:dark:group-hover:text-brand-300'
											  )
									) }
								>
									<Icon className="ddts:size-4" />
								</span>

								<span className="ddts:flex-1 ddts:text-left">{ item.label }</span>

								{ touched ? (
									<span
										className="ddts:size-1.5 ddts:shrink-0 ddts:rounded-full ddts:bg-brand-600"
										title={ __( 'Unsaved changes in this section' ) }
									/>
								) : count !== null ? (
									<span
										/* Decoration: it repeats what the section itself
										   lists, and counted into the button name it would
										   read as "Time slots 3" with no unit. */
										aria-hidden="true"
										className={ cn(
											'ddts:shrink-0 ddts:rounded-full ddts:px-1.5 ddts:py-0.5',
											'ddts:text-[0.6875rem] ddts:font-medium ddts:tabular-nums',
											active
												? 'ddts:bg-brand-50 ddts:text-brand-700 ddts:dark:bg-brand-900/40 ddts:dark:text-brand-300'
												: 'ddts:bg-stone-100 ddts:text-stone-500 ddts:dark:bg-stone-800 ddts:dark:text-stone-400'
										) }
									>
										{ count }
									</span>
								) : null }
							</button>
						</li>
					);
				} ) }
			</ul>
		</nav>
	);
}
