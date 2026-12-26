# specimen-label-layout

[日本語](README.ja.md)

Arrange specimen labels on pages and inspect placements.

## Install and use

```sh
npm install https://github.com/mush-dot-com/specimen-label-layout/archive/refs/tags/v0.1.1.tar.gz
```

```js
import { pack } from 'specimen-label-layout';
console.log(pack([{id:'A',width:20,height:10}],{width:40,height:20,margin:0,gap:0}));
```

Use consistent units. Browser font metrics depend on loaded fonts. Print at 100% with scaling disabled and check a 20 mm label against a ruler before a print run.

[TypeScript](index.d.ts) · [ESM](examples/basic.mjs)

## Development

Run from the repository root with Node.js. No build or external dependencies required.

```sh
npm test
node examples/basic.mjs
```

[MIT](LICENSE)
