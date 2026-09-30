/**
 * Thin wrapper over @wordpress/i18n's globals.
 *
 * Only ever call these with string *literals* — makepot extracts statically, so
 * __( someVariable ) produces no .pot entry and ships untranslated.
 */
type WpI18n = {
	__: ( text: string, domain?: string ) => string;
	_x: ( text: string, context: string, domain?: string ) => string;
	_n: ( single: string, plural: string, n: number, domain?: string ) => string;
	sprintf: ( format: string, ...args: unknown[] ) => string;
};

const wp = ( window as unknown as { wp?: { i18n?: WpI18n } } ).wp;
const i18n = wp?.i18n;

export const DOMAIN = 'delivery-date-time-slots-for-woocommerce';

export const __ = ( text: string ): string => i18n?.__( text, DOMAIN ) ?? text;

export const _x = ( text: string, context: string ): string =>
	i18n?._x( text, context, DOMAIN ) ?? text;

export const _n = ( single: string, plural: string, n: number ): string =>
	i18n?._n( single, plural, n, DOMAIN ) ?? ( 1 === n ? single : plural );

export const sprintf = ( format: string, ...args: unknown[] ): string =>
	i18n?.sprintf( format, ...args ) ??
	args.reduce< string >( ( acc, arg ) => acc.replace( /%[sd]/, String( arg ) ), format );
