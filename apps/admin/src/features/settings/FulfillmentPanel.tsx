import { ArrowLeftRight, MapPin, Plus, Store, Trash2, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { __ } from '@/lib/i18n';
import { SettingRow } from './SettingRow';
import type { PanelProps } from './panel';
import type { FulfillmentMode, PickupLocation } from '@/types';

export function FulfillmentPanel( { draft, update }: PanelProps ) {
	const save = ( locations: PickupLocation[] ) => update( { pickup_locations: locations } );
	const add = () => save( [ ...draft.pickup_locations, { id: 'pickup-' + Date.now(), label: '', address: '', slot_ids: [], capacity: 0 } ] );
	const change = ( index: number, patch: Partial<PickupLocation> ) => save( draft.pickup_locations.map( ( location, i ) => i === index ? { ...location, ...patch } : location ) );

	const woo = draft.fulfillment_mode === 'woocommerce';
	// One of the two must stay on, or no order could ever be placed.
	const pickupUsable = draft.pickup_enabled && draft.pickup_locations.length > 0;
	const lockDelivery = draft.delivery_enabled && ! pickupUsable;
	const lockPickup = draft.pickup_enabled && ! draft.delivery_enabled;

	return (
		<>
			<SettingRow
				icon={ ArrowLeftRight }
				label={ __( 'Delivery or pickup is chosen in' ) }
				description={
					woo
						? __( 'Shoppers pick a shipping option in WooCommerce. A pickup method there (Local pickup) switches the calendar to your pickup locations.' )
						: __( 'Shoppers pick delivery or a pickup location in the calendar. WooCommerce shipping options are matched to it: pickup gets one free “Pickup” rate, delivery hides WooCommerce pickup methods.' )
				}
			>
				<Select
					aria-label={ __( 'Delivery or pickup is chosen in' ) }
					value={ draft.fulfillment_mode }
					onChange={ ( event ) => update( { fulfillment_mode: event.target.value as FulfillmentMode } ) }
					options={ [
						{ value: 'plugin', label: __( 'Flexa Delivery calendar' ) },
						{ value: 'woocommerce', label: __( 'WooCommerce shipping options' ) },
					] }
				/>
			</SettingRow>

			{ ! woo && (
				<>
					<SettingRow
						icon={ Truck }
						label={ __( 'Offer delivery' ) }
						description={ lockDelivery ? __( 'Turn on pickup and add a pickup location before switching delivery off.' ) : undefined }
					>
						<Switch
							disabled={ lockDelivery }
							checked={ draft.delivery_enabled }
							onCheckedChange={ ( delivery_enabled ) => update( { delivery_enabled } ) }
							label={ __( 'Offer delivery' ) }
						/>
					</SettingRow>

					<SettingRow
						icon={ Store }
						label={ __( 'Offer pickup' ) }
						description={ lockPickup ? __( 'Turn delivery back on before switching pickup off.' ) : __( 'When off, WooCommerce pickup methods are hidden at checkout as well.' ) }
					>
						<Switch
							disabled={ lockPickup }
							checked={ draft.pickup_enabled }
							onCheckedChange={ ( pickup_enabled ) => update( { pickup_enabled } ) }
							label={ __( 'Offer pickup' ) }
						/>
					</SettingRow>
				</>
			) }

			<div className="fd:space-y-3 fd:px-5 fd:py-4">
				<div className="fd:flex fd:items-center fd:gap-3">
					<span
						aria-hidden="true"
						className="fd:flex fd:size-10 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg fd:bg-slate-100 fd:text-slate-600 fd:dark:bg-white/10 fd:dark:text-slate-300"
					>
						<MapPin className="fd:size-4" />
					</span>
					<div className="fd:min-w-0 fd:flex-1">
						<div className="fd:text-sm fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">
							{ __( 'Pickup locations' ) }
						</div>
						<p className="fd:mt-0.5 fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">
							{ __( 'Each pickup location has its own slot capacity. Leave capacity at 0 for unlimited.' ) }
						</p>
					</div>
					<Button variant="outline" size="sm" onClick={ add }>
						<Plus aria-hidden="true" />
						{ __( 'Add pickup location' ) }
					</Button>
				</div>

				{ draft.pickup_locations.map( ( location, index ) => (
					<div
						key={ location.id }
						className="fd:grid fd:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_7rem_auto] fd:items-center fd:gap-3 fd:rounded-lg fd:border fd:border-slate-200 fd:bg-slate-50/60 fd:p-3 fd:dark:border-slate-700 fd:dark:bg-white/5"
					>
						<Input aria-label={ __( 'Pickup location name' ) } value={ location.label } placeholder={ __( 'Location name' ) } onChange={ e => change( index, { label: e.target.value } ) } />
						<Input aria-label={ __( 'Pickup location address' ) } value={ location.address ?? '' } placeholder={ __( 'Street address (optional)' ) } onChange={ e => change( index, { address: e.target.value } ) } />
						<Input aria-label={ __( 'Pickup capacity' ) } type="number" min="0" value={ String( location.capacity ) } onChange={ e => change( index, { capacity: Math.max( 0, Number( e.target.value ) || 0 ) } ) } />
						<Button variant="ghost" size="icon" aria-label={ __( 'Remove' ) } title={ __( 'Remove' ) } onClick={ () => save( draft.pickup_locations.filter( ( _, i ) => i !== index ) ) }>
							<Trash2 aria-hidden="true" />
						</Button>
						<Input className="fd:col-span-4" aria-label={ __( 'Allowed slot ids' ) } value={ location.slot_ids.join( ', ' ) } placeholder={ __( 'Allowed slot ids, comma-separated; blank uses all slots' ) } onChange={ e => change( index, { slot_ids: e.target.value.split( ',' ).map( x => x.trim() ).filter( Boolean ) } ) } />
					</div>
				) ) }
			</div>
		</>
	);
}
