<?php
declare(strict_types=1);

namespace Flexa\Delivery\Support;

defined( 'ABSPATH' ) || exit;

/**
 * Activation, schema install and upgrade routine.
 */
final class Installer {

	public const DB_VERSION        = '2';
	public const DB_VERSION_OPTION = 'flexa_delivery_db_version';

	/** Bookings index table, without the wpdb prefix. */
	public const TABLE = 'flexa_delivery_bookings';
	public const RESERVATIONS_TABLE = 'flexa_delivery_reservations';

	public static function table(): string {
		global $wpdb;

		return $wpdb->prefix . self::TABLE;
	}

	public static function reservations_table(): string {
		global $wpdb;

		return $wpdb->prefix . self::RESERVATIONS_TABLE;
	}

	public static function activate(): void {
		self::install_tables();
		update_option( self::DB_VERSION_OPTION, self::DB_VERSION, false );

		do_action( 'flexa_delivery/activated' );
	}

	public static function deactivate(): void {
		wp_clear_scheduled_hook( 'flexa_delivery/cron/cleanup' );
		wp_clear_scheduled_hook( 'flexa_delivery/cron/reminders' );

		do_action( 'flexa_delivery/deactivated' );
	}

	/** Runs on every boot; cheap option compare, real work only on version bump. */
	public static function maybe_upgrade(): void {
		if ( get_option( self::DB_VERSION_OPTION ) === self::DB_VERSION ) {
			return;
		}

		self::install_tables();
		update_option( self::DB_VERSION_OPTION, self::DB_VERSION, false );
	}

	/**
	 * The bookings index.
	 *
	 * Order meta alone cannot answer "how many orders are already booked into
	 * this slot on this date" without a meta_query that scans every order, so the
	 * selection is mirrored into a table indexed by (delivery_date, slot_id).
	 * Free never caps capacity, but the index ships in 0.1.0 because adding it
	 * later would mean backfilling every historical order.
	 */
	private static function install_tables(): void {
		global $wpdb;

		require_once ABSPATH . 'wp-admin/includes/upgrade.php';

		$table   = self::table();
		$collate = $wpdb->get_charset_collate();

		$sql = "CREATE TABLE {$table} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			order_id bigint(20) unsigned NOT NULL,
			delivery_date date NOT NULL,
			slot_id varchar(64) NOT NULL DEFAULT '',
			created_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY order_id (order_id),
			KEY date_slot (delivery_date, slot_id),
			KEY delivery_date (delivery_date)
		) {$collate};";

		dbDelta( $sql );

		$reservations = self::reservations_table();

		// A reservation belongs to one WC session and is deliberately separate
		// from an order booking: abandoned carts can expire without touching order
		// history. date_slot and delivery_date make capacity checks indexed.
		$sql = "CREATE TABLE {$reservations} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			session_key char(64) NOT NULL,
			delivery_date date NOT NULL,
			slot_id varchar(64) NOT NULL DEFAULT '',
			expires_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY session_key (session_key),
			KEY date_slot (delivery_date, slot_id),
			KEY expires_at (expires_at),
			KEY delivery_date (delivery_date)
		) {$collate};";

		dbDelta( $sql );
	}
}
