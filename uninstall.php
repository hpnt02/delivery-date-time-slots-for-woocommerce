<?php
/**
 * Uninstall routine.
 *
 * Removes plugin configuration and the bookings index. Order meta is left
 * intact: the delivery date is part of the customer's order record, and a
 * merchant uninstalling a plugin has not asked to rewrite order history.
 *
 * @package Flexa\Delivery
 */

declare(strict_types=1);

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

global $wpdb;

delete_option( 'flexa_delivery_settings' );
delete_option( 'flexa_delivery_db_version' );

// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}flexa_delivery_bookings" );

// phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.PreparedSQL.InterpolatedNotPrepared
$wpdb->query( "DROP TABLE IF EXISTS {$wpdb->prefix}flexa_delivery_reservations" );

// Both jobs, or the reminder sweep stays on the schedule after the plugin that
// listens for it is gone.
wp_clear_scheduled_hook( 'flexa_delivery/cron/cleanup' );
wp_clear_scheduled_hook( 'flexa_delivery/cron/reminders' );
