<?php
/**
 * Runs every suite in this folder against the current site.
 *
 *     wp eval-file wp-content/plugins/flexa-delivery/tests/run.php
 *
 * Needs WooCommerce and this plugin active. Saved settings are left alone;
 * the orders and booking rows the tests create are deleted again, and no
 * email is sent while they run.
 *
 * No strict_types here: eval-file runs this file through eval(), where the
 * declaration is not allowed. The suites it loads declare it themselves.
 */
defined( 'ABSPATH' ) || exit;

if ( ! class_exists( 'WooCommerce' ) || ! class_exists( \Flexa\Delivery\Plugin::class ) ) {
	echo "WooCommerce and Flexa Delivery must both be active.\n";
	exit( 1 );
}

require __DIR__ . '/bootstrap.php';

foreach ( glob( __DIR__ . '/test-*.php' ) ?: [] as $fd_test_file ) {
	require $fd_test_file;
}

add_filter( 'pre_wp_mail', '__return_false' );

$fd_passed = FD_Test::run();

remove_filter( 'pre_wp_mail', '__return_false' );

if ( ! $fd_passed ) {
	exit( 1 );
}
