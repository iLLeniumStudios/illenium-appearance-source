# illenium-appearance-source

UI Source for illenium-appearance. NO SUPPORT IS PROVIDED FOR THIS. You're on your own if you run into UI issues

## Building

Requires [Bun](https://bun.sh).

```sh
bun run build    # builds the UI into web/dist
bun run release  # builds, then copies web/dist into ../illenium-appearance/web/dist
bun run release -- path/to/illenium-appearance  # custom checkout location
```

For the dev server, run `bun run start` in `web/`. Use `bun run build`, not `bun build` (that is Bun's own bundler).

## Credits

- [fivem-appearance](https://github.com/pedr0fontoura/fivem-appearance)
