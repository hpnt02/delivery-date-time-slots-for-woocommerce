<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;
use DateTimeImmutable;

defined( 'ABSPATH' ) || exit;

/**
 * Decides which dates and slots a customer may pick.
 *
 * This class is the only place that answers that question. The classic checkout,
 * the Checkout Block, the shortcode and the REST route all read from here, so a
 * date the calendar greys out is a date the server also rejects — there is no
 * second implementation to drift out of sync.
 */
final class Availability {

	/** Hard ceiling on the rendered window, whatever the admin or a filter asks for. */
	private const MAX_WINDOW_DAYS = 365;

	private Settings $settings;
	private string $fulfillment;
	private string $location_id;

	/** @var array<string,array<string,int>>|null Booking count per date and slot. */
	private ?array $slot_counts = null;

	/** @var array<string,array<string,int>>|null */
	private ?array $reservation_slot_counts = null;

	public function __construct( ?Settings $settings = null, string $fulfillment = 'delivery', string $location_id = '' ) {
		$this->settings = $settings ?? Settings::instance();
		$this->fulfillment = 'pickup' === $fulfillment ? 'pickup' : 'delivery';
		$this->location_id = sanitize_key( $location_id );
	}

	public function min_lead_hours(): int {
		/** Filter the minimum notice, in hours, before the earliest delivery. */
		return max( 0, (int) apply_filters( 'flexa_delivery/availability/min_lead_hours', $this->settings->int( 'min_lead_hours' ) ) );
	}

	public function max_days_ahead(): int {
		/** Filter how many days ahead the calendar reaches. */
		$days = (int) apply_filters( 'flexa_delivery/availability/max_days_ahead', $this->settings->int( 'max_days_ahead' ) );

		return max( 0, min( self::MAX_WINDOW_DAYS, $days ) );
	}

	/** @return int[] 0 = Sunday, matching WordPress. */
	public function blocked_weekdays(): array {
		/** Filter the weekdays on which no delivery happens. */
		$days = (array) apply_filters( 'flexa_delivery/availability/blocked_weekdays', (array) $this->settings->get( 'blocked_weekdays', [] ) );

		return array_values( array_unique( array_filter( array_map( 'intval', $days ), static fn ( int $d ): bool => $d >= 0 && $d <= 6 ) ) );
	}

	/** @return string[] Y-m-d holiday list. */
	public function blocked_dates(): array {
		/** Filter the explicitly blocked calendar dates. */
		$dates = (array) apply_filters( 'flexa_delivery/availability/blocked_dates', (array) $this->settings->get( 'blocked_dates', [] ) );

		return array_values( array_filter( array_map( 'strval', $dates ), [ Dates::class, 'is_valid' ] ) );
	}

	/** @return string[] MM-DD entries closed in every year. */
	public function blocked_recurring(): array {
		/** Filter the month-day pairs blocked in every year. */
		$days = (array) apply_filters( 'flexa_delivery/availability/blocked_recurring', (array) $this->settings->get( 'blocked_recurring', [] ) );

		return array_values(
			array_filter(
				array_map( 'strval', $days ),
				static fn ( string $d ): bool => 1 === preg_match( '/^\d{2}-\d{2}$/', $d )
			)
		);
	}

	/** @return TimeSlot[] Every enabled slot, before per-date filtering. */
	public function slots(): array {
		if ( ! $this->settings->bool( 'slots_enabled' ) ) {
			return [];
		}

		$slots = [];

		foreach ( (array) $this->settings->get( 'time_slots', [] ) as $raw ) {
			$slot = is_array( $raw ) ? TimeSlot::from_array( $raw ) : null;

			if ( $slot instanceof TimeSlot && $slot->enabled ) {
				$slots[] = $slot;
			}
		}

		/** Filter the full slot list. Pro replaces this to vary slots by weekday. */
		$slots = (array) apply_filters( 'flexa_delivery/availability/slots', $slots );

		$slots = array_values( array_filter( $slots, static fn ( $s ): bool => $s instanceof TimeSlot ) );

		$slots = CartRules::slots( $slots );
		$allowed = Fulfillment::allowed_slot_ids( $this->fulfillment, $this->location_id );
		if ( 'pickup' === $this->fulfillment && [] !== $allowed ) {
			$slots = array_values( array_filter( $slots, static fn( TimeSlot $slot ): bool => in_array( $slot->id, $allowed, true ) ) );
		}
		return $slots;
	}

	/** Maximum orders accepted on one date. 0 = unlimited. */
	public function max_orders_per_day(): int {
		if ( 'pickup' === $this->fulfillment ) {
			return 0;
		}
		/** Filter the maximum number of deliveries accepted on a single date. 0 = unlimited. */
		return max( 0, (int) apply_filters( 'flexa_delivery/availability/max_orders_per_day', $this->settings->int( 'max_orders_per_day' ) ) );
	}

	/**
	 * Bookings already taken on a date.
	 *
	 * Backed by one grouped query for the whole window; asking per-day would be
	 * a query for every cell the calendar draws.
	 */
	public function bookings_on( string $date ): int {
		// Pickup keys are namespaced; they must never consume the delivery day cap.
		$this->bookings_in_slot( $date, '' );
		$total = 0;
		foreach ( [ $this->slot_counts, $this->reservation_slot_counts ] as $counts ) {
			foreach ( $counts[ $date ] ?? [] as $key => $count ) {
				if ( ! str_starts_with( (string) $key, 'p:' ) ) {
					$total += $count;
				}
			}
		}
		return $total;
	}

	public function bookings_in_slot( string $date, string $slot_id ): int {
		if ( null === $this->slot_counts ) {
			$this->slot_counts = BookingRepository::slot_counts_between( Dates::today(), $this->last_date() );
		}

		if ( null === $this->reservation_slot_counts ) {
			$this->reservation_slot_counts = BookingRepository::reservation_slot_counts_between( Dates::today(), $this->last_date(), Booking::reservation_owner() );
		}

		return ( $this->slot_counts[ $date ][ $slot_id ] ?? 0 ) + ( $this->reservation_slot_counts[ $date ][ $slot_id ] ?? 0 );
	}

	/** Remaining deliveries on a date, or null when the day is uncapped. */
	public function remaining_on( string $date ): ?int {
		$cap = $this->max_orders_per_day();

		return $cap > 0 ? max( 0, $cap - $this->bookings_on( $date ) ) : null;
	}

	public function find_slot( string $slot_id ): ?TimeSlot {
		foreach ( $this->slots() as $slot ) {
			if ( $slot->id === $slot_id ) {
				return $slot;
			}
		}

		return null;
	}

	/**
	 * Daily order cut-off, "HH:MM", or an empty string when disabled.
	 *
	 * Distinct from min_lead_hours, and the two compose rather than overlap:
	 * lead time is a rolling number of hours from the moment of ordering, while
	 * the cut-off is a fixed clock time after which the day's orders stop
	 * counting — "order before 14:00 for delivery tomorrow".
	 */
	public function cutoff_time(): string {
		$time = (string) apply_filters( 'flexa_delivery/availability/cutoff_time', (string) $this->settings->get( 'cutoff_time', '' ) );

		return Dates::is_valid_time( $time ) ? $time : '';
	}

	public function cutoff_passed(): bool {
		$cutoff = $this->cutoff_time();

		return '' !== $cutoff && Dates::now()->format( 'H:i' ) >= $cutoff;
	}

	/**
	 * The first calendar date the cut-off allows.
	 *
	 * Only ever moves by whole days. Slot-level filtering stays with
	 * earliest_instant(), so a passed cut-off pushes the date floor without also
	 * knocking out tomorrow morning's slots.
	 */
	public function earliest_date(): string {
		$today = Dates::today();

		return $this->cutoff_passed() ? $this->add_days( $today, 1 ) : $today;
	}

	/** The earliest instant a delivery may happen, in store time. */
	public function earliest_instant(): DateTimeImmutable {
		return Dates::now()->modify( sprintf( '+%d hours', $this->min_lead_hours() ) );
	}

	public function first_date(): string {
		// Walk forward from whichever floor is later: the lead-time boundary or
		// the cut-off's date floor.
		$cursor = max( $this->earliest_instant()->format( Dates::FORMAT ), $this->earliest_date() );
		$last   = $this->last_date();

		while ( $cursor <= $last ) {
			if ( $this->is_date_available( $cursor ) ) {
				return $cursor;
			}
			$cursor = $this->add_days( $cursor, 1 );
		}

		return '';
	}

	public function last_date(): string {
		return $this->add_days( Dates::today(), $this->max_days_ahead() );
	}

	/**
	 * Is this calendar date selectable at all?
	 *
	 * A date passes when it is inside the window, not blocked by weekday or
	 * holiday, and still has at least one deliverable moment left on it.
	 */
	public function is_date_available( string $date ): bool {
		$available = $this->compute_date_available( $date );

		/** Filter the final availability verdict for one date. */
		return (bool) apply_filters( 'flexa_delivery/availability/date_is_available', $available, $date, $this );
	}

	private function compute_date_available( string $date ): bool {
		if ( ! Dates::is_valid( $date ) ) {
			return false;
		}

		if ( $date < $this->earliest_date() || $date > $this->last_date() ) {
			return false;
		}

		if ( in_array( Dates::weekday( $date ), $this->blocked_weekdays(), true ) ) {
			return false;
		}

		if ( in_array( $date, $this->blocked_dates(), true ) ) {
			return false;
		}

		// The same closure, but every year: substr rather than a date parse,
		// because $date is already a validated Y-m-d by this point.
		if ( in_array( substr( $date, 5 ), $this->blocked_recurring(), true ) ) {
			return false;
		}

		$day_cap = $this->max_orders_per_day();

		if ( $day_cap > 0 && $this->bookings_on( $date ) >= $day_cap ) {
			return false;
		}

		$slots = $this->slots();

		// With slots configured the day is open only while one of its slots is
		// still reachable; without them the whole day counts as the delivery window.
		if ( [] !== $slots ) {
			return [] !== $this->slots_for_date( $date );
		}

		return $this->end_of_day( $date ) >= $this->earliest_instant();
	}

	/**
	 * Slots still bookable on the given date.
	 *
	 * A slot drops out once its *start* is inside the lead time — a 09:00 slot
	 * tomorrow is not deliverable if the customer orders at 10:00 today under a
	 * 24-hour notice, even though the date itself is far enough away.
	 *
	 * @return TimeSlot[]
	 */
	/**
	 * Slot ids closed on one date.
	 *
	 * @return string[]
	 */
	public function slot_blocks_for( string $date ): array {
		$blocks = (array) $this->settings->get( 'slot_date_blocks', [] );
		$closed = isset( $blocks[ $date ] ) && is_array( $blocks[ $date ] ) ? $blocks[ $date ] : [];

		/** Filter the slot ids closed on one specific date. */
		$closed = (array) apply_filters( 'flexa_delivery/availability/slot_blocks', $closed, $date, $this );

		return array_values( array_filter( array_map( 'strval', $closed ) ) );
	}
	public function slots_for_date( string $date ): array {
		if ( ! Dates::is_valid( $date ) ) {
			return [];
		}

		$earliest = $this->earliest_instant();
		$weekday  = Dates::weekday( $date );
		$open     = [];

		$closed = $this->slot_blocks_for( $date );
		$slots  = $this->slots();

		// A slot pinned to this date overrides the ordinary weekly timetable, so
		// "on the 24th we only run 10:00-14:00" needs one pinned slot rather than
		// a block on every other one. Nothing pinned here means business as usual.
		$pinned = array_filter( $slots, static fn ( TimeSlot $s ): bool => $s->runs_on_date( $date ) );

		if ( [] !== $pinned ) {
			$slots = $pinned;
		}

		foreach ( $slots as $slot ) {
			// A slot pinned to other dates is off the weekly timetable entirely,
			// or it would reappear on every matching weekday as well.
			if ( $slot->is_date_pinned() && ! $slot->runs_on_date( $date ) ) {
				continue;
			}

			// Weekday assignment next: cheap, and the one most likely to exclude
			// the slot outright. A pinned slot names its dates, so the weekday
			// rule does not get a second say.
			if ( ! $slot->is_date_pinned() && ! $slot->runs_on( $weekday ) ) {
				continue;
			}

			// Closed on this specific date — the one-off that a weekday rule cannot
			// express, e.g. no evening run on Christmas Eve.
			if ( in_array( $slot->id, $closed, true ) ) {
				continue;
			}

			if ( $this->slot_instant( $date, $slot->start ) < $earliest ) {
				continue;
			}

			if ( ! $this->slot_has_capacity( $slot, $date ) ) {
				continue;
			}

			$open[] = $slot;
		}

		/** Filter the slots offered on one specific date. */
		$open = (array) apply_filters( 'flexa_delivery/availability/slots_for_date', $open, $date, $this );

		return array_values( array_filter( $open, static fn ( $s ): bool => $s instanceof TimeSlot ) );
	}

	/**
	 * Capacity gate.
	 *
	 * Free never caps a slot: the filter defaults to 0 (unlimited) and the count
	 * query is skipped entirely, so no store pays for a lookup it does not use.
	 * Pro raises the cap and the bookings index answers the count.
	 */
	private function slot_has_capacity( TimeSlot $slot, string $date ): bool {
		$capacity = $this->slot_capacity( $slot, $date );

		if ( $capacity <= 0 ) {
			return true;
		}

		$key = Fulfillment::capacity_slot_id( new Selection( $date, $slot->id, $this->fulfillment, $this->location_id ) );
		return $this->bookings_in_slot( $date, $key ) < $capacity;
	}

	/** Effective per-slot limit, shared by calendar and reservation writes. */
	public function slot_capacity( TimeSlot $slot, string $date ): int {
		/** Filter the maximum number of orders for a slot on a date. 0 = unlimited. */
		$capacity = (int) apply_filters( 'flexa_delivery/slot/capacity', $slot->capacity, $slot->id, $date, $this );

		$location = 'pickup' === $this->fulfillment ? Fulfillment::location( $this->location_id ) : null;
		if ( is_array( $location ) && (int) $location['capacity'] > 0 ) {
			$capacity = (int) $location['capacity'];
		}
		return max( 0, $capacity );
	}

	/**
	 * Validate a customer's choice server-side.
	 *
	 * Both checkout flows call this, so classic and Blocks reject exactly the
	 * same input for exactly the same reason.
	 *
	 * $partial is for the picker saving a choice while the shopper is still
	 * making it: a date with no slot yet is a step, not a mistake. Refusing it
	 * showed "Please choose a delivery time slot" the moment a date was
	 * clicked. Checkout never passes it, so a missing slot is still refused there.
	 */
	public function validate( ?Selection $selection, bool $partial = false ): bool|\WP_Error {
		$required      = $this->settings->bool( 'date_required' );
		$slot_required = $this->settings->bool( 'slot_required' ) && ! $partial;
		// Speak to a shopper who is collecting in pickup terms.
		$pickup        = 'pickup' === ( $selection instanceof Selection ? $selection->fulfillment : Fulfillment::current()[0] );

		if ( ! $selection instanceof Selection ) {
			if ( $required ) {
				return new \WP_Error(
					'flexa_delivery_date_required',
					$pickup ? __( 'Please choose a pickup date.', 'flexa-delivery' ) : __( 'Please choose a delivery date.', 'flexa-delivery' )
				);
			}

			return true;
		}

		if ( ! Fulfillment::valid( $selection ) ) {
			return new \WP_Error( 'flexa_delivery_invalid_fulfillment', __( 'That delivery or pickup option is no longer available. Please choose again.', 'flexa-delivery' ) );
		}

		if ( ! $partial && ! Fulfillment::matches_shipping( $selection ) ) {
			return new \WP_Error(
				'flexa_delivery_fulfillment_changed',
				__( 'You changed between delivery and pickup. Please choose your date and time again.', 'flexa-delivery' )
			);
		}

		if ( ! $this->is_date_available( $selection->date ) ) {
			return new \WP_Error(
				'flexa_delivery_date_unavailable',
				$pickup
					? __( 'The pickup date you selected is no longer available. Please pick another date.', 'flexa-delivery' )
					: __( 'The delivery date you selected is no longer available. Please pick another date.', 'flexa-delivery' )
			);
		}

		$open_slots = $this->slots_for_date( $selection->date );

		if ( ! $selection->has_slot() ) {
			if ( $slot_required && [] !== $open_slots ) {
				return new \WP_Error(
					'flexa_delivery_slot_required',
					$pickup ? __( 'Please choose a pickup time.', 'flexa-delivery' ) : __( 'Please choose a delivery time slot.', 'flexa-delivery' )
				);
			}

			return true;
		}

		$ids = array_map( static fn ( TimeSlot $s ): string => $s->id, $open_slots );

		if ( ! in_array( $selection->slot_id, $ids, true ) ) {
			return new \WP_Error(
				'flexa_delivery_slot_unavailable',
				$pickup
					? __( 'The pickup time you selected is not available at this store on that day. Please pick another time.', 'flexa-delivery' )
					: __( 'The delivery time slot you selected is no longer available. Please pick another slot.', 'flexa-delivery' )
			);
		}

		return true;
	}

	/**
	 * The whole selectable window in one payload.
	 *
	 * Returned to every front end so the calendar never has to round-trip per
	 * month. `dates` is keyed by Y-m-d and its value is the list of open slot
	 * ids; a date absent from the map is not selectable.
	 *
	 * @return array<string,mixed>
	 */
	public function calendar(): array {
		$slots  = [];
		$dates  = [];
		$cursor = $this->earliest_date();
		$last   = $this->last_date();

		foreach ( $this->slots() as $slot ) {
			$slots[ $slot->id ] = $slot->to_array();
		}

		while ( $cursor <= $last ) {
			if ( $this->is_date_available( $cursor ) ) {
				$dates[ $cursor ] = array_map(
					static fn ( TimeSlot $s ): string => $s->id,
					$this->slots_for_date( $cursor )
				);
			}
			$cursor = $this->add_days( $cursor, 1 );
		}

		$payload = [
			'enabled'          => $this->settings->bool( 'enabled' ),
			'date_required'    => $this->settings->bool( 'date_required' ),
			'slot_required'    => $this->settings->bool( 'slot_required' ),
			'slots_enabled'    => $this->settings->bool( 'slots_enabled' ),
			'today'            => Dates::today(),
			'cutoff_time'      => $this->cutoff_time(),
			'cutoff_passed'    => $this->cutoff_passed(),
			'earliest_date'    => $this->earliest_date(),
			'first_date'       => $this->first_date(),
			'last_date'        => $last,
			'start_of_week'    => (int) get_option( 'start_of_week', 0 ),
			'blocked_weekdays' => $this->blocked_weekdays(),
			'max_per_day'      => $this->max_orders_per_day(),
			'slots'            => $slots,
			'dates'            => $dates,
		];

		/** Filter the entire calendar payload before it reaches any front end. */
		return (array) apply_filters( 'flexa_delivery/availability/calendar', $payload, $this );
	}

	private function slot_instant( string $date, string $time ): DateTimeImmutable {
		$dt = Dates::to_datetime( $date );

		return $dt ? $dt->modify( $time ) : Dates::now();
	}

	private function end_of_day( string $date ): DateTimeImmutable {
		$dt = Dates::to_datetime( $date );

		return $dt ? $dt->modify( '23:59:59' ) : Dates::now();
	}

	private function add_days( string $date, int $days ): string {
		$dt = Dates::to_datetime( $date );

		return $dt ? $dt->modify( sprintf( '+%d days', $days ) )->format( Dates::FORMAT ) : $date;
	}
}
