<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Installer;

defined( 'ABSPATH' ) || exit;

/**
 * The bookings index.
 *
 * A mirror of the order meta, indexed by (delivery_date, slot_id) so capacity
 * questions are an indexed COUNT instead of a meta scan across every order.
 * The order meta stays authoritative — if this table were ever lost, it can be
 * rebuilt from orders, so an insert failure here must never break checkout.
 */
final class BookingRepository {

	/** Reservation lifetime, long enough to complete checkout but never permanent. */
	public const RESERVATION_TTL = 15 * MINUTE_IN_SECONDS;

	/**
	 * Atomically hold a selection for one WooCommerce session.
	 *
	 * MySQL advisory locks serialize capacity checks for the affected day and
	 * slot. The count and write are therefore one critical section even though
	 * the bookings and reservations are kept in separate rows/tables.
	 */
	public static function reserve( string $session_key, Selection $selection, int $day_cap, int $slot_cap ): bool {
		global $wpdb;

		if ( '' === $session_key || $day_cap <= 0 && ( ! $selection->has_slot() || $slot_cap <= 0 ) ) {
			return true;
		}

		$locks = self::lock_names( $selection );

		if ( ! self::acquire_locks( $locks ) ) {
			return false;
		}

		try {
			self::prune_expired_reservations();

			// Excluding the current owner lets a shopper refresh/extend their own
			// hold when it is the last remaining place in a slot.
			if ( $day_cap > 0 && self::count_reserved_for_day( $selection->date, $session_key ) >= $day_cap ) {
				return false;
			}

			if ( $selection->has_slot() && $slot_cap > 0 && self::count_reserved_for_slot( $selection->date, $selection->slot_id, $session_key ) >= $slot_cap ) {
				return false;
			}

			$table   = Installer::reservations_table();
			$expires = gmdate( 'Y-m-d H:i:s', time() + self::RESERVATION_TTL );

			// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$written = $wpdb->query(
				$wpdb->prepare(
					"INSERT INTO %i (session_key, delivery_date, slot_id, expires_at)
					 VALUES (%s, %s, %s, %s)
					 ON DUPLICATE KEY UPDATE delivery_date = VALUES(delivery_date), slot_id = VALUES(slot_id), expires_at = VALUES(expires_at)",
					$table,
					$session_key,
					$selection->date,
					Fulfillment::capacity_slot_id( $selection ),
					$expires
				)
			);
			// phpcs:enable

			return false !== $written;
		} finally {
			self::release_locks( $locks );
		}
	}

	public static function release_reservation( string $session_key ): void {
		global $wpdb;

		if ( '' === $session_key ) {
			return;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom reservations table; there is no core API for it and nothing to cache on a delete.
		$wpdb->delete( Installer::reservations_table(), [ 'session_key' => $session_key ], [ '%s' ] );
	}

	/** @return array<string,int> */
	public static function reservation_counts_between( string $from, string $to, string $exclude_session = '' ): array {
		global $wpdb;

		$table = Installer::reservations_table();
		$now   = current_time( 'mysql', true );

		/*
		 * The two variants are written out rather than assembled from a
		 * conditional fragment and a spread argument list. The assembled
		 * version was safe — the fragment was a literal and the argument count
		 * always matched — but no static analyser can see that, so it needed
		 * three suppressed sniffs sitting around a query, which is exactly the
		 * shape a reviewer is trained to distrust. Spelling both out costs a
		 * few lines and lets the placeholders be counted.
		 */
		if ( '' === $exclude_session ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$sql = $wpdb->prepare(
				"SELECT delivery_date, COUNT(*) AS total FROM %i WHERE delivery_date BETWEEN %s AND %s AND expires_at > %s GROUP BY delivery_date",
				$table,
				$from,
				$to,
				$now
			);
		} else {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$sql = $wpdb->prepare(
				"SELECT delivery_date, COUNT(*) AS total FROM %i WHERE delivery_date BETWEEN %s AND %s AND expires_at > %s AND session_key != %s GROUP BY delivery_date",
				$table,
				$from,
				$to,
				$now,
				$exclude_session
			);
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.NotPrepared -- $sql is a prepared statement from either branch above; custom table, and a capacity count must not be served stale.
		$rows = $wpdb->get_results( $sql, ARRAY_A );

		$counts = [];
		foreach ( (array) $rows as $row ) {
			$counts[ (string) $row['delivery_date'] ] = (int) $row['total'];
		}

		return $counts;
	}

	/** @return array<string,array<string,int>> */
	public static function reservation_slot_counts_between( string $from, string $to, string $exclude_session = '' ): array {
		global $wpdb;

		$table = Installer::reservations_table();
		$now   = current_time( 'mysql', true );

		// Both variants written out, for the reason given in the method above.
		if ( '' === $exclude_session ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$sql = $wpdb->prepare(
				"SELECT delivery_date, slot_id, COUNT(*) AS total FROM %i WHERE delivery_date BETWEEN %s AND %s AND expires_at > %s GROUP BY delivery_date, slot_id",
				$table,
				$from,
				$to,
				$now
			);
		} else {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$sql = $wpdb->prepare(
				"SELECT delivery_date, slot_id, COUNT(*) AS total FROM %i WHERE delivery_date BETWEEN %s AND %s AND expires_at > %s AND session_key != %s GROUP BY delivery_date, slot_id",
				$table,
				$from,
				$to,
				$now,
				$exclude_session
			);
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.NotPrepared -- $sql is a prepared statement from either branch above; custom table, and a capacity count must not be served stale.
		$rows = $wpdb->get_results( $sql, ARRAY_A );

		$counts = [];
		foreach ( (array) $rows as $row ) {
			$counts[ (string) $row['delivery_date'] ][ (string) $row['slot_id'] ] = (int) $row['total'];
		}

		return $counts;
	}

	private static function count_reserved_for_day( string $date, string $exclude_session ): int {
		return self::count_for_reservation( $date, '', $exclude_session, false );
	}

	private static function count_reserved_for_slot( string $date, string $slot_id, string $exclude_session ): int {
		return self::count_for_reservation( $date, $slot_id, $exclude_session, true );
	}

	private static function count_for_reservation( string $date, string $slot_id, string $exclude_session, bool $slot_only ): int {
		global $wpdb;

		$bookings     = Installer::table();
		$reservations = Installer::reservations_table();
		$now          = current_time( 'mysql', true );

		// Both variants written out, for the reason given further up the file.
		if ( $slot_only ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$booked_sql = $wpdb->prepare(
				"SELECT COUNT(*) FROM %i WHERE delivery_date = %s AND slot_id = %s",
				$bookings,
				$date,
				$slot_id
			);
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$held_sql = $wpdb->prepare(
				"SELECT COUNT(*) FROM %i WHERE delivery_date = %s AND expires_at > %s AND session_key != %s AND slot_id = %s",
				$reservations,
				$date,
				$now,
				$exclude_session,
				$slot_id
			);
		} else {
			$pickup_pattern = $wpdb->esc_like( 'p:' ) . '%';
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$booked_sql = $wpdb->prepare(
				'SELECT COUNT(*) FROM %i WHERE delivery_date = %s AND slot_id NOT LIKE %s',
				$bookings,
				$date,
				$pickup_pattern
			);
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
			$held_sql = $wpdb->prepare(
				'SELECT COUNT(*) FROM %i WHERE delivery_date = %s AND expires_at > %s AND session_key != %s AND slot_id NOT LIKE %s',
				$reservations,
				$date,
				$now,
				$exclude_session,
				$pickup_pattern
			);
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.NotPrepared -- prepared above.
		$booked = (int) $wpdb->get_var( $booked_sql );
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.NotPrepared -- prepared above.
		$held = (int) $wpdb->get_var( $held_sql );

		return $booked + $held;
	}

	private static function prune_expired_reservations(): void {
		global $wpdb;

		$table = Installer::reservations_table();
		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$wpdb->query( $wpdb->prepare( "DELETE FROM %i WHERE expires_at <= %s", $table, current_time( 'mysql', true ) ) );
		// phpcs:enable
	}

	/** @return string[] */
	private static function lock_names( Selection $selection ): array {
		// MySQL named locks are limited to 64 characters. Keep a short prefix
		// plus a collision-resistant hash fragment; the former 69-char value was
		// rejected as NULL on MySQL and made every reservation fail closed.
		$lock = static fn( string $value ): string => 'fd:' . substr( hash( 'sha256', $value ), 0, 59 );
		$names = [ $lock( 'day:' . $selection->date ) ];
		if ( $selection->has_slot() ) {
			$names[] = $lock( 'slot:' . $selection->date . ':' . $selection->slot_id );
		}
		sort( $names, SORT_STRING );

		return $names;
	}

	/** @param string[] $locks */
	private static function acquire_locks( array $locks ): bool {
		global $wpdb;

		$acquired = [];

		foreach ( $locks as $lock ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- MySQL advisory lock, not a table read; caching it would defeat the point.
			if ( 1 !== (int) $wpdb->get_var( $wpdb->prepare( 'SELECT GET_LOCK(%s, 5)', $lock ) ) ) {
				self::release_locks( $acquired );
				return false;
			}
			$acquired[] = $lock;
		}

		return true;
	}

	/** @param string[] $locks */
	private static function release_locks( array $locks ): void {
		global $wpdb;

		foreach ( $locks as $lock ) {
			// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- releases the advisory lock taken above; nothing to cache.
			$wpdb->get_var( $wpdb->prepare( 'SELECT RELEASE_LOCK(%s)', $lock ) );
		}
	}

	public static function upsert( int $order_id, Selection $selection ): void {
		global $wpdb;

		if ( $order_id <= 0 ) {
			return;
		}

		$table = Installer::table();

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$wpdb->query(
			$wpdb->prepare(
				"INSERT INTO %i (order_id, delivery_date, slot_id, created_at)
				 VALUES (%d, %s, %s, %s)
				 ON DUPLICATE KEY UPDATE delivery_date = VALUES(delivery_date), slot_id = VALUES(slot_id)",
				$table,
				$order_id,
				$selection->date,
				Fulfillment::capacity_slot_id( $selection ),
				current_time( 'mysql', true )
			)
		);
		// phpcs:enable
	}

	public static function delete( int $order_id ): void {
		global $wpdb;

		if ( $order_id <= 0 ) {
			return;
		}

		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom bookings table; there is no core API for it and nothing to cache on a delete.
		$wpdb->delete( Installer::table(), [ 'order_id' => $order_id ], [ '%d' ] );
	}

	/**
	 * Drop rows whose order no longer exists.
	 *
	 * BookingLifecycle keeps the index honest while the plugin is running, but
	 * orders can disappear behind its back: deleted while the plugin was
	 * deactivated, removed by a migration tool, or wiped straight from the
	 * database. Each leftover row silently occupies a delivery slot for ever,
	 * which is invisible until a merchant wonders why a date says it is full.
	 *
	 * Batched, because this runs on cron against a table that only ever grows.
	 *
	 * @param int $batch How many rows to examine in one pass.
	 * @return int Rows removed.
	 */
	public static function prune_orphans( int $batch = 200 ): int {
		global $wpdb;

		$table = Installer::table();
		$batch = max( 1, min( 1000, $batch ) );

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$ids = $wpdb->get_col(
			$wpdb->prepare( "SELECT order_id FROM %i ORDER BY id ASC LIMIT %d", $table, $batch )
		);
		// phpcs:enable

		$ids = array_map( 'intval', (array) $ids );

		if ( [] === $ids || ! function_exists( 'wc_get_orders' ) ) {
			return 0;
		}

		// One lookup for the whole batch. Trashed orders still exist, so they must
		// be asked for explicitly or their rows would be pruned as orphans.
		$statuses = array_merge( array_keys( wc_get_order_statuses() ), [ 'trash' ] );

		$alive = wc_get_orders(
			[
				'include' => $ids,
				'limit'   => -1,
				'return'  => 'ids',
				'status'  => $statuses,
			]
		);

		$orphans = array_diff( $ids, array_map( 'intval', (array) $alive ) );

		if ( [] === $orphans ) {
			return 0;
		}

		// One %d per id. The list is built rather than written out because IN ()
		// takes a variable number of values; every one of them is still passed
		// through prepare(), and each is an int cast a few lines above.
		$placeholders = implode( ',', array_fill( 0, count( $orphans ), '%d' ) );
		$query        = "DELETE FROM %i WHERE order_id IN ({$placeholders})";
		$query_args   = array_merge( [ $table ], array_values( $orphans ) );

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQL.NotPrepared -- The query contains only generated %d placeholders plus the fixed %i identifier; every replacement is passed as one prepared argument array.
		$removed = $wpdb->query(
			$wpdb->prepare( $query, $query_args )
		);
		// phpcs:enable

		return (int) $removed;
	}

	/** Is this order currently occupying a slot? */
	public static function has_row( int $order_id ): bool {
		global $wpdb;

		if ( $order_id <= 0 ) {
			return false;
		}

		$table = Installer::table();

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$found = $wpdb->get_var(
			$wpdb->prepare( "SELECT id FROM %i WHERE order_id = %d", $table, $order_id )
		);
		// phpcs:enable

		return null !== $found;
	}

	/**
	 * How many orders already occupy this slot on this date.
	 *
	 * Only called when a capacity cap is actually in force — see
	 * Availability::slot_has_capacity().
	 */
	public static function count_for_slot( string $date, string $slot_id ): int {
		global $wpdb;

		$table = Installer::table();

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$count = $wpdb->get_var(
			$wpdb->prepare(
				"SELECT COUNT(*) FROM %i WHERE delivery_date = %s AND slot_id = %s",
				$table,
				$date,
				$slot_id
			)
		);
		// phpcs:enable

		return (int) $count;
	}

	/**
	 * Slot occupancy across a window, grouped in one query.
	 *
	 * Rendering a calendar asks "is this slot full?" for every slot on every day.
	 * Answering that one row at a time is hundreds of queries per page load, so
	 * the whole window is fetched once and indexed in memory.
	 *
	 * @return array<string,array<string,int>> date => slot id => count.
	 */
	public static function slot_counts_between( string $from, string $to ): array {
		global $wpdb;

		$table = Installer::table();

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT delivery_date, slot_id, COUNT(*) AS total FROM %i
				 WHERE delivery_date BETWEEN %s AND %s
				 GROUP BY delivery_date, slot_id",
				$table,
				$from,
				$to
			),
			ARRAY_A
		);
		// phpcs:enable

		$counts = [];

		foreach ( (array) $rows as $row ) {
			$counts[ (string) $row['delivery_date'] ][ (string) $row['slot_id'] ] = (int) $row['total'];
		}

		return $counts;
	}

	/**
	 * Order counts grouped by date across a window — backs the admin calendar.
	 *
	 * @return array<string,int> Y-m-d => count.
	 */
	/**
	 * Order ids booked for one delivery date.
	 *
	 * Indexed by delivery_date, so the reminder sweep is a key lookup rather
	 * than a scan of every order in the shop.
	 *
	 * @return int[]
	 */
	public static function order_ids_for_date( string $date, int $limit = 500, int $after_id = 0 ): array {
		global $wpdb;

		$table = Installer::table();

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$ids = $wpdb->get_col(
			$wpdb->prepare(
				"SELECT order_id FROM %i WHERE delivery_date = %s AND order_id > %d ORDER BY order_id ASC LIMIT %d",
				$table,
				$date,
				max( 0, $after_id ),
				max( 1, $limit )
			)
		);
		// phpcs:enable

		return array_values( array_filter( array_map( 'intval', (array) $ids ) ) );
	}

	/** Iterate every booking in bounded batches without offset-related skips. @return \Generator<int,int> */
	public static function all_order_ids_for_date( string $date, int $batch_size = 200 ): \Generator {
		$after = 0;
		$batch_size = max( 1, min( 1000, $batch_size ) );
		do {
			$ids = self::order_ids_for_date( $date, $batch_size, $after );
			foreach ( $ids as $id ) {
				$after = $id;
				yield $id;
			}
		} while ( count( $ids ) === $batch_size );
	}
	public static function counts_between( string $from, string $to ): array {
		global $wpdb;

		$table = Installer::table();

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching -- custom booking table: WordPress has no API for it, and a capacity count must not be served stale.
		$rows = $wpdb->get_results(
			$wpdb->prepare(
				"SELECT delivery_date, COUNT(*) AS total FROM %i
				 WHERE delivery_date BETWEEN %s AND %s
				 GROUP BY delivery_date",
				$table,
				$from,
				$to
			),
			ARRAY_A
		);
		// phpcs:enable

		$counts = [];

		foreach ( (array) $rows as $row ) {
			$counts[ (string) $row['delivery_date'] ] = (int) $row['total'];
		}

		return $counts;
	}
}
