import { ArrowRight, GitMerge, Plus, Trash2 } from 'lucide-react';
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

	const addRule = () => update( { delivery_rules: [ ...rules, { product_ids: [], category_ids: [], shipping_methods: [], shipping_zone_ids: [], slot_ids: draft.time_slots.map( s => s.id ) } ] } );

	if ( rules.length === 0 ) {
		return <EmptyRules onAdd={ addRule } />;
	}

	return <div className="fd:space-y-5 fd:p-6">
		<p className="fd:text-sm fd:leading-relaxed fd:text-slate-600 fd:dark:text-slate-300">
			{ __( 'For each product, the rule priority is product, then category, then shipping method. The final schedule is the intersection across the cart.' ) }
		</p>
		{ rules.map( ( rule, index ) => <div key={ index } className="fd:rounded-lg fd:border fd:border-slate-200 fd:p-4 fd:dark:border-slate-700">
			<div className="fd:mb-3 fd:flex fd:items-center fd:justify-between"><strong>{ __( 'Rule' ) } { index + 1 }</strong><Button variant="ghost" size="sm" aria-label={ __( 'Remove rule' ) } onClick={ () => update( { delivery_rules: rules.filter( ( _, i ) => i !== index ) } ) }><Trash2 /></Button></div>
			<div className="fd:grid fd:gap-3 fd:md:grid-cols-2">
				<Field label={ __( 'Product IDs' ) } value={ rule.product_ids.join( ', ' ) } onChange={ v => change( index, { product_ids: ids( v ) } ) } />
				<Field label={ __( 'Category IDs' ) } value={ rule.category_ids.join( ', ' ) } onChange={ v => change( index, { category_ids: ids( v ) } ) } />
				<Field label={ __( 'Shipping method IDs' ) } value={ rule.shipping_methods.join( ', ' ) } onChange={ v => change( index, { shipping_methods: words( v ) } ) } />
				<Field label={ __( 'Shipping zone IDs' ) } value={ rule.shipping_zone_ids.join( ', ' ) } onChange={ v => change( index, { shipping_zone_ids: ids( v ) } ) } />
				<Field label={ __( 'Allowed slot IDs' ) } value={ rule.slot_ids.join( ', ' ) } onChange={ v => change( index, { slot_ids: words( v ) } ) } />
			</div>
		</div> ) }
		<Button variant="outline" onClick={ addRule }><Plus />{ __( 'Add rule' ) }</Button>
	</div>;
}

function Field( { label, value, onChange }: { label: string; value: string; onChange: ( value: string ) => void } ) {
	return <div className="fd:space-y-1"><Label>{ label }</Label><Input value={ value } placeholder={ __( 'Comma separated' ) } onChange={ e => onChange( e.target.value ) } /></div>;
}

/** What a rule does, shown before the first one exists. */
function EmptyRules( { onAdd }: { onAdd: () => void } ) {
	const steps = [
		{ label: __( 'Product' ), note: __( 'most specific' ) },
		{ label: __( 'Category' ), note: __( 'if no product rule' ) },
		{ label: __( 'Shipping method' ), note: __( 'fallback' ) },
	];

	// Flex column rather than auto margins: wp-admin resets p/ol margins unlayered.
	return <div className="fd:flex fd:flex-col fd:items-center fd:gap-1 fd:px-6 fd:pt-10 fd:pb-8 fd:text-center">
		<span aria-hidden="true" className="fd:mb-3 fd:inline-flex fd:size-14 fd:items-center fd:justify-center fd:rounded-full fd:bg-brand-50 fd:text-brand-600 fd:dark:bg-brand-500/15 fd:dark:text-brand-300"><GitMerge className="fd:size-6" /></span>
		<h3 className="fd:text-base fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">{ __( 'No cart rules yet' ) }</h3>
		<div className="fd:max-w-md fd:text-sm fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">{ __( 'Every product can use every open day and slot. Add a rule when some items need a different schedule.' ) }</div>
		<div className="fd:mt-5 fd:flex fd:flex-wrap fd:items-center fd:justify-center fd:gap-2">
			{ steps.map( ( step, i ) => <div key={ step.label } className="fd:flex fd:items-center fd:gap-2">
				{ i > 0 ? <ArrowRight aria-hidden="true" className="fd:size-4 fd:text-slate-400" /> : null }
				<span className="fd:flex fd:items-center fd:gap-2 fd:rounded-lg fd:border fd:border-solid fd:border-slate-200 fd:bg-slate-50 fd:px-3 fd:py-2 fd:text-left fd:dark:border-slate-700 fd:dark:bg-white/5">
					<span aria-hidden="true" className="fd:flex fd:size-5.5 fd:items-center fd:justify-center fd:rounded-full fd:bg-brand-500 fd:text-xs fd:font-semibold fd:text-white">{ i + 1 }</span>
					<span className="fd:leading-tight"><span className="fd:block fd:text-sm fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">{ step.label }</span><span className="fd:block fd:text-[0.6875rem] fd:text-slate-500">{ step.note }</span></span>
				</span>
			</div> ) }
		</div>
		<div className="fd:mt-5 fd:max-w-lg fd:rounded-lg fd:border fd:border-dashed fd:border-slate-300 fd:px-4 fd:py-3 fd:text-left fd:text-[0.8125rem] fd:text-slate-600 fd:dark:border-slate-600 fd:dark:text-slate-300">{ __( 'Each item uses its most specific rule. With several items in the cart, the customer only sees the days and slots every item allows.' ) }</div>
		<Button className="fd:mt-5" onClick={ onAdd }><Plus />{ __( 'Add rule' ) }</Button>
	</div>;
}
