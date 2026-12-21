<?php
declare(strict_types=1);

namespace Flexa\Delivery\Support;

defined( 'ABSPATH' ) || exit;

/**
 * Typed option schema.
 *
 * One option row holds the whole settings blob. Writes are always *partial* —
 * callers send only the fields they changed and Settings merges over what is
 * stored, so two concurrent editors cannot clobber each other's untouched fields.
 */
final class Settings {

	use SingletonTrait;

	public const OPTION = 'flexa_delivery_settings';

	/** Most slots 'auto' will still render as radios before falling back to a dropdown. */
	public const SLOT_RADIO_MAX = 5;

	/** @var array<string,mixed>|null */
	private ?array $cache = null;

	/**
	 * Field name => [type, default].
	 *
	 * @return array<string,array{type:string,default:mixed}>
	 */
	public static function schema(): array {
		return [
			'enabled'              => [
				'type'    => 'bool',
				'default' => true,
			],
			'date_required'        => [
				'type'    => 'bool',
				'default' => false,
			],
			'slots_enabled'        => [
				'type'    => 'bool',
				'default' => true,
			],
			'slot_required'        => [
				'type'    => 'bool',
				'default' => false,
			],
			// A cart of downloads never ships, so asking it for a delivery date is
			// at best noise and at worst a checkout the customer cannot complete.
			'require_shipping'     => [
				'type'    => 'bool',
				'default' => true,
			],
			'auto_select_first'    => [
				'type'    => 'bool',
				'default' => false,
			],

			// Availability window.
			'min_lead_hours'       => [
				'type'    => 'int',
				'default' => 24,
			],
			'cutoff_time'          => [
				'type'    => 'time',
				'default' => '',
			],
			'max_days_ahead'       => [
				'type'    => 'int',
				'default' => 30,
			],
			// 0 means unlimited, and skips the counting query entirely.
			'max_orders_per_day'   => [
				'type'    => 'int',
				'default' => 0,
			],
			'blocked_weekdays'     => [
				'type'    => 'weekdays',
				'default' => [ 0 ],
			],
			'blocked_dates'        => [
				'type'    => 'dates',
				'default' => [],
			],
			// MM-DD, closed in every year. Kept apart from blocked_dates so the
			// one-off list stays a plain list of real dates.
			'blocked_recurring'    => [
				'type'    => 'recurring',
				'default' => [],
			],
			// Display only: what to call each blocked date in the admin table.
			// Never consulted when deciding availability.
			'blocked_labels'       => [
				'type'    => 'labels',
				'default' => [],
			],
			// date => slot ids closed on it. A whole-day block belongs in
			// blocked_dates; this is for "no evening run on the 24th".
			'slot_date_blocks'     => [
				'type'    => 'slot_blocks',
				'default' => [],
			],
			'time_slots'           => [
				'type'    => 'slots',
				'default' => [],
			],
			'estimate_enabled'     => [ 'type' => 'bool', 'default' => false ],
			'estimate_min_days'    => [ 'type' => 'int', 'default' => 0 ],
			'estimate_max_days'    => [ 'type' => 'int', 'default' => 0 ],
			'slot_fees'            => [ 'type' => 'fees', 'default' => [] ],
			'weekday_fees'         => [ 'type' => 'fees', 'default' => [] ],
			'delivery_fee_taxable' => [ 'type' => 'bool', 'default' => false ],
			// Slot and weekday surcharges are delivery fees; pickup is free of them unless this is on.
			'fees_on_pickup'       => [ 'type' => 'bool', 'default' => false ],
			'delivery_rules'       => [
				'type'    => 'delivery_rules',
				'default' => [],
			],
			'delivery_enabled'     => [ 'type' => 'bool', 'default' => true ],
			'pickup_enabled'       => [ 'type' => 'bool', 'default' => false ],
			'pickup_locations'     => [ 'type' => 'pickup_locations', 'default' => [] ],
			// Who asks "delivery or pickup": this plugin's own chooser, which then
			// narrows WooCommerce's shipping options to match, or WooCommerce's
			// shipping options, which the picker then follows.
			'fulfillment_mode'     => [ 'type' => 'fulfillment_mode', 'default' => 'plugin' ],

			// Rendering.
			'auto_inject_checkout' => [
				'type'    => 'bool',
				'default' => true,
			],
			'classic_hook'         => [
				'type'    => 'hook',
				'default' => 'woocommerce_after_order_notes',
			],
			'date_label'           => [
				'type'    => 'text',
				'default' => '',
			],
			'slot_label'           => [
				'type'    => 'text',
				'default' => '',
			],
			'date_display_format'  => [
				'type'    => 'text',
				'default' => '',
			],
			'slot_display_mode'    => [
				'type'    => 'slot_display',
				'default' => 'label',
			],
			'slot_input_style'     => [
				'type'    => 'slot_input',
				'default' => 'auto',
			],

			// Where the chosen value is echoed back.
			'show_in_cart'         => [
				'type'    => 'bool',
				'default' => true,
			],
			'show_in_thankyou'     => [
				'type'    => 'bool',
				'default' => true,
			],
			'show_in_emails'       => [
				'type'    => 'bool',
				'default' => true,
			],
			'show_admin_column'    => [
				'type'    => 'bool',
				'default' => true,
			],

			// Customer notifications.
			'reminder_email'       => [
				'type'    => 'bool',
				'default' => false,
			],
			'reminder_days'        => [
				'type'    => 'int',
				'default' => 1,
			],
			'notify_date_change'   => [
				'type'    => 'bool',
				'default' => false,
			],
		];
	}

	/**
	 * How a slot is written out to shoppers; anything else falls back to 'label'.
	 *
	 * 'label' keeps the admin's name and only falls back to the range when the
	 * label is empty, 'time' ignores the name entirely, and 'both' pairs them.
	 *
	 * @return string[]
	 */
	public static function allowed_slot_display_modes(): array {
		return [ 'label', 'time', 'both' ];
	}

	/**
	 * Which control the storefront offers slots with; anything else means 'auto'.
	 *
	 * 'auto' keeps radios while the list is short enough to scan and switches to
	 * a dropdown past SLOT_RADIO_MAX, which is where a generated set of hourly
	 * windows would otherwise push the checkout button off the screen.
	 *
	 * @return string[]
	 */
	public static function allowed_slot_input_styles(): array {
		return [ 'auto', 'radio', 'dropdown' ];
	}

	/**
	 * Classic-checkout hooks an admin may pick from; anything else is rejected.
	 *
	 * @return string[]
	 */
	public static function allowed_hooks(): array {
		return [
			'woocommerce_before_checkout_form',
			'woocommerce_checkout_before_customer_details',
			'woocommerce_before_order_notes',
			'woocommerce_after_order_notes',
			'woocommerce_checkout_after_customer_details',
			'woocommerce_review_order_before_submit',
		];
	}

	/** @return array<string,mixed> */
	public function all(): array {
		if ( null !== $this->cache ) {
			return $this->cache;
		}

		$stored   = get_option( self::OPTION, [] );
		$stored   = is_array( $stored ) ? $stored : [];
		$resolved = [];

		foreach ( self::schema() as $key => $spec ) {
			$resolved[ $key ] = array_key_exists( $key, $stored )
				? self::cast( $spec['type'], $stored[ $key ], $spec['default'] )
				: $spec['default'];
		}

		/** Filter the fully-resolved settings array on every read. */
		$this->cache = (array) apply_filters( 'flexa_delivery/settings', $resolved );

		return $this->cache;
	}

	public function get( string $key, mixed $fallback = null ): mixed {
		return $this->all()[ $key ] ?? $fallback;
	}

	public function bool( string $key ): bool {
		return (bool) $this->get( $key, false );
	}

	public function int( string $key ): int {
		return (int) $this->get( $key, 0 );
	}

	/**
	 * Merge a partial payload over what is stored.
	 *
	 * @param array<string,mixed> $partial Only the fields the caller changed.
	 * @return array<string,mixed> The full settings array after the write.
	 */
	public function update( array $partial ): array {
		$stored = get_option( self::OPTION, [] );
		$stored = is_array( $stored ) ? $stored : [];
		$schema = self::schema();

		foreach ( $partial as $key => $value ) {
			if ( ! isset( $schema[ $key ] ) ) {
				continue;
			}
			$stored[ $key ] = self::cast( $schema[ $key ]['type'], $value, $schema[ $key ]['default'] );
		}

		update_option( self::OPTION, $stored, false );
		$this->cache = null;

		$all = $this->all();

		/** Fires after settings are persisted. */
		do_action( 'flexa_delivery/settings/saved', $all, array_keys( $partial ) );

		return $all;
	}

	public function reset(): void {
		delete_option( self::OPTION );
		$this->cache = null;
	}

	/** Drops the in-request memo; used by tests and after external writes. */
	public function flush(): void {
		$this->cache = null;
	}

	private static function cast( string $type, mixed $value, mixed $fallback ): mixed {
		return match ( $type ) {
			'bool'         => (bool) $value,
			'int'          => max( 0, (int) $value ),
			'text'         => sanitize_text_field( is_scalar( $value ) ? (string) $value : '' ),
			'time'         => self::cast_time( $value ),
			'hook'         => in_array( (string) $value, self::allowed_hooks(), true ) ? (string) $value : $fallback,
			'slot_display' => in_array( (string) $value, self::allowed_slot_display_modes(), true ) ? (string) $value : $fallback,
			'slot_input'   => in_array( (string) $value, self::allowed_slot_input_styles(), true ) ? (string) $value : $fallback,
			'fulfillment_mode' => in_array( (string) $value, [ 'plugin', 'woocommerce' ], true ) ? (string) $value : $fallback,
			'weekdays'     => self::cast_weekdays( $value ),
			'dates'        => self::cast_dates( $value ),
			'recurring'    => self::cast_recurring( $value ),
			'labels'       => self::cast_labels( $value ),
			'slots'        => self::cast_slots( $value ),
			'slot_blocks'  => self::cast_slot_blocks( $value ),
			'delivery_rules' => self::cast_delivery_rules( $value ),
			'pickup_locations' => self::cast_pickup_locations( $value ),
			'fees'          => self::cast_fees( $value ),
			default        => $fallback,
		};
	}

	/** @return array<string,float> */
	private static function cast_fees( mixed $value ): array {
		if ( ! is_array( $value ) ) { return []; }
		$fees = [];
		foreach ( $value as $key => $fee ) {
			$key = is_scalar( $key ) ? sanitize_key( (string) $key ) : '';
			if ( '' === $key || ! is_numeric( $fee ) ) { continue; }
			$amount = round( (float) $fee, wc_get_price_decimals() );
			if ( $amount > 0 && $amount <= 1000000 ) { $fees[ $key ] = $amount; }
		}
		return $fees;
	}

	/** Product/category/shipping rules. Slot ids are intersected across cart items. */
	private static function cast_delivery_rules( mixed $value ): array {
		if ( ! is_array( $value ) ) { return []; }
		$rules = [];
		foreach ( $value as $raw ) {
			if ( ! is_array( $raw ) ) { continue; }
			$ids = static fn( mixed $v ): array => is_array( $v ) ? array_values( array_unique( array_filter( array_map( 'absint', $v ) ) ) ) : [];
			$slots = is_array( $raw['slot_ids'] ?? null ) ? array_values( array_unique( array_filter( array_map( static fn( $id ): string => is_scalar( $id ) ? sanitize_key( (string) $id ) : '', $raw['slot_ids'] ) ) ) ) : [];
			$shipping = is_array( $raw['shipping_methods'] ?? null ) ? array_values( array_unique( array_filter( array_map( static function( $id ): string {
				$id = is_scalar( $id ) ? strtolower( trim( (string) $id ) ) : '';
				// WooCommerce instance ids use a colon, e.g. flat_rate:1.
				return 1 === preg_match( '/^[a-z0-9_-]+(?::[a-z0-9_-]+)?$/', $id ) ? $id : '';
			}, $raw['shipping_methods'] ) ) ) ) : [];
			$zones = $ids( $raw['shipping_zone_ids'] ?? [] );
			if ( [] === $slots || ( [] === $ids( $raw['product_ids'] ?? [] ) && [] === $ids( $raw['category_ids'] ?? [] ) && [] === $shipping && [] === $zones ) ) { continue; }
			$rules[] = [ 'product_ids' => $ids( $raw['product_ids'] ?? [] ), 'category_ids' => $ids( $raw['category_ids'] ?? [] ), 'shipping_methods' => $shipping, 'shipping_zone_ids' => $zones, 'slot_ids' => $slots ];
		}
		return $rules;
	}

	/** @return array<int,array{id:string,label:string,slot_ids:string[],capacity:int}> */
	private static function cast_pickup_locations( mixed $value ): array {
		if ( ! is_array( $value ) ) { return []; }
		$locations = []; $seen = [];
		foreach ( $value as $raw ) {
			if ( ! is_array( $raw ) ) { continue; }
			$id = sanitize_key( (string) ( $raw['id'] ?? '' ) );
			$label = sanitize_text_field( (string) ( $raw['label'] ?? '' ) );
			$slots = is_array( $raw['slot_ids'] ?? null ) ? array_values( array_unique( array_filter( array_map( static fn( $slot ): string => is_scalar( $slot ) ? sanitize_key( (string) $slot ) : '', $raw['slot_ids'] ) ) ) ) : [];
			if ( '' === $id || '' === $label || isset( $seen[ $id ] ) ) { continue; }
			$seen[ $id ] = true;
			$locations[] = [ 'id' => $id, 'label' => $label, 'address' => sanitize_text_field( (string) ( $raw['address'] ?? '' ) ), 'slot_ids' => $slots, 'capacity' => max( 0, min( 9999, (int) ( $raw['capacity'] ?? 0 ) ) ) ];
		}
		return $locations;
	}

	/** "HH:MM", or an empty string meaning the feature is off. */
	private static function cast_time( mixed $value ): string {
		$time = is_scalar( $value ) ? trim( (string) $value ) : '';

		// Browsers append seconds to some time inputs; keep the minute precision
		// the rest of the plugin stores rather than rejecting the value.
		if ( 1 === preg_match( '/^(\d{2}:\d{2}):\d{2}$/', $time, $m ) ) {
			$time = $m[1];
		}

		return Dates::is_valid_time( $time ) ? $time : '';
	}

	/**
	 * @return int[] Weekday numbers, 0 = Sunday.
	 */
	private static function cast_weekdays( mixed $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$days = [];

		foreach ( $value as $day ) {
			// intval() alone is unsafe here: it turns any non-numeric string into
			// 0, so a stray "x" would silently become Sunday. Only accept values
			// that genuinely represent an integer.
			if ( is_int( $day ) ) {
				$number = $day;
			} elseif ( is_string( $day ) && 1 === preg_match( '/^-?\d+$/', trim( $day ) ) ) {
				$number = (int) trim( $day );
			} elseif ( is_float( $day ) && floor( $day ) === $day ) {
				$number = (int) $day;
			} else {
				continue;
			}

			if ( $number >= 0 && $number <= 6 ) {
				$days[ $number ] = true;
			}
		}

		$days = array_keys( $days );
		sort( $days );

		return $days;
	}

	/** @return string[] */
	private static function cast_dates( mixed $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$dates = [];

		foreach ( $value as $date ) {
			$date = is_string( $date ) ? trim( $date ) : '';
			if ( Dates::is_valid( $date ) ) {
				$dates[ $date ] = true;
			}
		}

		$dates = array_keys( $dates );
		sort( $dates );

		return $dates;
	}

	/**
	 * "MM-DD" entries, closed in every year.
	 *
	 * 02-29 is accepted and simply never matches in a common year, which is the
	 * behaviour a shop closing on a leap day wants.
	 *
	 * @return string[]
	 */
	private static function cast_recurring( mixed $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$days = [];

		foreach ( $value as $day ) {
			$day = is_scalar( $day ) ? trim( (string) $day ) : '';

			if ( 1 !== preg_match( '/^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/', $day ) ) {
				continue;
			}

			$days[ $day ] = true;
		}

		$days = array_keys( $days );
		sort( $days );

		return $days;
	}

	/**
	 * key => human label, for the blocked-date table.
	 *
	 * Keys are whatever the lists hold — a full date or an MM-DD — and are not
	 * validated against them: a label for a date that has been unblocked is
	 * harmless, and pruning it here would drop the name when a date is
	 * temporarily removed and added back.
	 *
	 * @return array<string,string>
	 */
	private static function cast_labels( mixed $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$labels = [];

		foreach ( $value as $key => $label ) {
			$key = is_string( $key ) ? trim( $key ) : '';

			if ( 1 !== preg_match( '/^(\d{4}-)?\d{2}-\d{2}$/', $key ) || ! is_scalar( $label ) ) {
				continue;
			}

			$clean = sanitize_text_field( (string) $label );

			if ( '' !== $clean ) {
				$labels[ $key ] = mb_substr( $clean, 0, 120 );
			}
		}

		ksort( $labels );

		return $labels;
	}
	/**
	 * date => slot ids that are closed on that date.
	 *
	 * Slot ids are not checked against the configured slots: a slot can be
	 * renamed and re-added, and silently dropping the block would quietly
	 * reopen a date the shop had closed. Unknown ids simply never match.
	 *
	 * @return array<string,string[]>
	 */
	private static function cast_slot_blocks( mixed $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$blocks = [];

		foreach ( $value as $date => $ids ) {
			$date = is_string( $date ) ? trim( $date ) : '';

			if ( ! Dates::is_valid( $date ) || ! is_array( $ids ) ) {
				continue;
			}

			$clean = [];

			foreach ( $ids as $id ) {
				$id = is_scalar( $id ) ? sanitize_key( (string) $id ) : '';

				if ( '' !== $id ) {
					$clean[ $id ] = true;
				}
			}

			// A date with nothing left to block is dropped rather than stored as an
			// empty array, so the option does not accumulate dead keys.
			if ( [] === $clean ) {
				continue;
			}

			// Slot ids are usually all digits ("08001100"), and PHP turns numeric
			// array keys into integers, so cast back or the admin's strict
			// includes() check never matches a stored block.
			$ids = array_map( 'strval', array_keys( $clean ) );
			sort( $ids );

			$blocks[ $date ] = $ids;
		}

		ksort( $blocks );

		return $blocks;
	}
	/**
	 * @return array<int,array{id:string,label:string,start:string,end:string,enabled:bool,weekdays:int[],dates:string[],capacity:int}>
	 */
	private static function cast_slots( mixed $value ): array {
		if ( ! is_array( $value ) ) {
			return [];
		}

		$slots = [];
		$seen  = [];

		foreach ( $value as $raw ) {
			if ( ! is_array( $raw ) ) {
				continue;
			}

			// cast_time(), not a bare is_valid_time() check: a time input can post
			// HH:MM:SS, and rejecting that outright silently deleted the slot the
			// admin had just edited. Normalise to the stored HH:MM first, exactly as
			// cutoff_time does, and only then judge the interval.
			$start = self::cast_time( $raw['start'] ?? '' );
			$end   = self::cast_time( $raw['end'] ?? '' );

			// A slot that does not describe a real interval is dropped rather than
			// repaired — a silently "fixed" slot would ship wrong times to customers.
			if ( '' === $start || '' === $end || $start >= $end ) {
				continue;
			}

			$id = isset( $raw['id'] ) ? sanitize_key( (string) $raw['id'] ) : '';
			$id = '' !== $id ? $id : sanitize_key( str_replace( ':', '', $start . '-' . $end ) );

			if ( '' === $id || isset( $seen[ $id ] ) ) {
				continue;
			}
			$seen[ $id ] = true;

			// Which weekdays this slot runs on. An empty array means every day,
			// so slots stored before this field existed keep working unchanged
			// and "all days" stays the zero-configuration default.
			$weekdays = self::cast_weekdays( $raw['weekdays'] ?? [] );
			$dates    = self::cast_dates( $raw['dates'] ?? [] );

			$slots[] = [
				'capacity' => max( 0, (int) ( $raw['capacity'] ?? 0 ) ),
				'id'       => $id,
				'label'    => sanitize_text_field( (string) ( $raw['label'] ?? '' ) ),
				'start'    => $start,
				'end'      => $end,
				'enabled'  => ! isset( $raw['enabled'] ) || (bool) $raw['enabled'],
				// All seven weekdays is the same as "every day"; store the simpler form.
				'weekdays' => 7 === count( $weekdays ) ? [] : $weekdays,
				'dates'    => $dates,
			];
		}

		usort( $slots, static fn ( array $a, array $b ): int => strcmp( $a['start'], $b['start'] ) );

		return $slots;
	}
}
