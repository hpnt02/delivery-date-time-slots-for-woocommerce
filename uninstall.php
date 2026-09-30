<?php
/**
 * Uninstall routine.
 *
 * Removes plugin configuration and the bookings index. Order meta is left
 * intact: the delivery date is part of the customer's order record, and a
 * merchant uninstalling a plugin has not asked to rewrite order history.
 *
 * @package DDTS
 */

declare(strict_types=1);

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

global $wpdb;

delete_option( 'ddts_settings' );
delete_option( 'ddts_db_version' );

// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}ddts_bookings" );

// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}ddts_reservations" );

// Both jobs, or the reminder sweep stays on the schedule after the plugin that
// listens for it is gone.
wp_clear_scheduled_hook( 'ddts/cron/cleanup' );
wp_clear_scheduled_hook( 'ddts/cron/reminders' );
