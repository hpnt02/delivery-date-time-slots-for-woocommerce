<?php
declare(strict_types=1);

namespace Flexa\Delivery;

use Flexa\Delivery\Support\Installer;
use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Boot orchestrator.
 *
 * Nothing here contains behaviour; it decides which services attach to which
 * context so each one stays independently readable.
 */
final class Plugin {

	use SingletonTrait;

	private bool $booted = false;

	public function boot(): void {
		if ( $this->booted ) {
			return;
		}

		$this->booted = true;

		if ( ! $this->woocommerce_active() ) {
			add_action( 'admin_notices', [ $this, 'render_missing_woocommerce_notice' ] );

			return;
		}

		Installer::maybe_upgrade();

		add_action( 'rest_api_init', [ $this, 'register_rest_routes' ] );

		// Order lifecycle: must attach in every context, because orders are
		// cancelled from the storefront, from cron and over the REST API.
		Domain\BookingLifecycle::instance()->hooks();
		Domain\Notifications::instance()->hooks();
		Domain\Pricing::hooks();
		Domain\Fulfillment::hooks();

		// Storefront.
		Frontend\Assets::instance()->hooks();
		Frontend\ClassicCheckout::instance()->hooks();
		Frontend\Shortcode::instance()->hooks();
		Frontend\Display::instance()->hooks();
		Frontend\PickupAddress::hooks();

		// Blocks: the Checkout Block integration plus the editor picker block.
		Blocks\StoreApi::instance()->hooks();
		Blocks\CheckoutBlock::instance()->hooks();
		Blocks\EditorBlock::instance()->hooks();

		// Elementor registers itself only once Elementor has loaded.
		Integrations\Elementor\Loader::instance()->hooks();

		if ( is_admin() ) {
			Admin\Menu::instance()->hooks();
			Admin\Assets::instance()->hooks();
			Admin\OrderColumn::instance()->hooks();
			Admin\OrderFilter::instance()->hooks();
			Admin\OrderMetaBox::instance()->hooks();
			Admin\Operations::instance()->hooks();
		}

		/** Fires once every Flexa Delivery service is attached. Extensions hook in here. */
		do_action( 'flexa_delivery/booted', $this );
	}

	public function register_rest_routes(): void {
		( new Rest\StorefrontController() )->register_routes();
		( new Rest\SettingsController() )->register_routes();
		( new Rest\HolidaysController() )->register_routes();
		( new Rest\OperationsController() )->register_routes();

		/** Fires after the core REST routes are registered. */
		do_action( 'flexa_delivery/rest/routes_registered' );
	}

	public function woocommerce_active(): bool {
		return class_exists( \WooCommerce::class );
	}

	public function render_missing_woocommerce_notice(): void {
		if ( ! current_user_can( 'activate_plugins' ) ) {
			return;
		}

		printf(
			'<div class="notice notice-error"><p>%s</p></div>',
			esc_html__(
				'Flexa Delivery requires WooCommerce to be installed and active.',
				'flexa-delivery'
			)
		);
	}
}
