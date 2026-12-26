import { pack, inspectLayout } from 'specimen-label-layout';

const page = {width:40,height:20,margin:0,gap:0};
const rects = ['Demo A','Demo B','Demo C'].map(id => ({id,width:20,height:20}));
rects.splice(1,0,{id:'Too tall',width:10,height:21});
const packed = pack(rects,page);
console.log(JSON.stringify({packed, preflight: inspectLayout(packed.placements, page)}, null, 2));
