<?php
declare(strict_types=1);

namespace Flexa\Delivery\Blocks;

use Automattic\WooCommerce\Blocks\Integrations\IntegrationInterface;
use Flexa\Delivery\Frontend\Assets;

defined( 'ABSPATH' ) || exit;

/**
 * Registers the delivery field with the Cart/Checkout Blocks script context.
 *
 * This file is only ever autoloaded from inside the
 * woocommerce_blocks_checkout_block_registration hook, so the missing
 * IntegrationInterface on a store without Blocks can never fatal.
 */
final class CheckoutIntegration implements IntegrationInterface {

	public function get_name(): string {
		return 'flexa-delivery';
	}

	public function initialize(): void {
		// The island itself is a plain script; the block wrapper below depends on
		// it and on WooCommerce's own checkout bundle, which is exposed as the
		// wc-blocks-checkout handle. Depending on globals rather than bundling
		// @woocommerce/blocks-checkout keeps this build-step free.
		wp_register_script(
			'flexa-delivery-checkout-block',
			FLEXA_DELIVERY_URL . 'assets/js/flexa-delivery-checkout-block.js',
			[
				Assets::HANDLE_JS,
				'wc-blocks-checkout',
				'wc-blocks-checkout-events',
				'wp-api-fetch',
				'wp-data',
				'wp-element',
				'wp-i18n',
				'wp-hooks',
			],
			FLEXA_DELIVERY_VERSION,
			true
		);
		wp_set_script_translations( 'flexa-delivery-checkout-block', 'flexa-delivery', FLEXA_DELIVERY_PATH . 'languages' );

		wp_register_style(
			'flexa-delivery-checkout-block',
			FLEXA_DELIVERY_URL . 'assets/css/flexa-delivery-picker.css',
			[],
			FLEXA_DELIVERY_VERSION
		);

		// The island reads its config from the same localized object the classic
		// checkout uses, so the block inherits labels and REST config for free.
		wp_localize_script( Assets::HANDLE_JS, 'flexaDeliveryData', Assets::instance()->script_data() );
	}

	/** @return string[] */
	public function get_script_handles(): array {
		return [ 'flexa-delivery-checkout-block' ];
	}

	/** @return string[] */
	public function get_editor_script_handles(): array {
		return [ 'flexa-delivery-checkout-block' ];
	}

	/** @return array<string,mixed> */
	public function get_script_data(): array {
		return Assets::instance()->script_data();
	}
}
