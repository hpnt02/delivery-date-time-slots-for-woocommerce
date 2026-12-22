=== Flexa Delivery – Delivery Date & Time Slots for WooCommerce ===
Contributors: flexatech
Tags: woocommerce, delivery date, time slots, checkout, delivery
Requires at least: 6.4
Tested up to: 7.2
Requires PHP: 8.1
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Let customers pick a delivery date and time slot at checkout. Works with Checkout Blocks, classic checkout, shortcode, Gutenberg and Elementor.

== Description ==

Add a delivery calendar and time-slot chooser to your WooCommerce store.

Most delivery-date plugins support one checkout and bolt the other on later. This one is built the other way round: a single availability engine in PHP answers "which dates and slots can this customer pick", and every front end simply renders that answer. The classic checkout, the Checkout Block, a shortcode, a Gutenberg block and an Elementor widget all share it, so a date the calendar greys out is a date the server also refuses.

= Features =

* Delivery date calendar at checkout
* Time slots you define yourself, each running every day or only on the weekdays you choose
* Generate a whole day of slots at once from a window, a length and a gap
* Cancelled, refunded and trashed orders release their slot automatically
* Cap deliveries per day, and per time slot, so you never oversell a van
* Minimum notice in hours, so a 09:00 slot tomorrow disappears once it is inside the window
* Daily cut-off time — "order before 14:00 for delivery tomorrow"
* One-click import of public holidays into the blocked list
* Limit how far ahead customers can book
* Block specific dates (holidays) and whole weekdays
* Pin a slot to specific dates — holiday hours that replace the usual timetable on those days
* Close a single time slot on a single date, for a day that runs but not every window
* Skips the picker for carts that need no shipping, so downloads never block checkout
* Optionally preselect the first available date
* Optional delivery reminder email, sent a configurable number of days ahead
* Optionally email the customer when you move the delivery date on their order
* Shows the chosen date on the cart, checkout, order received page, order emails and the admin order screen
* Sortable "Delivery" column and a date-range filter on WooCommerce → Orders
* Shop managers can edit or clear the delivery date on any existing order
* Temporary reservations and MySQL advisory locks prevent two shoppers taking the final capacity at the same time
* Cart rules can restrict slots by product, category, shipping method or shipping zone
* Delivery or pickup, chosen from cards in the picker, or driven by your WooCommerce shipping methods instead
* Pickup locations with their own address and slot capacity, independent from delivery
* Pickup shoppers are not asked for a delivery address; the store becomes the order's shipping address
* Order emails list the date, time and pickup location on separate lines
* Optional scheduling fees by slot or weekday, named after the slot or day and calculated by WooCommerce on the server; pickup orders are exempt unless you say otherwise
* Optional minimum/maximum delivery-date estimate
* Daily operations view with a week strip, status filters and CSV and iCalendar exports
* Admin edits that push a slot past its limit leave a note on the order
* Ships with a Vietnamese translation
* Pickup locations, fees and operations exports are configured locally; the plugin does not send customer or order data to third parties

= Works everywhere you place it =

* **Checkout Blocks** — a native inner block
* **Classic checkout** — inserted automatically, at a position you choose
* **Shortcode** — `[flexa_delivery_picker]`
* **Gutenberg** — "Delivery date picker" block
* **Elementor** — "Delivery Date Picker" widget with style controls

= Built for developers =

A documented, stable hook API — filters for availability, slot capacity, conditional visibility and display formatting, plus PHP actions, JavaScript hooks via `@wordpress/hooks`, and a REST namespace (`flexa-delivery/v1`). Every hook carries a docblock with its arguments where it is fired, and HOOKS.md in the source repository lists them all in one place.

High-Performance Order Storage (HPOS) is supported; the delivery date is written through the order CRUD, never with `update_post_meta()`.

== Development source ==

The production admin bundle is built from the TypeScript source in
apps/admin/, included in this release together with its build configuration.
The bundle is produced with pnpm run build from that directory. This keeps
the distributed JavaScript auditable and reproducible.

Integration tests live in tests/. With WooCommerce active, run them from the
plugin folder with wp eval-file tests/run.php. They leave saved settings
untouched and delete the orders they create.

== Installation ==

1. Upload the plugin folder to `/wp-content/plugins/`, or install it through Plugins → Add New.
2. Activate it.
3. Go to WooCommerce → Flexa Delivery → Schedule to add your time slots, then Delivery & pickup for pickup locations and fees.

If you use the Checkout Block, open your Checkout page in the editor and add the "Delivery date & time" block inside the checkout fields once.

== External services ==

This plugin can look up public holidays from **Nager.Date** (https://date.nager.at)
so you can block them in one click.

* **When:** only when an administrator opens the holiday import dialog in
  WooCommerce → Flexa Delivery → Schedule → Holidays and chooses a country. The plugin
  never contacts the service on activation, on a page load, or during checkout.
* **What is sent:** a country code and a year, in the request URL. No customer
  data, no order data, and nothing identifying your store is transmitted.
* **What comes back:** a list of public holiday dates and names, cached on your
  own server for one week.
* Nager.Date terms: https://date.nager.at/Home/Terms — privacy policy:
  https://date.nager.at/Home/Privacy

Removing the feature entirely is one line:
`add_filter( 'flexa_delivery/holidays/pre_fetch', '__return_empty_array' );`

== Frequently Asked Questions ==

= Does it work with the new Checkout Block? =

Yes. Both the block and the classic checkout are supported, and both validate against the same rules — there is no second set of settings to keep in sync.

= What happens to delivery dates if I uninstall the plugin? =

Settings and the internal bookings index are removed. Delivery dates already saved on orders stay on those orders, because they are part of the customer's order record.

= Can I change a delivery date after the order is placed? =

Yes — a "Delivery date & time" box ("Pickup date & time" for pickup orders) appears on the order edit screen. Admin edits deliberately bypass the storefront availability rules so you can reschedule to a blocked day or a past date when a customer calls.

= What is the difference between minimum notice and the cut-off time? =

Minimum notice is a rolling number of hours from the moment the order is placed;
it removes individual time slots. The cut-off is a fixed clock time after which
the day's orders stop counting, and it moves the earliest delivery date forward
by a whole day. They work together, so you can run "24 hours notice" and "order
before 14:00" at the same time.

= Can I show the picker somewhere other than checkout? =

Yes. The shortcode, block and Elementor widget write to the WooCommerce session, so a picker on the cart page feeds the order just like the checkout one does.

== Screenshots ==

1. Choosing a delivery date and time slot at checkout.
2. Defining time slots, each running every day, on chosen weekdays, or on dates you name.
3. Holidays: closures that repeat every year, different opening hours on a date, and single slots closed on one date.

== Changelog ==

= 0.1.0 =
* Choose whether shoppers pick delivery or pickup in the Flexa Delivery calendar or through WooCommerce shipping methods.
* Delivery and Pickup cards, then store cards with their address, in the picker; on the Checkout Block it sits above the address.
* Pickup orders skip the address fields and record the store as the shipping address.
* Fees are named after their slot or weekday and apply to delivery only, with an option to charge pickup too.
* Redesigned settings in tabs, with the daily operations list alongside.
* A note on the order when an admin edit puts a slot over its limit.
* Pickup orders are worded as pickups in the order box, order notes and date-change emails.
* Fix: a name or email typed while the totals refreshed could be wiped on the Checkout Block.
* Fix: editing a cancelled order's date no longer takes a place back.
* Fix: clearing a pickup order's date no longer turns it into a delivery when a new date is set.
* Vietnamese translation.
* Record the delivery the customer booked and show it beside any later change,
  with an order note for every edit.
* Hold the delivery place again at checkout, so two shoppers whose earlier holds
  expired can no longer both take the last slot.
* Keep an unfinished Checkout Block order from occupying a place, so correcting
  an address and trying again works.
* Update the order total as soon as the date changes, on both checkouts.
* Fix pickup capacity accounting across reservations and order lifecycle.
* Keep PHP 8.1 compatibility with readonly properties.
* Process daily operations, exports and reminders beyond 500 orders.
* Initial release.
* Delivery date calendar and time slots on the Checkout Block, classic checkout, shortcode, Gutenberg block and Elementor widget.
* Time slots per weekday, or pinned to specific dates as special opening hours.
* Minimum notice, daily cut-off time, maximum days ahead, and order caps per day and per slot.
* Blocked weekdays, blocked dates, and closures that repeat every year.
* Public holiday import with names, from the Nager.Date service.
* Close a single slot on a single date.
* Optional delivery reminder email, and an optional note when you move a customer&#8217;s date.
* Delivery column and date-range filter on the orders list; editable delivery date on each order.
* Carts that need no shipping skip the picker.
* Reservation holds and database advisory locks prevent capacity races during checkout.
* Native cart rules for products, categories, shipping methods and shipping zones.
* Delivery/pickup fulfilment with location-specific capacity.
* Scheduling fees, delivery estimates, and a daily operations export screen.
