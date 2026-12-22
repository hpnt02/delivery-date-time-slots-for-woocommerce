<?php
/**
 * Minimal PSR-4 autoloader for the Flexa\Delivery\ namespace.
 *
 * Deliberately dependency-free: shipping a Composer vendor/ directory into a
 * WordPress.org plugin risks fatal class collisions with any other plugin that
 * vendors the same library at a different version.
 *
 * @package Flexa\Delivery
 */

declare(strict_types=1);

defined( 'ABSPATH' ) || exit;

spl_autoload_register(
	static function ( string $class_name ): void {
		$prefix = 'Flexa\\Delivery\\';
		$length = strlen( $prefix );

		if ( 0 !== strncmp( $prefix, $class_name, $length ) ) {
			return;
		}

		$relative = substr( $class_name, $length );
		$path     = FLEXA_DELIVERY_PATH . 'src/' . str_replace( '\\', '/', $relative ) . '.php';

		if ( is_readable( $path ) ) {
			require_once $path;
		}
	}
);
