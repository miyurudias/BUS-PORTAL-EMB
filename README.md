# ඇඹිලිපිටිය බස් සේවා ද්වාරය (Embilipitiya Bus Timetable & Dashboard)

A modern, responsive, editable web application with a glassmorphism ("glass vibe") user interface for bus departures and arrivals going through the Embilipitiya Central Bus Station (ඇඹිලිපිටිය මධ්‍යම බස් නැවතුම්පොළ).

---

## 🌟 Key Features

1. **Glassmorphic UI ("Glass Vibe")**:
   - Deep aesthetic dark/light mode with ambient glowing gradient orbs.
   - Translucent frosted glass cards, glowing borders (`backdrop-filter: blur(20px)`), and tactile glass buttons.
   - Color-coded glowing badges for **SLTB (ලංගම)**, **Private (පෞද්ගලික)**, **Normal**, **Semi-Luxury (අර්ධ සුඛෝපභෝගී)**, **Luxury (A/C)**, and **Expressway (දක්ෂිණ අධිවේගී)**.

2. **Real-Time Live Dashboard**:
   - **Live Digital Clock** synchronized with Sri Lanka Time (SLT).
   - **Next Bus Upcoming Tracker**: Auto-detects the immediate next scheduled bus based on the current time.
   - **Key Metric Cards**: Total scheduled trips, Southern Expressway departures, Route 03 trips, Route 122 trips, and long-distance interprovincial services.

3. **Side-by-Side Departures vs Arrivals Layout**:
   - Organizes the timetable into two parallel side-by-side columns:
     - **Left Column**: **Departures from Embilipitiya** (ඇඹිලිපිටියෙන් පිටත්වීම්) with emerald up-arrow & outbound trip counters.
     - **Right Column**: **Towards Embilipitiya / Arrivals** (ඇඹිලිපිටිය දෙසට / පැමිණීම්) with cyan/theme down-arrow & inbound trip counters.
   - **View Mode Switcher**: Easily toggle between **Side-by-Side** (default) and **Unified Grid** mode anytime.

4. **Theme Colours & Bilingual Engine**:
   - **Multi-Accent Palette**: Choose between **Jade (ජේඩ් කොළ)** (Default), **Ocean Blue**, **Amethyst**, **Ruby**, **Amber**, and **Cyber Cyan**.
   - **Bilingual (සිංහල / English)**: Instant one-click language toggle translating all UI elements, destinations, via towns, and operational notes.

5. **Progressive Web App (PWA) & Mobile Installation**:
   - **Direct Mobile Install**: Install directly onto Android or iOS home screen without app store friction.
   - **Standalone App Experience**: Removes browser URL bar; opens in full-screen window with custom app icon and splash screen.
   - **100% Offline Capability**: Equipped with `sw.js` (Service Worker) and `manifest.json`. Automatically caches all schedules, fares, and styles to work without internet.
   - **Safe-Area Insets**: Full native support for iPhone notches and modern Android navigation bars.
   - **APK Generation Ready**: Fully compliant with Microsoft PWABuilder to generate a signed Android `.apk` / `.aab` file in 1-click.

6. **Route Comparison & Passenger Advice**:
   - Compares **Route 03 (Old Road)** vs **Route 122 (New Road)** vs **Southern Expressway (බරවකුඹුක)** with distances, travel times, and fares.
   - Highlights the passenger tip: Traveling to/from Pettah via Route 03 Old Road saves over 30 minutes and Rs. 69 compared to Route 122.

4. **Fully Editable & Persistent (CRUD)**:
   - **Add New Bus**: Modal form to add custom departures.
   - **Edit Bus**: Update time, route number, bus name, plate number, route, service type, operator, notes, and booking numbers.
   - **Delete Bus**: Remove trips with confirmation.
   - **Local Storage Saved**: All edits persist across browser refreshes.
   - **Reset to Default Data**: Easily restore original timetable data anytime.
   - **Export / Import JSON**: Backup or share custom schedules as JSON files.
   - **Print Friendly**: Printer-friendly stylesheet.

5. **2026 Bus Fare Revision & Interactive Calculator**:
   - Complete 2026 bus fare database (over 130 fare stages).
   - **Quick Fare Finder**: Select any destination to immediately display Normal, Semi-Luxury, AC, and Expressway rates.
   - In-place editable fares.

6. **Direct Booking Integration**:
   - Clickable `tel:` buttons to instantly dial reservation numbers (e.g. `0764253700`, `0729444440`, `0707556221`, `0779153700`, etc.).
   - One-click online booking links to `sltb.eseat.lk` and `jayamini.com`.

---

## 📁 File Structure

- `index.html`: Main HTML document with glassmorphic layout, semantic markup, PWA meta tags, and bilingual headings.
- `styles.css`: Modern CSS design system featuring glass cards, animations, responsive breakpoints, mobile safe-areas, and print styles.
- `manifest.json`: Web App Manifest defining app name, standalone display, theme colors, icons, and quick shortcuts.
- `sw.js`: High-performance Service Worker for 100% offline caching and background sync.
- `icons/`: High-resolution app icons (`icon-192.png`, `icon-512.png`, and `icon.svg`).
- `data.js`: Complete structured data containing every bus route, departure time, and official 2026 fare revision item.
- `translations.js`: Sinhala & English dictionary and dynamic translator.
- `app.js`: Application logic, PWA installation engine, filtering, search, modal handlers, and fare calculator.

---

## 📱 How to Install on Mobile Devices

### On Android (Google Chrome / Brave / Edge):
1. Host the project (e.g. on free **GitHub Pages**) or open in browser.
2. Tap the **"App එක ගන්න (Install)"** button in the header (or tap the 3-dots menu `⋮` and select **"Install App"** / **"Add to Home Screen"**).
3. The app is now installed on your phone with its own app icon and operates offline without a browser URL bar!

### On iPhone / iPad (Safari):
1. Open the URL in Safari.
2. Tap the **Share** button (box with an arrow pointing up).
3. Scroll down and tap **"Add to Home Screen"** (හෝම් ස්ක්‍රීනයට එක් කරන්න).
4. Tap **Add**. The app will appear on your iOS home screen as a standalone app!

### How to Generate an Android `.apk` (Play Store / Direct APK):
1. Push this repository to GitHub.
2. Turn on **GitHub Pages** (Settings > Pages > Branch: `main` > Save).
3. Go to [pwabuilder.com](https://www.pwabuilder.com), enter your GitHub Pages URL, and click **Build APK / Android Package**.
4. Download your ready-to-install Android APK or Google Play Store bundle!

---

## 🚀 How to Run

1. Open `index.html` in any web browser (Google Chrome, Microsoft Edge, Mozilla Firefox, Safari).
2. No installation, server, or build step required! Works 100% offline.
