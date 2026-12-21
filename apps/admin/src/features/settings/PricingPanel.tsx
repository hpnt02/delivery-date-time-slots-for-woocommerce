import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { __ } from '@/lib/i18n';
import type { PanelProps } from './panel';

export function PricingPanel( { draft, update }: PanelProps ) {
	const updateFee = ( field: 'slot_fees' | 'weekday_fees', key: string, value: string ) =>
		update( { [ field ]: { ...draft[ field ], [ key ]: Math.max( 0, Number( value ) || 0 ) } } );
	const weekdays = [ __( 'Sunday' ), __( 'Monday' ), __( 'Tuesday' ), __( 'Wednesday' ), __( 'Thursday' ), __( 'Friday' ), __( 'Saturday' ) ];

	return (
		<div className="fd:space-y-6 fd:p-6">
			<p className="fd:text-sm fd:text-slate-600">{ __( 'Fees are calculated again on the server when checkout totals update. Enter 0 to leave a slot or day free.' ) }</p>
			<section className="fd:space-y-3">
				<h3 className="fd:text-sm fd:font-medium">{ __( 'Fee by delivery slot' ) }</h3>
				<div className="fd:grid fd:gap-3">{ draft.time_slots.map( ( slot ) => <label key={ slot.id } className="fd:flex fd:items-center fd:justify-between fd:gap-4"><span>{ slot.label }</span><Input aria-label={ slot.label } type="number" min="0" step="0.01" className="fd:w-28" value={ draft.slot_fees[ slot.id ] ?? 0 } onChange={ ( event ) => updateFee( 'slot_fees', slot.id, event.target.value ) } /></label> ) }</div>
			</section>
			<section className="fd:space-y-3">
				<h3 className="fd:text-sm fd:font-medium">{ __( 'Fee by delivery weekday' ) }</h3>
				<div className="fd:grid fd:gap-3">{ weekdays.map( ( label, day ) => <label key={ day } className="fd:flex fd:items-center fd:justify-between fd:gap-4"><span>{ label }</span><Input aria-label={ label } type="number" min="0" step="0.01" className="fd:w-28" value={ draft.weekday_fees[ String( day ) ] ?? 0 } onChange={ ( event ) => updateFee( 'weekday_fees', String( day ), event.target.value ) } /></label> ) }</div>
			</section>
			<label className="fd:flex fd:items-center fd:justify-between"><span>{ __( 'Tax delivery scheduling fees' ) }</span><Switch checked={ draft.delivery_fee_taxable } onCheckedChange={ ( delivery_fee_taxable ) => update( { delivery_fee_taxable } ) } label={ __( 'Tax delivery scheduling fees' ) } /></label>
			<label className="fd:flex fd:items-center fd:justify-between fd:gap-4">
				<span>
					<span className="fd:block">{ __( 'Also charge these fees on pickup orders' ) }</span>
					<span className="fd:block fd:text-xs fd:text-slate-500">{ __( 'Off: a shopper collecting from a store pays no slot or weekday surcharge.' ) }</span>
				</span>
				<Switch checked={ draft.fees_on_pickup } onCheckedChange={ ( fees_on_pickup ) => update( { fees_on_pickup } ) } label={ __( 'Also charge these fees on pickup orders' ) } />
			</label>
		</div>
	);
}
