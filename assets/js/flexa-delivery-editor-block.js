/**
 * Editor UI for the standalone [flexa-delivery/picker] block.
 *
 * Plain JS against the wp.* globals — no JSX, no build step. The block is
 * server-rendered, so save() returns null and the editor shows a description of
 * what will appear rather than a live calendar (which would need a session).
 */
( function () {
	'use strict';

	var blocks = window.wp && window.wp.blocks;
	var element = window.wp && window.wp.element;
	var blockEditor = window.wp && window.wp.blockEditor;
	var components = window.wp && window.wp.components;
	var i18n = window.wp && window.wp.i18n;

	if ( ! blocks || ! element || ! blockEditor ) {
		return;
	}

	var createElement = element.createElement;
	var Fragment = element.Fragment;
	var __ = i18n ? i18n.__ : function ( text ) {
		return text;
	};

	var useBlockProps = blockEditor.useBlockProps;
	var InspectorControls = blockEditor.InspectorControls;
	var PanelBody = components.PanelBody;
	var TextControl = components.TextControl;
	var ToggleControl = components.ToggleControl;

	blocks.registerBlockType( 'flexa-delivery/picker', {
		edit: function ( props ) {
			var attributes = props.attributes;
			var setAttributes = props.setAttributes;
			var blockProps = useBlockProps( { className: 'fd-block-preview' } );

			return createElement(
				Fragment,
				null,
				createElement(
					InspectorControls,
					null,
					createElement(
						PanelBody,
						{ title: __( 'Delivery picker', 'flexa-delivery' ) },
						createElement( ToggleControl, {
							label: __( 'Show field label', 'flexa-delivery' ),
							checked: !! attributes.showLabel,
							onChange: function ( value ) {
								setAttributes( { showLabel: value } );
							},
						} ),
						createElement( TextControl, {
							label: __( 'Custom label', 'flexa-delivery' ),
							help: __( 'Leave empty to use the label from the plugin settings.', 'flexa-delivery' ),
							value: attributes.title || '',
							onChange: function ( value ) {
								setAttributes( { title: value } );
							},
						} ),
						createElement( TextControl, {
							label: __( 'Help text', 'flexa-delivery' ),
							value: attributes.description || '',
							onChange: function ( value ) {
								setAttributes( { description: value } );
							},
						} )
					)
				),
				createElement(
					'div',
					blockProps,
					createElement(
						'div',
						{ className: 'fd-block-preview__inner' },
						createElement(
							'strong',
							null,
							attributes.title || __( 'Delivery date', 'flexa-delivery' )
						),
						createElement(
							'p',
							null,
							__(
								'A delivery calendar and time-slot chooser render here on the front end.',
								'flexa-delivery'
							)
						)
					)
				)
			);
		},

		save: function () {
			return null;
		},
	} );
} )();
