import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Save } from 'lucide-react';
import { AppHeader, type Destination } from '@/components/AppHeader';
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
import { GROUPS, TABS } from './tabs';
import { SetupChecklist } from './SetupChecklist';

export function SettingsPage( {
	active = true,
	onNavigate,
}: {
	/** False while another tab is on screen; the page stays mounted to keep the draft. */
	active?: boolean;
	onNavigate: ( target: Destination ) => void;
} ) {
	const { data, isLoading, isError, error } = useSettings();
	const save = useSaveSettings();
	const queryClient = useQueryClient();
	const activeTab = useUiStore( ( s ) => s.activeTab );
	const setActiveTab = useUiStore( ( s ) => s.setActiveTab );

	const [ draft, setDraft ] = useState< DeliverySettings | null >( null );

	// Whether the title row is pinned under the admin bar, to give it a
	// background and edge only while content scrolls beneath it.
	const [ stuck, setStuck ] = useState( false );
	useEffect( () => {
		const onScroll = () => setStuck( window.scrollY > 140 );
		onScroll();
		window.addEventListener( 'scroll', onScroll, { passive: true } );
		return () => window.removeEventListener( 'scroll', onScroll );
	}, [] );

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
			if ( active && ( event.metaKey || event.ctrlKey ) && event.key.toLowerCase() === 's' ) {
				event.preventDefault();
				handleSave();
			}
		};

		window.addEventListener( 'keydown', onKeyDown );

		return () => window.removeEventListener( 'keydown', onKeyDown );
	}, [ active, handleSave ] );

	// The failure must be tested for first. A request that errors never produces
	// `data`, so a skeleton guard placed above this one matches instead and the
	// screen shimmers for ever — which is what an expired nonce or a revoked
	// capability looked like, with nothing on screen to say so.
	if ( isError ) {
		return (
			<div className="fd:m-6 fd:max-w-lg fd:rounded-lg fd:border fd:border-red-200 fd:bg-red-50 fd:px-5 fd:py-4 fd:dark:border-red-500/30 fd:dark:bg-red-500/10">
				<p className="fd:text-[0.875rem] fd:font-medium fd:text-red-800 fd:dark:text-red-200">
					{ __( 'Settings could not be loaded.' ) }
				</p>
				<p className="fd:mt-1 fd:text-[0.8125rem] fd:text-red-700/80 fd:dark:text-red-300/80">
					{ error instanceof Error ? error.message : '' }
				</p>
				<p className="fd:mt-3 fd:text-[0.8125rem] fd:text-red-700/80 fd:dark:text-red-300/80">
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
	const group = GROUPS.find( ( g ) => g.id === tab.group ) ?? GROUPS[ 0 ]!;
	const sections = TABS.filter( ( t ) => t.group === group.id );
	const discard = () => setDraft( data.settings );

	return (
		<div className="fd-canvas fd:min-h-screen fd:pb-12 fd:text-slate-900 fd:dark:text-slate-100">
			<AppHeader
				current={ group.id }
				onSelect={ onNavigate }
				status={
					<span
						className={ cn(
							'fd:inline-flex fd:items-center fd:gap-1.5 fd:rounded-full fd:py-1 fd:pl-2 fd:pr-2.5 fd:text-xs fd:font-medium',
							draft.enabled
								? 'fd:bg-emerald-50 fd:text-emerald-700 fd:dark:bg-emerald-500/15 fd:dark:text-emerald-300'
								: 'fd:bg-slate-100 fd:text-slate-600 fd:dark:bg-white/10 fd:dark:text-slate-300'
						) }
					>
						<span
							aria-hidden="true"
							className={ cn(
								'fd:size-1.5 fd:rounded-full',
								draft.enabled ? 'fd:bg-emerald-500' : 'fd:bg-slate-400'
							) }
						/>
						{ draft.enabled ? __( 'Live on checkout' ) : __( 'Switched off' ) }
					</span>
				}
			/>

			{ /* The group's title, with saving at the top right. The row sticks
			     under the admin bar so Save stays in reach on long sections. */ }
			<div
				className={ cn(
					'fd:sticky fd:top-8 fd:z-20 fd:mb-2 fd:border-0 fd:border-b fd:border-solid fd:transition-[background-color,border-color,box-shadow]',
					stuck && active
						? 'fd:border-slate-200 fd:bg-white fd:shadow-sm fd:dark:border-slate-700 fd:dark:bg-slate-900'
						: 'fd-canvas fd:border-transparent'
				) }
			>
				<div className="fd:mx-auto fd:flex fd:max-w-7xl fd:flex-wrap fd:items-center fd:justify-between fd:gap-4 fd:px-6 fd:pt-6 fd:pb-4">
					<div className="fd:space-y-1">
						<h1 className="fd:text-2xl fd:font-bold fd:text-slate-900 fd:dark:text-slate-50">{ group.label }</h1>
						<p className="fd:text-sm fd:text-slate-600 fd:dark:text-slate-400">{ group.description }</p>
					</div>

					<div className="fd:flex fd:items-center fd:gap-2">
						{ dirty ? (
							<>
								<span className="fd:inline-flex fd:items-center fd:gap-1.5 fd:rounded-full fd:bg-amber-50 fd:px-2.5 fd:py-1 fd:text-xs fd:font-medium fd:text-amber-800 fd:dark:bg-amber-500/15 fd:dark:text-amber-300">
									<span aria-hidden="true" className="fd:size-1.5 fd:rounded-full fd:bg-amber-500" />
									{ sprintf(
										/* translators: %d: number of changed settings. */
										_n( '%d unsaved change', '%d unsaved changes', changedKeys.length ),
										changedKeys.length
									) }
								</span>
								<Button variant="ghost" onClick={ discard } disabled={ save.isPending }>
									{ __( 'Discard' ) }
								</Button>
							</>
						) : null }
						<Button onClick={ handleSave } disabled={ ! dirty || save.isPending }>
							{ save.isPending ? (
								<Loader2 aria-hidden="true" className="fd:animate-spin" />
							) : (
								<Save aria-hidden="true" />
							) }
							{ save.isPending ? __( 'Saving' ) : __( 'Save settings' ) }
						</Button>
					</div>
				</div>
			</div>

			<div className="fd:mx-auto fd:max-w-7xl fd:px-6">
				<SetupChecklist settings={ data.settings } onGo={ setActiveTab } />
			</div>

			<div className="fd:mx-auto fd:flex fd:max-w-7xl fd:flex-col fd:gap-6 fd:px-6 fd:md:flex-row">
				{ /* A group with a single section needs no side list. */ }
				{ sections.length > 1 ? (
					<SettingsNav
						items={ sections }
						activeId={ tab.id }
						onSelect={ setActiveTab }
						draft={ draft }
						changed={ changed }
					/>
				) : null }

				<main className="fd:min-w-0 fd:flex-1">
					<section className="fd:overflow-hidden fd:rounded-xl fd:border fd:border-slate-200 fd:bg-white fd:shadow-sm fd:dark:border-slate-700 fd:dark:bg-slate-800">
						<div className="fd:flex fd:items-start fd:gap-3 fd:border-b fd:border-slate-100 fd:bg-slate-50/60 fd:px-5 fd:py-4 fd:dark:border-slate-700 fd:dark:bg-white/5">
							<span
								aria-hidden="true"
								className="fd:flex fd:size-10 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg fd:bg-brand-50 fd:text-brand-600 fd:dark:bg-brand-500/15 fd:dark:text-brand-300"
							>
								<tab.icon className="fd:size-5" />
							</span>
							<div className="fd:min-w-0 fd:space-y-0.5">
								<h2 className="fd:text-base fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">
									{ tab.label }
								</h2>
								<p className="fd:text-sm fd:text-slate-500 fd:dark:text-slate-400">{ tab.description }</p>
							</div>
						</div>

						{ /* key on the tab id restarts the cascade on every switch. */ }
						<div className="fd-stagger" key={ tab.id }>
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

					{ tab.preview ? (
						<div className="fd:mt-6 fd:xl:hidden">
							<PreviewPanel dirty={ dirty } />
						</div>
					) : null }
				</main>

				{ /* The storefront preview only beside sections that change the
				     calendar; elsewhere the form gets the full width. */ }
				{ tab.preview ? (
					<div className="fd:hidden fd:w-72 fd:shrink-0 fd:xl:block">
						{ /* Below the sticky title row (admin bar + ~6.5rem). */ }
						<div className="fd:sticky fd:top-36">
							<PreviewPanel dirty={ dirty } />
						</div>
					</div>
				) : null }
			</div>
		</div>
	);
}
