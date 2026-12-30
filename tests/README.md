# Tests

End-to-end tests with Playwright (Chromium), on an emulated Pixel 7.

```sh
cd app && python3 -m http.server 8765 --bind 127.0.0.1 &
mkdir -p /tmp/out
node tests/offline.test.js    /tmp/out   # download pack, airplane mode, reload, zoom distant districts, open markers/buildings/cards
node tests/acceptance.test.js /tmp/out   # brief acceptance tests 2-11, 14, 15
```
Add a base URL as a second argument to test the live site instead, e.g. `node tests/offline.test.js /tmp/out https://kralnugames.com/gtavi-map/`. `tests/day-pack.test.js` covers the Day pack and the Super Jump label. `tests/upgrades.test.js` covers Permanent upgrades & missables (`OUT=/tmp/out node tests/upgrades.test.js [baseUrl]`). `tests/quest.test.js` covers quests (`OUT=/tmp/out node tests/quest.test.js [baseUrl]`). `tests/share.test.js` covers Share a Pin (add `--receive-only` with a base URL to re-test receiving on the live site using the links saved by a local run).

Each prints PASS/FAIL lines and writes screenshots plus a results JSON to the output folder.
