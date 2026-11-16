set -e
rm -rf dist && mkdir dist
npx esbuild src/content.js --bundle --minify --format=iife --target=chrome110 --outfile=dist/content.js --log-level=warning
npx esbuild src/hook.js --minify --target=chrome110 --outfile=dist/hook.js --log-level=warning
npx esbuild src/options.js --bundle --minify --format=iife --target=chrome110 --outfile=dist/options.js --log-level=warning
cp static/* dist/
