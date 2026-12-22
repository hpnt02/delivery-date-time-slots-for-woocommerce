<?php
declare(strict_types=1);

namespace Flexa\Delivery\Frontend;

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\Fulfillment;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * A shopper collecting from a store does not type a delivery address.
 *
 * The browser hides the address fields (see the picker script); this class
 * keeps the server in step: WooCommerce treats the pickup rate as local
 * pickup, the classic checkout stops requiring street, city and postcode,
 * and the order's shipping address becomes the store the order is collected
 * from — which is what "ship to" means for a pickup.
 */
final class PickupAddress {
	/** Billing fields a pickup order does not need on the classic checkout. */
	private const ADDRESS_FIELDS = [ 'address_1', 'address_2', 'city', 'state', 'postcode' ];

	public static function hooks(): void {
		add_filter( 'woocommerce_local_pickup_methods', [ self::class, 'register_pickup_method' ] );
		add_filter( 'woocommerce_cart_needs_shipping_address', [ self::class, 'needs_shipping_address' ] );
		add_filter( 'woocommerce_checkout_fields', [ self::class, 'relax_checkout_fields' ], 20 );
		add_action( 'woocommerce_checkout_create_order', [ self::class, 'set_order_address' ], 20 );
		add_action( 'woocommerce_store_api_checkout_update_order_from_request', [ self::class, 'set_order_address' ], 20 );
	}

	/**
	 * Taxes from the store's address and no "we do not ship to" check, exactly as
	 * for WooCommerce's own local pickup.
	 *
	 * @param mixed $methods
	 * @return mixed
	 */
	public static function register_pickup_method( $methods ) {
		if ( is_array( $methods ) && ! in_array( Fulfillment::PICKUP_RATE, $methods, true ) ) {
			$methods[] = Fulfillment::PICKUP_RATE;
		}

		return $methods;
	}

	/** Whether the shopper in this session is collecting from a store. */
	public static function is_pickup(): bool {
		if ( ! function_exists( 'WC' ) || ! WC()->cart || ! WC()->cart->needs_shipping() ) {
			return false;
		}

		if ( 'woocommerce' === Fulfillment::mode() ) {
			return true === Fulfillment::chosen_method_is_pickup();
		}

		return Fulfillment::plugin_managed() && 'pickup' === Fulfillment::current()[0];
	}

	/**
	 * @param mixed $needs
	 * @return mixed
	 */
	public static function needs_shipping_address( $needs ) {
		return $needs && self::is_pickup() ? false : $needs;
	}

	/**
	 * @param mixed $fields
	 * @return mixed
	 */
	public static function relax_checkout_fields( $fields ) {
		if ( ! is_array( $fields ) || empty( $fields['billing'] ) || ! self::is_pickup() ) {
			return $fields;
		}

		foreach ( self::ADDRESS_FIELDS as $key ) {
			if ( isset( $fields['billing'][ 'billing_' . $key ] ) ) {
				$fields['billing'][ 'billing_' . $key ]['required'] = false;
			}
		}

		return $fields;
	}

	/** Ship-to for a pickup order: the customer, at the store they collect from. */
	public static function set_order_address( $order ): void {
		if ( ! $order instanceof WC_Order ) {
			return;
		}

		$selection = Booking::session_get();
		$pickup    = $selection ? 'pickup' === $selection->fulfillment : self::is_pickup();

		if ( ! $pickup || ! self::is_pickup() ) {
			return;
		}

		$location = $selection ? Fulfillment::location( $selection->location_id ) : null;
		$store    = self::store_address( $location );

		$order->set_shipping_first_name( $order->get_billing_first_name() ?: $order->get_shipping_first_name() );
		$order->set_shipping_last_name( $order->get_billing_last_name() ?: $order->get_shipping_last_name() );
		$order->set_shipping_phone( $order->get_billing_phone() ?: $order->get_shipping_phone() );
		$order->set_shipping_company( $store['company'] );
		$order->set_shipping_address_1( $store['address_1'] );
		$order->set_shipping_address_2( '' );
		$order->set_shipping_city( $store['city'] );
		$order->set_shipping_state( $store['state'] );
		$order->set_shipping_postcode( $store['postcode'] );
		$order->set_shipping_country( $store['country'] );
	}

	/**
	 * The store's address, as WooCommerce knows it, with the pickup location's
	 * name and street on top.
	 *
	 * @param array<string,mixed>|null $location
	 * @return array{company:string,address_1:string,city:string,state:string,postcode:string,country:string}
	 */
	public static function store_address( ?array $location ): array {
		$countries = WC()->countries;
		$street    = is_array( $location ) ? trim( (string) ( $location['address'] ?? '' ) ) : '';

		return [
			'company'   => is_array( $location ) ? (string) ( $location['label'] ?? '' ) : '',
			'address_1' => '' !== $street ? $street : ( is_array( $location ) ? (string) ( $location['label'] ?? '' ) : (string) $countries->get_base_address() ),
			'city'      => (string) $countries->get_base_city(),
			'state'     => (string) $countries->get_base_state(),
			'postcode'  => (string) $countries->get_base_postcode(),
			'country'   => (string) $countries->get_base_country(),
		];
	}
}
