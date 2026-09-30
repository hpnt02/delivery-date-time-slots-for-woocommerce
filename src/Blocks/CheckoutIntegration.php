<?php
declare(strict_types=1);

namespace DDTS\Blocks;

use Automattic\WooCommerce\Blocks\Integrations\IntegrationInterface;
use DDTS\Frontend\Assets;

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
		return 'ddts-delivery';
	}

	public function initialize(): void {
		// The island itself is a plain script; the block wrapper below depends on
		// it and on WooCommerce's own checkout bundle, which is exposed as the
		// wc-blocks-checkout handle. Depending on globals rather than bundling
		// @woocommerce/blocks-checkout keeps this build-step free.
		wp_register_script(
			'ddts-checkout-block',
			DDTS_URL . 'assets/js/ddts-checkout-block.js',
			[
				Assets::HANDLE_JS,
				'wc-blocks-checkout',
				'wp-element',
				'wp-i18n',
				'wp-hooks',
			],
			DDTS_VERSION,
			true
		);

		wp_register_style(
			'ddts-checkout-block',
			DDTS_URL . 'assets/css/ddts-picker.css',
			[],
			DDTS_VERSION
		);

		// The island reads its config from the same localized object the classic
		// checkout uses, so the block inherits labels and REST config for free.
		wp_localize_script( Assets::HANDLE_JS, 'ddtsData', Assets::instance()->script_data() );
	}

	/** @return string[] */
	public function get_script_handles(): array {
		return [ 'ddts-checkout-block' ];
	}

	/** @return string[] */
	public function get_editor_script_handles(): array {
		return [ 'ddts-checkout-block' ];
	}

	/** @return array<string,mixed> */
	public function get_script_data(): array {
		return Assets::instance()->script_data();
	}
}
