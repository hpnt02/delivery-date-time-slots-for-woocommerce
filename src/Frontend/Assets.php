<?php
declare(strict_types=1);

namespace Flexa\Delivery\Frontend;

use Flexa\Delivery\Rest\BaseController;
use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\Fulfillment;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Storefront script and style registration.
 *
 * Registered on wp_enqueue_scripts but only *enqueued* where a picker actually
 * renders, so a product page does not pay for checkout assets. Callers signal
 * the need through Assets::require_picker().
 */
final class Assets {

	use SingletonTrait;

	public const HANDLE_JS  = 'flexa-delivery-picker';
	public const HANDLE_CSS = 'flexa-delivery-picker';

	private bool $needed = false;

	public function hooks(): void {
		add_action( 'wp_enqueue_scripts', [ $this, 'register' ], 5 );
		add_action( 'wp_enqueue_scripts', [ $this, 'maybe_enqueue' ], 20 );
	}

	public function register(): void {
		wp_register_style(
			self::HANDLE_CSS,
			FLEXA_DELIVERY_URL . 'assets/css/flexa-delivery-picker.css',
			[],
			FLEXA_DELIVERY_VERSION
		);

		wp_register_script(
			self::HANDLE_JS,
			FLEXA_DELIVERY_URL . 'assets/js/flexa-delivery-picker.js',
			[ 'wp-hooks' ],
			FLEXA_DELIVERY_VERSION,
			true
		);

		wp_localize_script( self::HANDLE_JS, 'flexaDeliveryData', $this->script_data() );
	}

	/** Flag that this request renders a picker; safe to call many times. */
	public function require_picker(): void {
		$this->needed = true;

		// Late callers (a shortcode inside the_content) run after
		// wp_enqueue_scripts has already fired, so enqueue immediately too.
		if ( did_action( 'wp_enqueue_scripts' ) ) {
			$this->enqueue();
		}
	}

	public function maybe_enqueue(): void {
		if ( $this->needed ) {
			$this->enqueue();
		}
	}

	public function enqueue(): void {
		wp_enqueue_style( self::HANDLE_CSS );
		wp_enqueue_script( self::HANDLE_JS );
	}

	/**
	 * @return array<string,mixed>
	 */
	public function script_data(): array {
		global $wp_locale;

		$settings = Settings::instance();

		$data = [
			'restUrl'      => esc_url_raw( rest_url( BaseController::REST_NAMESPACE ) ),
			'nonce'        => wp_create_nonce( 'wp_rest' ),
			'csrfToken'    => Booking::csrf_token(),
			'dateLabel'    => $this->date_label(),
			'slotLabel'    => $this->slot_label(),
			// A custom date label is the merchant's wording for both cases.
			'pickupDateLabel' => $this->pickup_date_label(),
			// Month and weekday names come from WP_Locale so the calendar is
			// translated by the site locale without shipping our own list.
			'monthNames'   => $wp_locale ? array_values( $wp_locale->month ) : [],
			'weekdayNames' => $wp_locale ? array_values( $wp_locale->weekday_abbrev ) : [],
			'i18n'         => [
				'loading'         => __( 'Loading delivery dates…', 'flexa-delivery' ),
				'prevMonth'       => __( 'Previous month', 'flexa-delivery' ),
				'nextMonth'       => __( 'Next month', 'flexa-delivery' ),
				'slotLabel'       => $this->slot_label(),
				// A custom slot label is the merchant's wording for both cases.
				'pickupSlotLabel' => '' !== (string) Settings::instance()->get( 'slot_label', '' ) ? $this->slot_label() : __( 'Pickup time', 'flexa-delivery' ),
				'slotPlaceholder' => __( 'Choose a time…', 'flexa-delivery' ),
				'genericError'    => __( 'Something went wrong. Please try again.', 'flexa-delivery' ),
				'fulfillment'     => __( 'Delivery or pickup', 'flexa-delivery' ),
				'delivery'        => __( 'Delivery to my address', 'flexa-delivery' ),
				/* translators: %s: pickup location name. */
				'pickupAt'        => __( 'Pick up at %s', 'flexa-delivery' ),
				'pickupLocation'  => __( 'Pickup location', 'flexa-delivery' ),
				'pickupContact'   => __( 'Who is collecting?', 'flexa-delivery' ),
				'deliveryChoice'  => __( 'Delivery', 'flexa-delivery' ),
				'pickupChoice'    => __( 'Pickup', 'flexa-delivery' ),
				'deliveryHint'    => __( 'To your address', 'flexa-delivery' ),
				'pickupHint'      => __( 'Collect from our store', 'flexa-delivery' ),
				'chooseHeading'   => __( 'How would you like to get your order?', 'flexa-delivery' ),
			],
			'settings'     => [
				'dateRequired'   => $settings->bool( 'date_required' ),
				'slotRequired'   => $settings->bool( 'slot_required' ),
				'slotInputStyle' => (string) $settings->get( 'slot_input_style', 'auto' ),
				// 'auto' is resolved in the browser, not here: the slot count
				// changes with the date the shopper picks, so there is no single
				// answer to bake into the payload.
				'slotRadioMax'   => Settings::SLOT_RADIO_MAX,
				'autoSelectFirst' => $settings->bool( 'auto_select_first' ),
				'deliveryEnabled' => $settings->bool( 'delivery_enabled' ),
				'pickupEnabled' => $settings->bool( 'pickup_enabled' ),
				'fulfillmentMode' => Fulfillment::mode(),
				// Filled into the hidden address fields when the shopper collects.
				'storeAddress'    => function_exists( 'WC' ) && WC()->countries ? PickupAddress::store_address( null ) : null,
				'pickupLocations' => (array) $settings->get( 'pickup_locations', [] ),
			],
		];

		/** Filter the data object handed to the storefront picker. */
		return (array) apply_filters( 'flexa_delivery/frontend/script_data', $data );
	}

	public function date_label(): string {
		$label = (string) Settings::instance()->get( 'date_label', '' );

		return '' !== $label ? $label : __( 'Delivery date', 'flexa-delivery' );
	}

	/** A custom date label is the merchant's wording for both delivery and pickup. */
	public function pickup_date_label(): string {
		$label = (string) Settings::instance()->get( 'date_label', '' );

		return '' !== $label ? $label : __( 'Pickup date', 'flexa-delivery' );
	}

	/** Heading for a chosen date: "Delivery date" or "Pickup date". */
	public function label_for( Selection $selection ): string {
		return 'pickup' === $selection->fulfillment ? $this->pickup_date_label() : $this->date_label();
	}

	public function slot_label(): string {
		$label = (string) Settings::instance()->get( 'slot_label', '' );

		return '' !== $label ? $label : __( 'Delivery time', 'flexa-delivery' );
	}
}
