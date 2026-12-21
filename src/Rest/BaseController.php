<?php
declare(strict_types=1);

namespace Flexa\Delivery\Rest;

use WP_REST_Controller;

defined( 'ABSPATH' ) || exit;

/**
 * Shared REST plumbing.
 *
 * Every route registered by a subclass must pass an explicit permission_callback;
 * WordPress emits a _doing_it_wrong notice without one and, more to the point, an
 * omitted callback silently means "public".
 */
abstract class BaseController extends WP_REST_Controller {

	public const REST_NAMESPACE = 'flexa-delivery/v1';

	protected $namespace = self::REST_NAMESPACE;

	// register_routes() is deliberately NOT redeclared abstract here:
	// WP_REST_Controller already defines it concretely (it warns via
	// _doing_it_wrong), and PHP rejects narrowing a concrete parent method to
	// abstract in a child class. Subclasses simply override it.

	/**
	 * Storefront reads. Public by design — the calendar is the same information
	 * a shopper would see rendered into the checkout page anyway.
	 */
	public function public_permission(): bool {
		/** Filter access to the public storefront routes. */
		return (bool) apply_filters( 'flexa_delivery/rest/public_permission', true );
	}

	/** Settings routes: whoever may configure WooCommerce may configure this. */
	public function manage_permission(): bool|\WP_Error {
		$capability = (string) apply_filters( 'flexa_delivery/rest/manage_capability', 'manage_woocommerce' );

		if ( current_user_can( $capability ) ) {
			return true;
		}

		return new \WP_Error(
			'flexa_delivery_forbidden',
			__( 'You are not allowed to manage delivery settings.', 'flexa-delivery' ),
			[ 'status' => rest_authorization_required_code() ]
		);
	}

	/**
	 * Make sure a WooCommerce session exists for this request.
	 *
	 * Custom REST routes boot without the cart, so WC()->session is null and any
	 * selection write would be dropped on the floor. wc_load_cart() installs the
	 * session handler, customer and cart the same way the frontend does.
	 */
	protected function ensure_session(): void {
		if ( ! function_exists( 'WC' ) ) {
			return;
		}

		if ( null === WC()->session && function_exists( 'wc_load_cart' ) ) {
			wc_load_cart();
		}
	}
}
