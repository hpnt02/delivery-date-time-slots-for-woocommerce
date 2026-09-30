import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { __ } from '@/lib/i18n';
import type { PanelProps } from './panel';

export function PricingPanel( { draft, update }: PanelProps ) {
	const updateFee = ( field: 'slot_fees' | 'weekday_fees', key: string, value: string ) =>
		update( { [ field ]: { ...draft[ field ], [ key ]: Math.max( 0, Number( value ) || 0 ) } } );
	const weekdays = [ __( 'Sunday' ), __( 'Monday' ), __( 'Tuesday' ), __( 'Wednesday' ), __( 'Thursday' ), __( 'Friday' ), __( 'Saturday' ) ];

	return (
		<div className="ddts:space-y-6 ddts:p-6">
			<p className="ddts:text-sm ddts:text-stone-600">{ __( 'Fees are calculated again on the server when checkout totals update. Enter 0 to leave a slot or day free.' ) }</p>
			<section className="ddts:space-y-3">
				<h3 className="ddts:text-sm ddts:font-medium">{ __( 'Fee by delivery slot' ) }</h3>
				<div className="ddts:grid ddts:gap-3">{ draft.time_slots.map( ( slot ) => <label key={ slot.id } className="ddts:flex ddts:items-center ddts:justify-between ddts:gap-4"><span>{ slot.label }</span><Input aria-label={ slot.label } type="number" min="0" step="0.01" className="ddts:w-28" value={ draft.slot_fees[ slot.id ] ?? 0 } onChange={ ( event ) => updateFee( 'slot_fees', slot.id, event.target.value ) } /></label> ) }</div>
			</section>
			<section className="ddts:space-y-3">
				<h3 className="ddts:text-sm ddts:font-medium">{ __( 'Fee by delivery weekday' ) }</h3>
				<div className="ddts:grid ddts:gap-3">{ weekdays.map( ( label, day ) => <label key={ day } className="ddts:flex ddts:items-center ddts:justify-between ddts:gap-4"><span>{ label }</span><Input aria-label={ label } type="number" min="0" step="0.01" className="ddts:w-28" value={ draft.weekday_fees[ String( day ) ] ?? 0 } onChange={ ( event ) => updateFee( 'weekday_fees', String( day ), event.target.value ) } /></label> ) }</div>
			</section>
			<label className="ddts:flex ddts:items-center ddts:justify-between"><span>{ __( 'Tax delivery scheduling fees' ) }</span><Switch checked={ draft.delivery_fee_taxable } onCheckedChange={ ( delivery_fee_taxable ) => update( { delivery_fee_taxable } ) } label={ __( 'Tax delivery scheduling fees' ) } /></label>
		</div>
	);
}
