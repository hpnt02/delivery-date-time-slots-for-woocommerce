<?php
declare(strict_types=1);

namespace Flexa\Delivery\Frontend;

use Flexa\Delivery\Domain\Availability;
use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Classic (shortcode) checkout integration.
 *
 * Validation deliberately reads the *session*, not $_POST. The Checkout Block
 * has no way to post our field, so making the session authoritative is what lets
 * both checkouts share Availability::validate() instead of maintaining two rule
 * sets that inevitably drift.
 */
final class ClassicCheckout {

	use SingletonTrait;

	public function hooks(): void {
		add_action( 'wp', [ $this, 'attach_render_hook' ] );
		add_action( 'woocommerce_checkout_process', [ $this, 'validate' ] );
		add_action( 'woocommerce_checkout_create_order', [ $this, 'attach_to_order' ], 10, 2 );
		// Both checkouts converge here: the order now has an id, so the bookings
		// index can finally be written and the session choice retired.
		add_action( 'woocommerce_checkout_order_processed', [ $this, 'finalize_classic' ], 99, 3 );
		add_action( 'woocommerce_store_api_checkout_order_processed', [ $this, 'finalize_blocks' ], 99 );
	}

	/** Attaches at the admin-chosen position, which is why it cannot be a static add_action. */
	public function attach_render_hook(): void {
		$settings = Settings::instance();

		if ( ! $settings->bool( 'auto_inject_checkout' ) ) {
			return;
		}

		$hook = (string) $settings->get( 'classic_hook', 'woocommerce_after_order_notes' );

		if ( ! in_array( $hook, Settings::allowed_hooks(), true ) ) {
			$hook = 'woocommerce_after_order_notes';
		}

		add_action( $hook, [ $this, 'render' ], 10 );
	}

	public function render(): void {
		// The Checkout Block renders its own field; without this guard a store
		// running the block inside a classic-checkout-hooked theme shows two.
		if ( self::is_block_checkout() ) {
			return;
		}

		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- PickerRenderer escapes every value it emits.
		echo PickerRenderer::render( [ 'context' => 'checkout' ] );
	}

	public function validate(): void {
		if ( ! PickerRenderer::should_render( 'checkout' ) ) {
			return;
		}

		$selection = Booking::session_get();

		// The fulfillment context is what makes a pickup location's own capacity
		// visible; without it this path read delivery caps for a pickup order,
		// which is also the figure the hold below has to agree with.
		$availability = $selection instanceof Selection
			? new Availability( null, $selection->fulfillment, $selection->location_id )
			: new Availability();

		$result = $availability->validate( $selection );

		if ( is_wp_error( $result ) ) {
			wc_add_notice( $result->get_error_message(), 'error' );

			return;
		}

		// validate() above is a plain count and holds no lock, so on its own it
		// lets two shoppers past the last remaining place at once. Re-taking the
		// hold here makes the check and the claim a single critical section.
		if ( $selection instanceof Selection && ! Booking::reserve_session( $selection, $availability ) ) {
			wc_add_notice(
				__( 'That delivery slot was just reserved by another customer. Please choose another slot.', 'flexa-delivery' ),
				'error'
			);
		}
	}

	/**
	 * @param WC_Order            $order Order being created.
	 * @param array<string,mixed> $data  Posted checkout data.
	 */
	public function attach_to_order( WC_Order $order, array $data ): void {
		unset( $data );

		// The same gate validate() uses, and the one the Store API path applies
		// before attaching. Without it a session that still holds a choice —
		// made before the picker was switched off, or posted straight to the
		// REST endpoint — writes delivery meta and occupies a slot on a store
		// whose owner believes the feature is off.
		if ( ! PickerRenderer::should_render( 'checkout' ) ) {
			return;
		}

		$selection = Booking::session_get();

		if ( null === $selection ) {
			return;
		}

		// save = false: the order is mid-creation and WooCommerce saves it right
		// after this hook. Saving here would issue a second write per checkout.
		Booking::save_to_order( $order, $selection, false );
	}

	/**
	 * @param int                 $order_id    Newly created order.
	 * @param array<string,mixed> $posted_data Unused.
	 * @param WC_Order|null       $order       Order object when WooCommerce supplies one.
	 */
	public function finalize_classic( int $order_id, array $posted_data = [], ?WC_Order $order = null ): void {
		unset( $posted_data );

		Booking::sync_index( $order ?? $order_id );
		// The last moment this order's date is purely the shopper's own.
		Booking::remember_original( $order ?? $order_id );
		Booking::session_clear();
	}

	public function finalize_blocks( WC_Order $order ): void {
		Booking::sync_index( $order );
		Booking::remember_original( $order );
		Booking::session_clear();
	}

	/**
	 * True when the page being shown renders the Checkout Block rather than the
	 * shortcode.
	 *
	 * The page on screen decides, not the one set as WooCommerce's checkout:
	 * the [woocommerce_checkout] shortcode works on any page, and judging by
	 * the configured page hid the picker from such a form while the server
	 * still demanded a date — no order could be placed there at all.
	 */
	public static function is_block_checkout(): bool {
		if ( ! function_exists( 'has_block' ) || ! function_exists( 'wc_get_page_id' ) ) {
			return false;
		}

		$page_id = is_singular() ? (int) get_queried_object_id() : 0;
		$page_id = $page_id > 0 ? $page_id : (int) wc_get_page_id( 'checkout' );

		if ( $page_id <= 0 ) {
			return false;
		}

		return has_block( 'woocommerce/checkout', $page_id );
	}
}
