<?php
declare(strict_types=1);

namespace Flexa\Delivery\Support;

defined( 'ABSPATH' ) || exit;

trait SingletonTrait {

	private static ?self $instance = null;

	public static function instance(): static {
		if ( null === static::$instance ) {
			static::$instance = new static();
		}

		return static::$instance;
	}

	private function __construct() {}

	public function __clone() {
		_doing_it_wrong( __METHOD__, 'Singletons cannot be cloned.', '0.1.0' );
	}

	public function __wakeup(): void {
		_doing_it_wrong( __METHOD__, 'Singletons cannot be unserialized.', '0.1.0' );
	}
}
