import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { __ } from '@/lib/i18n';
import type { DeliveryRule } from '@/types';
import type { PanelProps } from './panel';

const ids = ( value: string ) => value.split( ',' ).map( ( x ) => Number.parseInt( x.trim(), 10 ) ).filter( Number.isFinite );
const words = ( value: string ) => value.split( ',' ).map( ( x ) => x.trim() ).filter( Boolean );

export function CartRulesPanel( { draft, update }: PanelProps ) {
	const rules = draft.delivery_rules ?? [];
	const change = ( index: number, patch: Partial< DeliveryRule > ) =>
		update( { delivery_rules: rules.map( ( rule, i ) => i === index ? { ...rule, ...patch } : rule ) } );

	return <div className="ddts:space-y-5 ddts:p-6">
		<p className="ddts:text-sm ddts:leading-relaxed ddts:text-stone-600 ddts:dark:text-stone-300">
			{ __( 'For each product, the rule priority is product, then category, then shipping method. The final schedule is the intersection across the cart.' ) }
		</p>
		{ rules.map( ( rule, index ) => <div key={ index } className="ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:p-4 ddts:dark:border-stone-700">
			<div className="ddts:mb-3 ddts:flex ddts:items-center ddts:justify-between"><strong>{ __( 'Rule' ) } { index + 1 }</strong><Button variant="ghost" size="sm" aria-label={ __( 'Remove rule' ) } onClick={ () => update( { delivery_rules: rules.filter( ( _, i ) => i !== index ) } ) }><Trash2 /></Button></div>
			<div className="ddts:grid ddts:gap-3 ddts:md:grid-cols-2">
				<Field label={ __( 'Product IDs' ) } value={ rule.product_ids.join( ', ' ) } onChange={ v => change( index, { product_ids: ids( v ) } ) } />
				<Field label={ __( 'Category IDs' ) } value={ rule.category_ids.join( ', ' ) } onChange={ v => change( index, { category_ids: ids( v ) } ) } />
				<Field label={ __( 'Shipping method IDs' ) } value={ rule.shipping_methods.join( ', ' ) } onChange={ v => change( index, { shipping_methods: words( v ) } ) } />
				<Field label={ __( 'Shipping zone IDs' ) } value={ rule.shipping_zone_ids.join( ', ' ) } onChange={ v => change( index, { shipping_zone_ids: ids( v ) } ) } />
				<Field label={ __( 'Allowed slot IDs' ) } value={ rule.slot_ids.join( ', ' ) } onChange={ v => change( index, { slot_ids: words( v ) } ) } />
			</div>
		</div> ) }
		<Button variant="outline" onClick={ () => update( { delivery_rules: [ ...rules, { product_ids: [], category_ids: [], shipping_methods: [], shipping_zone_ids: [], slot_ids: draft.time_slots.map( s => s.id ) } ] } ) }><Plus />{ __( 'Add rule' ) }</Button>
	</div>;
}

function Field( { label, value, onChange }: { label: string; value: string; onChange: ( value: string ) => void } ) {
	return <div className="ddts:space-y-1"><Label>{ label }</Label><Input value={ value } placeholder={ __( 'Comma separated' ) } onChange={ e => onChange( e.target.value ) } /></div>;
}
