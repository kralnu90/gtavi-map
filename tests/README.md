# Tests

End-to-end tests with Playwright (Chromium), on an emulated Pixel 7.

```sh
cd app && python3 -m http.server 8765 --bind 127.0.0.1 &
mkdir -p /tmp/out
node tests/offline.test.js    /tmp/out   # download pack, airplane mode, reload, zoom distant districts, open markers/buildings/cards
node tests/acceptance.test.js /tmp/out   # brief acceptance tests 2-11, 14, 15
```
Each prints PASS/FAIL lines and writes screenshots plus a results JSON to the output folder.
