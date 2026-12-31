#!/usr/bin/env node

/**
 * Gallery Screenshot Generator
 * 
 * "I can only show you the door" - This script captures screenshots of each
 * Matrix shader configuration for the gallery.
 */

const { chromium } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

// Import gallery configuration
// Gallery items come from js/gallery.js so the playlist and screenshots cannot drift.

/**
 * Build URL with configuration parameters
 */
function buildURL(config) {
	const params = new URLSearchParams();
	Object.entries(config).forEach(([key, value]) => {
		params.set(key, value);
	});
	params.set("suppressWarnings", "true");
	const base = process.env.BASE_URL || "http://localhost:8000";
	return `${base}/?${params.toString()}`;
}

/**
 * Main execution
 */
async function main() {
	console.log("Starting gallery screenshot generation...");
	const { galleryItems } = await import("../../js/gallery.js");
	
	// Create gallery directory
	const galleryDir = path.join(process.cwd(), 'gallery');
	if (!fs.existsSync(galleryDir)) {
		fs.mkdirSync(galleryDir, { recursive: true });
	}

	// Launch browser
	const browser = await chromium.launch({
		headless: true,
		args: ['--disable-dev-shm-usage']
	});
	
	const context = await browser.newContext({
		viewport: { width: 1920, height: 1080 },
		deviceScaleFactor: 1,
	});

	const page = await context.newPage();

	// Generate screenshots for each gallery item
	for (let i = 0; i < galleryItems.length; i++) {
		const item = galleryItems[i];
		console.log(`[${i + 1}/${galleryItems.length}] Capturing: ${item.title}`);

		try {
			const url = buildURL(item.config);
			await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
			
			// Wait for the animation to settle (5 seconds)
			await page.waitForTimeout(5000);
			
			// Take screenshot
			const screenshotPath = path.join(galleryDir, item.filename);
			await page.screenshot({
				path: screenshotPath,
				fullPage: false,
				type: 'png',
			});
			
			console.log(`  ✓ Saved to ${item.filename}`);
		} catch (error) {
			console.error(`  ✗ Error capturing ${item.title}:`, error.message);
		}
	}

	await browser.close();
	
	console.log("\n✨ Gallery screenshot generation complete!");
	console.log(`📁 Screenshots saved to: ${galleryDir}`);
}

main().catch(error => {
	console.error("Fatal error:", error);
	process.exit(1);
});
