// https://github.com/sveltejs/kit/issues/4841
//
// Extended entrypoint which adds a scheduled event handler
// Avoids monkey-patching the default export from _worker.js

import worker from "../../.svelte-kit/cloudflare/_worker.js";

/**
 * @param {ScheduledController} event
 * @param {Env} env
 * @returns {Promise<void>}
 */
async function scheduled(event, env) {
	console.log("Scheduled event triggered. Refreshing access token...");

	const clientId = env.SPOTIFY_CLIENT_ID;
	const clientSecret = env.SPOTIFY_CLIENT_SECRET;

	/** @type {RequestInit} */
	const requestInit = {
		method: "POST",
		headers: {
			Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
			"Content-Type": "application/x-www-form-urlencoded",
			Accept: "application/json"
		},
		body: new URLSearchParams({
			grant_type: "client_credentials"
		})
	};

	const res = await fetch("https://accounts.spotify.com/api/token", requestInit);
	if (!res.ok) {
		console.error("Failed to refresh access token:", res.status, await res.text());
		return;
	}

	const data = await res.json();
	const accessToken = data.access_token;
	const expiresIn = data.expires_in;

	await env.ALBUM_TRACKER_KV.put("spotify_access_token", accessToken, {
		expirationTtl: expiresIn // Cron will run every 58 minutes anyways, so this is just a safety measure
	});

	return;
}

/** @type {ExportedHandler<Env>} */
export default {
	...worker,
	scheduled
};
