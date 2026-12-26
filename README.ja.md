# specimen-label-layout

[English](README.md)

標本ラベルをページに配置し、配置結果を点検します。

## 導入と使用例

```sh
npm install https://github.com/mush-dot-com/specimen-label-layout/archive/refs/tags/v0.1.0.tar.gz
```

```js
import { pack } from 'specimen-label-layout';
console.log(pack([{id:'A',width:20,height:10}],{width:40,height:20,margin:0,gap:0}));
```

単位を統一します。ブラウザの文字幅はフォントに依存します。拡大縮小なしの100%で試し刷りし、幅20 mmのラベルを定規と照合してください。

[TypeScript](index.d.ts) · [ESM](examples/basic.mjs)

## 開発

Node.jsでリポジトリのルートから実行できます。外部依存やビルドは不要です。

```sh
npm test
node examples/basic.mjs
```

[MIT](LICENSE)
