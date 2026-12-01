php # ඇඹිලිපිටිය බස් සේවා ද්වාරය (Embilipitiya Bus Timetable & Dashboard — PHP + SQLite Edition)

A modern, responsive **PHP + SQLite** web application with a glassmorphism ("glass vibe") interface for bus schedules and 2026 fares passing through the Embilipitiya Central Bus Station (ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ).

---

## 🌟 Key Architecture & Features

### 1. Public Passenger Portal (`index.php`) — View & Search Only
- **Read-Only Access**: Passengers can view, search (in Sinhala & English), filter, sort, calculate fares, click booking numbers/links, switch themes/languages, and print — without any edit/delete controls exposed.
- **Server-Side Pagination**: Supports pagination across **Side-by-Side Departures vs Arrivals** columns, **Unified Grid**, and the **2026 Bus Fares Table**, with customizable page size.
- **Side-by-Side Layout**: Parallel comparison of **Departures from Embilipitiya** and **To Embilipitiya / Returning Trips**.
- **Real-Time Live Dashboard**: Sri Lanka Time (SLT) clock, Next Bus Upcoming detector, Route 03 vs 122 vs Southern Expressway comparison banner, and Quick Fare Finder calculator.
- **Theme Colours & Bilingual Engine**: 6 glassmorphic accent themes (**Jade**, **Ocean Blue**, **Amethyst**, **Ruby**, **Amber**, **Cyber Cyan**), Dark/Light toggle, and 1-click **Sinhala / English** switcher.
- **PWA Support**: Installable on Android & iOS via `manifest.json` and `sw.js`.

### 2. Staff Login & Admin Panel (`login.php` & `admin.php`)
- **Role-Based Authentication**: Protected PHP sessions with `password_hash()` / `password_verify()`, CSRF tokens, and SQLite-backed accounts (`admin` and `employee` roles).
- **Bus Schedule Management**: Search, filter, paginate, add, edit, and delete bus schedules directly in SQLite.
- **2026 Bus Fares Management**: Search, filter by route, paginate, add, edit, and delete official fare stages.
- **Backup, Import & Reset**: Export SQLite data to JSON, import JSON backups transactionally, or restore factory defaults (Admin only).
- **Employee Account Management**: Admins can create new employee accounts, activate/deactivate accounts, and reset passwords; any logged-in staff member can change their own password.

### 3. SQLite Database (`database/bus_portal.sqlite`)
- Zero-config embedded database (`PDO_SQLITE`) storing:
  - `users` (staff/admin accounts)
  - `buses` (253 official schedules + bilingual search index `search_en`)
  - `fares` (136 official 2026 fare stages + bilingual search index `search_en`)
- Protected from direct HTTP download via `database/.htaccess`.
- Automatically initializes schema and seeds factory data if missing.

---

## 📁 Project Structure

- `index.php` — Public Passenger Portal (View, Search & Pagination)
- `login.php` / `logout.php` — Staff & Admin Authentication
- `admin.php` & `admin.js` — Protected Admin & Employee Control Panel
- `api/buses.php` — Paginated Bus Search & Authenticated CRUD API
- `api/fares.php` — Paginated Fare Search, Calculator & Authenticated CRUD API
- `api/admin_tools.php` — Authenticated JSON Export, Import & Factory Reset API
- `api/users.php` — Password Change & Admin Staff Management API
- `includes/` — `config.php`, `db.php`, `auth.php`, `translator.php`, `seed_data.php`
- `database/bus_portal.sqlite` — SQLite Database
- `styles.css`, `translations.js`, `app.js`, `manifest.json`, `sw.js`, `icons/`

---

## 🚀 How to Run (PHP 8.0+ with `pdo_sqlite`)

1. Ensure PHP 8.0+ with `pdo_sqlite` and `sqlite3` extensions is enabled (included by default in XAMPP, Laragon, WAMP, Docker `php:8.2-apache`, or standard Linux/shared hosting).
2. Run locally with PHP's built-in server:
   ```bash
   cd BUS-PORTAL-EMB
   php -S localhost:8000
   ```
3. Open `http://localhost:8000` in your browser.
4. Click **Staff Login** (`login.php`) to access the Admin Panel (`admin.php`).

### Default Staff Credentials (Change Immediately After First Login)
- **Admin**: Username `admin` / Password `Admin@2026`
- **Employee**: Username `employee` / Password `Emp@2026`
