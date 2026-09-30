<?php
declare(strict_types=1);

namespace DDTS\Blocks;

use DDTS\Domain\Availability;
use DDTS\Domain\Booking;
use DDTS\Frontend\PickerRenderer;
use DDTS\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Store API bridge for the Checkout Block.
 *
 * Two responsibilities, deliberately split from rendering:
 *
 * 1. Expose the current selection on the cart/checkout responses so the block
 *    can hydrate without a second request.
 * 2. Validate and persist when the block submits.
 *
 * Validation reads the *session*, not the request body — the picker already
 * wrote there through /ddts/v1/selection. That is what lets the block and the
 * classic checkout share Availability::validate() verbatim.
 */
final class StoreApi {

	use SingletonTrait;

	public const NAMESPACE = 'ddts';

	public function hooks(): void {
		$this->when_blocks_loaded( [ $this, 'register_endpoint_data' ] );
		$this->when_blocks_loaded( [ $this, 'register_update_callback' ] );
		add_action( 'woocommerce_store_api_checkout_update_order_from_request', [ $this, 'validate_and_attach' ], 10, 2 );
	}

	/**
	 * Run a registration now, or when blocks load — whichever still lies ahead.
	 *
	 * `woocommerce_blocks_loaded` has already fired by the time this plugin
	 * boots: WooCommerce initialises its packages on plugins_loaded priority 10
	 * and this plugin attaches at 20. A plain add_action() therefore hangs a
	 * callback on an event that will never come round again, and the Store API
	 * answers the block with "There is no such namespace registered: ddts".
	 *
	 * WooCommerce carries the same did_action() guard in its own block services
	 * for exactly this reason.
	 *
	 * @param callable $callback Registration to run.
	 */
	private function when_blocks_loaded( callable $callback ): void {
		if ( did_action( 'woocommerce_blocks_loaded' ) ) {
			$callback();

			return;
		}

		add_action( 'woocommerce_blocks_loaded', $callback );
	}

	/**
	 * Give the block a way to ask for a recalculated cart.
	 *
	 * The delivery fee is worked out server-side from the session selection, so
	 * changing the date changes the total immediately — but the block's cart is
	 * a client-side cache that has no reason to suspect it. extensionCartUpdate()
	 * posts to /cart/extensions against this namespace, and the Store API returns
	 * the whole recalculated cart in the response.
	 */
	public function register_update_callback(): void {
		if ( ! function_exists( 'woocommerce_store_api_register_update_callback' ) ) {
			return;
		}

		woocommerce_store_api_register_update_callback(
			[
				'namespace' => self::NAMESPACE,
				'callback'  => [ $this, 'refresh_cart' ],
			]
		);
	}

	/**
	 * The handle the block pulls to have its totals worked out again.
	 *
	 * Deliberately does nothing. The choice is already in the session —
	 * /ddts/v1/selection stored it, validated it and held the place while it was
	 * at it — and /cart/extensions recalculates the cart and returns it the
	 * moment this returns, so recalculating here would only do the work twice.
	 * All this namespace has to do is exist.
	 *
	 * Untyped: the route passes the request's `data` straight through, and that
	 * is null when a caller omits it.
	 *
	 * @param mixed $data Unused; the selection travels in the session, not the body.
	 */
	public function refresh_cart( $data = null ): void {
		unset( $data );
	}

	public function register_endpoint_data(): void {
		if ( ! function_exists( 'woocommerce_store_api_register_endpoint_data' ) ) {
			return;
		}

		foreach ( [ 'CheckoutSchema', 'CartSchema' ] as $schema ) {
			$class = '\\Automattic\\WooCommerce\\StoreApi\\Schemas\\V1\\' . $schema;

			if ( ! class_exists( $class ) ) {
				continue;
			}

			woocommerce_store_api_register_endpoint_data(
				[
					'endpoint'        => $class::IDENTIFIER,
					'namespace'       => self::NAMESPACE,
					'data_callback'   => [ $this, 'data' ],
					'schema_callback' => [ $this, 'schema' ],
					'schema_type'     => ARRAY_A,
				]
			);
		}
	}

	/**
	 * @return array<string,mixed>
	 */
	public function data(): array {
		$selection = Booking::session_get();

		return [
			'enabled' => PickerRenderer::should_render( 'checkout' ),
			'date'    => $selection?->date ?? '',
			'slot_id' => $selection?->slot_id ?? '',
			'fulfillment' => $selection?->fulfillment ?? 'delivery',
			'location_id' => $selection?->location_id ?? '',
		];
	}

	/**
	 * @return array<string,array<string,mixed>>
	 */
	public function schema(): array {
		return [
			'enabled' => [
				'description' => __( 'Whether the delivery picker applies to this order.', 'delivery-date-time-slots-for-woocommerce' ),
				'type'        => 'boolean',
				'readonly'    => true,
			],
			'date'    => [
				'description' => __( 'Selected delivery date as Y-m-d.', 'delivery-date-time-slots-for-woocommerce' ),
				'type'        => 'string',
				'readonly'    => true,
			],
			'slot_id' => [
				'description' => __( 'Selected delivery time slot id.', 'delivery-date-time-slots-for-woocommerce' ),
				'type'        => 'string',
				'readonly'    => true,
			],
			'fulfillment' => [ 'description' => __( 'Selected fulfilment type.', 'delivery-date-time-slots-for-woocommerce' ), 'type' => 'string', 'readonly' => true ],
			'location_id' => [ 'description' => __( 'Selected pickup location id.', 'delivery-date-time-slots-for-woocommerce' ), 'type' => 'string', 'readonly' => true ],
		];
	}

	/**
	 * Gate the Store API checkout.
	 *
	 * Throwing RouteException is how the Checkout Block surfaces a blocking
	 * error to the shopper; returning silently would let an unavailable date
	 * through, which is exactly the classic/blocks divergence this design exists
	 * to prevent.
	 *
	 * @param WC_Order $order   Draft order being finalised.
	 * @param mixed    $request Store API request.
	 */
	public function validate_and_attach( WC_Order $order, $request = null ): void {
		unset( $request );

		if ( ! PickerRenderer::should_render( 'checkout' ) ) {
			return;
		}

		$selection    = Booking::session_get();
		$availability = $selection
			? new Availability( null, $selection->fulfillment, $selection->location_id )
			: new Availability();

		$result = $availability->validate( $selection );

		if ( is_wp_error( $result ) ) {
			$this->fail( (string) $result->get_error_code(), $result->get_error_message() );

			return;
		}

		// validate() is a plain count with no lock held, so two shoppers can both
		// read the last remaining place as free. Re-taking the hold runs the count
		// and the claim inside one critical section, and the refreshed hold then
		// covers the rest of checkout.
		if ( null !== $selection && ! Booking::reserve_session( $selection, $availability ) ) {
			$this->fail(
				'ddts_slot_reserved',
				__( 'That delivery slot was just reserved by another customer. Please choose another slot.', 'delivery-date-time-slots-for-woocommerce' )
			);

			return;
		}

		if ( null !== $selection ) {
			// save = false: the Store API saves the order immediately after this
			// hook, and the bookings index is written by the order_processed hook
			// once the order has stopped being a draft. Booking::save_to_order()
			// enforces that second half: the order handed to this hook already has
			// an id, so an unguarded write here would index a draft.
			Booking::save_to_order( $order, $selection, false );
		}
	}

	/**
	 * Surface a blocking error to the Checkout Block.
	 *
	 * Throwing RouteException is the only way the block renders a stop; when the
	 * class is missing there is nothing to throw and the caller returns.
	 */
	private function fail( string $code, string $message ): void {
		$exception = '\\Automattic\\WooCommerce\\StoreApi\\Exceptions\\RouteException';

		if ( ! class_exists( $exception ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- WooCommerce JSON-encodes this; HTML escaping would corrupt it.
		throw new $exception( $code, $message, 400 );
	}
}
