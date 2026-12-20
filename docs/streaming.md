# Add a Jellyfin stream

1. Let Jellyfin scan the video. Open its details page and copy the `id` value from the URL.
2. On the server, add a line to `/SD_NAS/data/SERVER_RESOURCES/Websites/sirdanieliii-media.map` with the public slug followed by the item ID.

```text
my-film 0123456789abcdef0123456789abcdef
```

3. Test the playlist. The first line should be `#EXTM3U`.

```sh
curl -fsS https://sirdanieliii.ca/media/my-film/master.m3u8 | head
```

4. Set the entry’s `video` or `trailer` field in the [portfolio](publishing.md#update-the-portfolio) and test playback.

```json
{"type": "hls", "url": "/media/my-film/master.m3u8"}
```

For a 403, check that the slug matches the map exactly and Apache accepts it. Check underscores versus hyphens. Keep the Jellyfin API key in Apache’s server configuration.
