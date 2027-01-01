#!/bin/bash
# The website's demo shops, the shopper app and the partner app, all working on the same order.
set -eo pipefail
mkdir -p shots data-test
DATA_DIR="$PWD/data-test" DEMO_SHOPS=1 INSECURE_COOKIES=1 npm start > shots/server.log 2>&1 &
for i in $(seq 1 30); do curl -sf -o /dev/null localhost:3950/partner && break; sleep 1; done
export MAESTRO_CLI_NO_ANALYTICS=1
curl -fsSL https://get.maestro.mobile.dev | bash > /dev/null && export PATH="$PATH:$HOME/.maestro/bin"
ID=$(xcrun simctl list devices available -j | node -e 'const d=Object.entries(JSON.parse(require("fs").readFileSync(0)).devices).filter(([k])=>/iOS/.test(k)).flatMap(([,v])=>v).filter(x=>/^iPhone \d+ Pro$/.test(x.name)); console.log(d.at(-1).udid)')
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" -b > /dev/null
xcrun simctl status_bar "$ID" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4
xcrun simctl location "$ID" set 30.7420,76.7675
for v in shopper partner; do xcrun simctl install "$ID" "$(ls -d "$RUNNER_TEMP/$v"/Build/Products/Release-iphonesimulator/*.app)"; done
xcrun simctl privacy "$ID" grant location in.nextcorner.shop; xcrun simctl privacy "$ID" grant location in.nextcorner.partner
cd shots
for f in 1-shopper 2-store 3-shopper 4-runner 5-shopper; do maestro --device "$ID" test ../mobile/tests/$f.yaml || { xcrun simctl io "$ID" screenshot "failed-$f.png"; exit 1; }; done
