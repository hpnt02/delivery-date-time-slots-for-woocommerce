import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, CalendarRange } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { __, _n, sprintf } from '@/lib/i18n';
import { useUiStore } from '@/lib/store';
import type { DeliverySettings } from '@/types';
import { diffSettings, useSaveSettings, useSettings } from './useSettings';
import { AVAILABILITY_KEY } from './useAvailability';
import { GeneralPanel } from './GeneralPanel';
import { AvailabilityPanel } from './AvailabilityPanel';
import { TimeSlotsPanel } from './TimeSlotsPanel';
import { BlockedDatesPanel } from './BlockedDatesPanel';
import { DisplayPanel } from './DisplayPanel';
import { NotificationsPanel } from './NotificationsPanel';
import { AdvancedPanel } from './AdvancedPanel';
import { CartRulesPanel } from './CartRulesPanel';
import { PricingPanel } from './PricingPanel';
import { FulfillmentPanel } from './FulfillmentPanel';
import { PreviewPanel } from './PreviewPanel';
import { SettingsSkeleton } from './SettingsSkeleton';
import { SettingsNav } from './SettingsNav';
import { TABS } from './tabs';

export function SettingsPage() {
	const { data, isLoading, isError, error } = useSettings();
	const save = useSaveSettings();
	const queryClient = useQueryClient();
	const activeTab = useUiStore( ( s ) => s.activeTab );
	const setActiveTab = useUiStore( ( s ) => s.setActiveTab );

	const [ draft, setDraft ] = useState< DeliverySettings | null >( null );

	// Re-seed the draft whenever the server copy changes identity (first load,
	// a save response, or a reset). Editing continues from the truth, not a
	// stale local copy.
	useEffect( () => {
		if ( data?.settings ) {
			setDraft( data.settings );
		}
	}, [ data?.settings ] );

	const changed = useMemo(
		() => ( data?.settings && draft ? diffSettings( data.settings, draft ) : {} ),
		[ data?.settings, draft ]
	);

	const changedKeys = Object.keys( changed );
	const dirty = changedKeys.length > 0;

	const handleSave = useCallback( () => {
		if ( ! dirty || save.isPending ) {
			return;
		}

		save.mutate( changed, {
			// The preview reads saved settings, so it is stale the moment a save
			// lands until it refetches.
			onSuccess: () => void queryClient.invalidateQueries( { queryKey: AVAILABILITY_KEY } ),
		} );
	}, [ changed, dirty, queryClient, save ] );

	// Ctrl/Cmd+S is what anyone editing a long form reaches for; without this it
	// triggers the browser's save-page dialog instead.
	useEffect( () => {
		const onKeyDown = ( event: KeyboardEvent ) => {
			if ( ( event.metaKey || event.ctrlKey ) && event.key.toLowerCase() === 's' ) {
				event.preventDefault();
				handleSave();
			}
		};

		window.addEventListener( 'keydown', onKeyDown );

		return () => window.removeEventListener( 'keydown', onKeyDown );
	}, [ handleSave ] );

	// The failure must be tested for first. A request that errors never produces
	// `data`, so a skeleton guard placed above this one matches instead and the
	// screen shimmers for ever — which is what an expired nonce or a revoked
	// capability looked like, with nothing on screen to say so.
	if ( isError ) {
		return (
			<div className="ddts:m-6 ddts:max-w-lg ddts:rounded-lg ddts:border ddts:border-red-200 ddts:bg-red-50 ddts:px-5 ddts:py-4 ddts:dark:border-red-500/30 ddts:dark:bg-red-500/10">
				<p className="ddts:text-[0.875rem] ddts:font-medium ddts:text-red-800 ddts:dark:text-red-200">
					{ __( 'Settings could not be loaded.' ) }
				</p>
				<p className="ddts:mt-1 ddts:text-[0.8125rem] ddts:text-red-700/80 ddts:dark:text-red-300/80">
					{ error instanceof Error ? error.message : '' }
				</p>
				<p className="ddts:mt-3 ddts:text-[0.8125rem] ddts:text-red-700/80 ddts:dark:text-red-300/80">
					{ __( 'Reloading the page usually fixes this. If it does not, check that your account can still manage WooCommerce.' ) }
				</p>
			</div>
		);
	}

	if ( isLoading || ! draft || ! data ) {
		return <SettingsSkeleton />;
	}

	const update = ( patch: Partial< DeliverySettings > ) =>
		setDraft( ( current ) => ( current ? { ...current, ...patch } : current ) );

	const panelProps = { draft, update, meta: data };
	const tab = TABS.find( ( t ) => t.id === activeTab ) ?? TABS[ 0 ]!;
	const discard = () => setDraft( data.settings );

	return (
		<div
			className={ cn(
				'ddts-canvas ddts:min-h-screen',
				// Room for the sticky bar so the danger zone is never trapped under it.
				dirty ? 'ddts:pb-28' : 'ddts:pb-16'
			) }
		>
			<header className="ddts-masthead ddts:border-b ddts:border-stone-200/80 ddts:px-6 ddts:py-7 ddts:dark:border-stone-800">
				<div className="ddts:mx-auto ddts:flex ddts:max-w-7xl ddts:flex-wrap ddts:items-start ddts:justify-between ddts:gap-4">
					<div className="ddts:flex ddts:items-center ddts:gap-3.5">
						{ /* A product mark, not a decorative icon chip: it appears once,
						     at the largest type, and gives the screen an identity. */ }
						<span
							aria-hidden="true"
							className="ddts:flex ddts:size-11 ddts:shrink-0 ddts:items-center ddts:justify-center ddts:rounded-xl ddts:bg-linear-to-br ddts:from-brand-600 ddts:to-brand-800 ddts:text-white ddts:shadow-lift"
						>
							<CalendarRange className="ddts:size-5.5" />
						</span>

						<div>
							<h1 className="ddts-display ddts:text-[1.5rem] ddts:font-semibold ddts:leading-tight ddts:text-stone-900 ddts:dark:text-stone-50">
								{ __( 'Delivery date & time slots' ) }
							</h1>
							<p className="ddts:mt-0.5 ddts:max-w-[62ch] ddts:text-[0.875rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
								{ __( 'Let customers choose when their order arrives.' ) }
							</p>
						</div>
					</div>

					<span
						className={ cn(
							'ddts:inline-flex ddts:items-center ddts:gap-1.5 ddts:rounded-full ddts:py-1 ddts:pl-2 ddts:pr-2.5 ddts:text-[0.75rem] ddts:font-medium',
							draft.enabled
								? 'ddts:bg-emerald-50 ddts:text-emerald-800 ddts:dark:bg-emerald-500/15 ddts:dark:text-emerald-300'
								: 'ddts:bg-stone-200/70 ddts:text-stone-600 ddts:dark:bg-stone-800 ddts:dark:text-stone-400'
						) }
					>
						<span
							aria-hidden="true"
							className={ cn(
								'ddts:size-1.5 ddts:rounded-full',
								draft.enabled ? 'ddts:bg-emerald-500' : 'ddts:bg-stone-400'
							) }
						/>
						{ draft.enabled ? __( 'Live on checkout' ) : __( 'Switched off' ) }
					</span>
				</div>
			</header>

			<div className="ddts:mx-auto ddts:mt-7 ddts:flex ddts:max-w-7xl ddts:flex-col ddts:gap-7 ddts:px-6 ddts:md:flex-row">
				<SettingsNav
					activeId={ tab.id }
					onSelect={ setActiveTab }
					draft={ draft }
					changed={ changed }
				/>

				<main className="ddts:min-w-0 ddts:flex-1">
					<section className="ddts:overflow-hidden ddts:rounded-xl ddts:border ddts:border-stone-200/80 ddts:bg-white ddts:shadow-plate ddts:dark:border-stone-800 ddts:dark:bg-stone-900">
						<div className="ddts:border-b ddts:border-stone-150 ddts:px-6 ddts:py-5 ddts:dark:border-stone-800">
							<h2 className="ddts:text-[0.9375rem] ddts:font-semibold ddts:text-stone-900 ddts:dark:text-stone-50">
								{ tab.label }
							</h2>
							<p className="ddts:mt-0.5 ddts:max-w-[62ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
								{ tab.description }
							</p>
						</div>

						{ /* key on the tab id restarts the cascade on every switch. */ }
						<div className="ddts-stagger" key={ tab.id }>
							{ tab.id === 'general' && <GeneralPanel { ...panelProps } /> }
							{ tab.id === 'availability' && <AvailabilityPanel { ...panelProps } /> }
							{ tab.id === 'slots' && <TimeSlotsPanel { ...panelProps } /> }
							{ tab.id === 'rules' && <CartRulesPanel { ...panelProps } /> }
							{ tab.id === 'pricing' && <PricingPanel { ...panelProps } /> }
							{ tab.id === 'fulfillment' && <FulfillmentPanel { ...panelProps } /> }
							{ tab.id === 'blocked' && <BlockedDatesPanel { ...panelProps } /> }
							{ tab.id === 'display' && <DisplayPanel { ...panelProps } /> }
							{ tab.id === 'notifications' && <NotificationsPanel { ...panelProps } /> }
							{ tab.id === 'advanced' && <AdvancedPanel /> }
						</div>
					</section>

					<div className="ddts:mt-6 ddts:xl:hidden">
						<PreviewPanel dirty={ dirty } />
					</div>
				</main>

				{ /* Third column only where it can breathe; below xl it moves under
				     the settings card rather than squeezing the form. */ }
				<div className="ddts:hidden ddts:w-72 ddts:shrink-0 ddts:xl:block">
					<div className="ddts:sticky ddts:top-8">
						<PreviewPanel dirty={ dirty } />
					</div>
				</div>
			</div>

			{ /* Save lives in a bar that follows the viewport. A button pinned to the
			     top of a five-section form is out of reach exactly when it is needed. */ }
			{ dirty ? (
				<div className="ddts:fixed ddts:inset-x-0 ddts:bottom-0 ddts:z-50 ddts:border-t ddts:border-stone-200 ddts:bg-white/90 ddts:shadow-bar ddts:backdrop-blur-md ddts:dark:border-stone-800 ddts:dark:bg-stone-900/90">
					<div className="ddts:mx-auto ddts:flex ddts:max-w-7xl ddts:items-center ddts:justify-between ddts:gap-4 ddts:px-6 ddts:py-3">
						<p className="ddts:text-[0.8125rem] ddts:text-stone-600 ddts:dark:text-stone-300">
							{ sprintf(
								/* translators: %d: number of changed settings. */
								_n( '%d unsaved change', '%d unsaved changes', changedKeys.length ),
								changedKeys.length
							) }
						</p>

						<div className="ddts:flex ddts:items-center ddts:gap-1">
							<Button variant="ghost" size="sm" onClick={ discard } disabled={ save.isPending }>
								{ __( 'Discard' ) }
							</Button>
							<Button size="sm" onClick={ handleSave } disabled={ save.isPending }>
								{ save.isPending ? (
									<>
										<Loader2 aria-hidden="true" className="ddts:animate-spin" />
										{ __( 'Saving' ) }
									</>
								) : (
									<>
										{ __( 'Save changes' ) }
										<kbd className="ddts:ml-1 ddts:hidden ddts:rounded ddts:bg-white/20 ddts:px-1 ddts:text-[0.6875rem] ddts:font-medium ddts:sm:inline">
											{ __( '⌘S' ) }
										</kbd>
									</>
								) }
							</Button>
						</div>
					</div>
				</div>
			) : null }
		</div>
	);
}
