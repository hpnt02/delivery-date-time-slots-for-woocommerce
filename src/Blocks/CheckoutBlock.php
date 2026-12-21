<?php
declare(strict_types=1);

namespace Flexa\Delivery\Blocks;

use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Wires the Checkout Block integration and registers the inner block type.
 */
final class CheckoutBlock {

	use SingletonTrait;

	public const BLOCK_NAME = 'flexa-delivery/checkout-delivery';

	public function hooks(): void {
		add_action( 'woocommerce_blocks_checkout_block_registration', [ $this, 'register_integration' ] );
		add_action( 'woocommerce_blocks_cart_block_registration', [ $this, 'register_integration' ] );
		add_action( 'init', [ $this, 'register_block_type' ] );
		add_filter( 'render_block_woocommerce/checkout-fields-block', [ $this, 'inject_into_checkout' ], 10, 2 );
	}

	/**
	 * Puts the picker into a Checkout block that does not contain it yet.
	 *
	 * The Checkout page WooCommerce creates has no idea this block exists, and
	 * the server still refuses an order without a date when one is required —
	 * so a store that never opened the editor could not take a single order,
	 * with the shopper told to pick a date from a control that was not there.
	 * "Add to checkout automatically" covers the block checkout too: the anchor
	 * goes in just before the payment step, where it would be placed by hand.
	 *
	 * @param string               $content Rendered checkout-fields block.
	 * @param array<string, mixed> $block   Parsed block.
	 */
	public function inject_into_checkout( $content, $block ): string {
		$content = (string) $content;

		if ( ! \Flexa\Delivery\Support\Settings::instance()->bool( 'auto_inject_checkout' ) ) {
			return $content;
		}

		foreach ( (array) ( $block['innerBlocks'] ?? [] ) as $inner ) {
			if ( is_array( $inner ) && self::BLOCK_NAME === ( $inner['blockName'] ?? '' ) ) {
				return $content;
			}
		}

		$anchor = $this->render_anchor();

		if ( '' === $anchor ) {
			return $content;
		}

		// When the shopper picks delivery or pickup here, ask before the address:
		// a pickup needs none. Otherwise (or in WooCommerce mode, where the
		// shipping options decide) the calendar sits after them, before payment.
		$targets = [ 'woocommerce/checkout-payment-block' ];

		if ( \Flexa\Delivery\Domain\Fulfillment::plugin_managed() && \Flexa\Delivery\Domain\Fulfillment::pickup_usable() ) {
			array_unshift( $targets, 'woocommerce/checkout-shipping-address-block' );
		}

		foreach ( $targets as $target ) {
			if ( 1 === preg_match( '/<div\b[^>]*data-block-name="' . preg_quote( $target, '/' ) . '"/', $content, $match, PREG_OFFSET_CAPTURE ) ) {
				return substr_replace( $content, $anchor, (int) $match[0][1], 0 );
			}
		}

		$close = strrpos( $content, '</div>' );

		return false === $close ? $content . $anchor : substr_replace( $content, $anchor, $close, 0 );
	}

	/**
	 * @param object $registry WooCommerce Blocks integration registry.
	 */
	public function register_integration( $registry ): void {
		if ( ! interface_exists( \Automattic\WooCommerce\Blocks\Integrations\IntegrationInterface::class ) ) {
			return;
		}

		if ( is_object( $registry ) && method_exists( $registry, 'register' ) ) {
			$registry->register( new CheckoutIntegration() );
		}
	}

	/**
	 * Registering the type is required for the editor to recognise and persist
	 * the block inside the Checkout block, and the render callback below is what
	 * makes it appear on the front end at all.
	 */
	public function register_block_type(): void {
		if ( ! function_exists( 'register_block_type' ) || \WP_Block_Type_Registry::get_instance()->is_registered( self::BLOCK_NAME ) ) {
			return;
		}

		register_block_type(
			self::BLOCK_NAME,
			[
				'api_version'     => 3,
				'title'           => __( 'Delivery date & time', 'flexa-delivery' ),
				'category'        => 'woocommerce',
				'parent'          => [ 'woocommerce/checkout-fields-block' ],
				'attributes'      => [
					'lock' => [
						'type'    => 'object',
						'default' => [
							'remove' => false,
							'move'   => false,
						],
					],
				],
				'supports'        => [
					'html'     => false,
					'reusable' => false,
					'inserter' => true,
				],
				'render_callback' => [ $this, 'render_anchor' ],
			]
		);
	}

	/**
	 * The empty div the Checkout Block's React app mounts into.
	 *
	 * The component itself is registered in JavaScript with
	 * registerCheckoutBlock(), which is easy to mistake for the whole story — it
	 * is not. WooCommerce does not read the page's block markup in the browser;
	 * it walks the *server-rendered* HTML looking for `data-block-name` anchors
	 * and mounts the matching registered component into each one. Every one of
	 * WooCommerce's own inner blocks emits exactly this, and a block that
	 * renders nothing on the server is therefore never mounted — silently, with
	 * no console error, because from the app's point of view the block simply is
	 * not on the page.
	 *
	 * @return string
	 */
	public function render_anchor(): string {
		if ( ! \Flexa\Delivery\Frontend\PickerRenderer::should_render( 'checkout' ) ) {
			return '';
		}

		// The stylesheet is enqueued on demand by whatever renders a picker, and
		// on this page nothing does: the island is mounted by React into the
		// anchor below, so the usual server-side render never runs. The script
		// arrives anyway as a dependency of the block bundle, which is what made
		// this hard to spot — the calendar appeared, wearing no CSS at all.
		\Flexa\Delivery\Frontend\Assets::instance()->require_picker();

		return sprintf(
			'<div data-block-name="%1$s" class="wp-block-flexa-delivery-checkout-delivery"></div>',
			esc_attr( self::BLOCK_NAME )
		);
	}
}
