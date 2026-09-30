<?php
declare(strict_types=1);

namespace DDTS\Blocks;

use DDTS\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Wires the Checkout Block integration and registers the inner block type.
 */
final class CheckoutBlock {

	use SingletonTrait;

	public const BLOCK_NAME = 'ddts/checkout-delivery';

	public function hooks(): void {
		add_action( 'woocommerce_blocks_checkout_block_registration', [ $this, 'register_integration' ] );
		add_action( 'woocommerce_blocks_cart_block_registration', [ $this, 'register_integration' ] );
		add_action( 'init', [ $this, 'register_block_type' ] );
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
				'title'           => __( 'Delivery date & time', 'delivery-date-time-slots-for-woocommerce' ),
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
		if ( ! \DDTS\Frontend\PickerRenderer::should_render( 'checkout' ) ) {
			return '';
		}

		// The stylesheet is enqueued on demand by whatever renders a picker, and
		// on this page nothing does: the island is mounted by React into the
		// anchor below, so the usual server-side render never runs. The script
		// arrives anyway as a dependency of the block bundle, which is what made
		// this hard to spot — the calendar appeared, wearing no CSS at all.
		\DDTS\Frontend\Assets::instance()->require_picker();

		return sprintf(
			'<div data-block-name="%1$s" class="wp-block-ddts-checkout-delivery"></div>',
			esc_attr( self::BLOCK_NAME )
		);
	}
}
