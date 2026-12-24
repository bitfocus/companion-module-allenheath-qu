# companion-module-allenheath-qu

Bitfocus Companion module for the Allen & Heath Qu-16, Qu-24, Qu-32, Qu-Pac and Qu-SB mixers. It controls the console with MIDI over TCP, using the Allen & Heath "Qu Mixer MIDI Protocol" (firmware V1.9+).

The Qu-5, Qu-6 and Qu-7 use a different protocol, and this module does not support them.

See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE).

## Development

Requires Node.js and Yarn 4 (via corepack).

```sh
yarn install
yarn format    # prettier
yarn package   # build the module package
```

Originally created by Max Kiusso in 2021.
