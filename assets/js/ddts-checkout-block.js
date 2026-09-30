/**
 * Checkout Block wrapper.
 *
 * This does NOT reimplement the picker — it mounts the same island the classic
 * checkout uses and lets it write to the WooCommerce session through
 * /ddts/v1/selection. The Store API hook then validates that session server-side,
 * so the block and the classic checkout enforce one identical rule set.
 *
 * Written against the globals WooCommerce already prints (wc.blocksCheckout,
 * wp.element, wp.i18n) rather than importing @woocommerce/blocks-checkout, which
 * keeps the plugin free of a JavaScript build step for the storefront.
 */
( function () {
	'use strict';

	var wc = window.wc || {};
	var blocksCheckout = wc.blocksCheckout;
	var element = window.wp && window.wp.element;
	var i18n = window.wp && window.wp.i18n;

	if ( ! blocksCheckout || ! blocksCheckout.registerCheckoutBlock || ! element ) {
		return;
	}

	var createElement = element.createElement;
	var useRef = element.useRef;
	var useEffect = element.useEffect;
	var useState = element.useState;

	var __ = i18n ? i18n.__ : function ( text ) {
		return text;
	};

	var settings = window.ddtsData || {};

	function DeliveryField( props ) {
		var containerRef = useRef( null );
		var stateRef = useRef( { date: '', slot_id: '' } );
		var validation = props.checkoutExtensionData;
		var setState = useState( 0 )[ 1 ];

		useEffect( function () {
			var node = containerRef.current;

			if ( ! node || ! window.DDTS ) {
				return undefined;
			}

			var picker = window.DDTS.mount( node, {
				onChange: function ( value ) {
					stateRef.current = value;
					// Re-render so the parent block reflects the choice; the island
					// owns its own DOM, this only refreshes the surrounding chrome.
					setState( function ( n ) {
						return n + 1;
					} );
				},
				// The block's cart is a client-side cache, so a fee the server has
				// just recalculated is invisible to it. extensionCartUpdate posts to
				// /cart/extensions for the 'ddts' namespace StoreApi registers, and
				// the response carries the refreshed totals.
				onSaved: function () {
					if ( typeof blocksCheckout.extensionCartUpdate !== 'function' ) {
						return undefined;
					}

					return blocksCheckout.extensionCartUpdate( {
						namespace: 'ddts',
						data: {},
					} );
				},
			} );

			return function () {
				if ( picker && node ) {
					node.ddtsPicker = null;
				}
			};
		}, [] );

		// The editor preview has no session and no REST nonce worth spending;
		// show a static placeholder instead of a live calendar.
		if ( props.isEditor ) {
			return createElement(
				'div',
				{ className: 'ddts-field ddts-field--checkout is-editor-preview' },
				createElement( 'p', { className: 'ddts-field__label' }, settings.dateLabel || __( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' ) ),
				createElement(
					'p',
					{ className: 'ddts-loading' },
					__( 'The delivery calendar renders here at checkout.', 'delivery-date-time-slots-for-woocommerce' )
				)
			);
		}

		return createElement(
			'div',
			{ className: 'ddts-field ddts-field--checkout' },
			createElement(
				'p',
				{ className: 'ddts-field__label' },
				settings.dateLabel || __( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' ),
				settings.settings && settings.settings.dateRequired
					? createElement( 'abbr', { className: 'required', title: __( 'required', 'delivery-date-time-slots-for-woocommerce' ) }, '*' )
					: null
			),
			createElement( 'div', { ref: containerRef } ),
			validation ? null : null
		);
	}

	blocksCheckout.registerCheckoutBlock( {
		metadata: {
			name: 'ddts/checkout-delivery',
			parent: [ 'woocommerce/checkout-fields-block' ],
			title: __( 'Delivery date & time', 'delivery-date-time-slots-for-woocommerce' ),
			category: 'woocommerce',
			attributes: {
				lock: {
					type: 'object',
					default: { remove: false, move: false },
				},
			},
		},
		component: DeliveryField,
	} );
} )();
