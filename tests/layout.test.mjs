import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, inspectLayout } from 'specimen-label-layout';
import { measure } from 'specimen-label-layout/browser';
const sheet = {width:40,height:20};
const rect = (width,height,id) => ({width,height,id});
const xyz = result => result.placements.map(p => [p.page,p.x,p.y]);

test('40x20, three 20mm squares touch and require two pages', () => {
  const r = pack(Array.from({length:3},()=>rect(20,20)),sheet);
  assert.deepEqual(xyz(r),[[1,0,0],[1,20,0],[2,0,0]]);
  assert.equal(r.pageCount,2); assert.deepEqual(r.issues,[]);
});
test('21mm-high label excluded, not rotated or scaled; next row survives',() => {
  const r=pack([rect(10,21),rect(40,20,'OK')],sheet);
  assert.deepEqual(r.issues,[{row:1,column:3,field:'height',code:'OUT_OF_BOUNDS'}]);
  assert.deepEqual(r.placements,[{row:2,id:'OK',page:1,x:0,y:0,width:40,height:20}]);
});
test('asymmetric margins, x/y spacing and last label needs no trailing gap',()=>{
  const r=pack([rect(10,6),rect(10,7),rect(10,5),rect(10,5)],{
    width:25,height:20,margin:{top:2,bottom:3,left:1,right:2},gap:{x:2,y:3}});
  assert.deepEqual(xyz(r),[[1,1,2],[1,13,2],[1,1,12],[1,13,12]]);
});
test('taller item can start a new page even with horizontal room',()=>{
  const r=pack([rect(30,15),rect(20,5),rect(15,10)],sheet);
  assert.deepEqual(xyz(r),[[1,0,0],[1,0,15],[2,0,0]]);
});
test('no backfilling, preserves original order and ids may repeat',()=>{
  const r=pack([rect(29,10,'a'),rect(20,10,'a'),rect(10,10,'z')],sheet);
  assert.deepEqual(xyz(r),[[1,0,0],[1,0,10],[1,20,10]]);
  assert.deepEqual(r.placements.map(x=>x.row),[1,2,3]);
});
test('decimal edge remains on one shelf; true oversize rejected',()=>{
  const r=pack([rect(0.1,1),rect(0.2,1),rect(0.30001,1)],{width:0.3,height:1});
  assert.deepEqual(xyz(r),[[1,0,0],[1,0.1,0]]);
  assert.equal(r.issues[0].code,'OUT_OF_BOUNDS');
});
test('empty and all invalid batches do not invent blank pages',()=>{
  assert.deepEqual(pack([],sheet),{placements:[],pageCount:0,issues:[]});
  const r=pack([null,rect(1,21)],sheet); assert.equal(r.pageCount,0); assert.equal(r.issues.length,2);
});
test('malformed batch rows emit locations and do not consume a slot',()=>{
  const r=pack([rect(20,20),null,rect('1',0,1),rect(20,20)],sheet);
  assert.deepEqual(xyz(r),[[1,0,0],[1,20,0]]);
  assert.deepEqual(r.issues.map(v=>[v.row,v.column,v.code]),[
    [2,1,'INVALID_RECT'],[3,1,'INVALID_ID_TYPE'],[3,2,'INVALID_DIMENSION_TYPE'],[3,3,'INVALID_DIMENSION']]);
});
test('wrong API types and invalid page geometry rejected',()=>{
  for(const fn of [()=>pack(null,sheet),()=>pack([],null),()=>pack([],{width:'40',height:20}),
    ()=>pack([],{...sheet,gap:{x:null}})]) assert.throws(fn,TypeError);
  for(const page of [{...sheet,margin:10},{...sheet,gap:-1},{...sheet,width:Infinity},{...sheet,height:NaN}])
    assert.throws(()=>pack([],page), RangeError);
});
test('fixed synthetic batch has no overlaps, no edge overrun, no skipped rows, stable frozen input',()=>{
  const rects=Object.freeze(Array.from({length:54},(_,i)=>Object.freeze(rect(1+(i*3)%15,1+(i*5)%11,'R'+i))));
  const page=Object.freeze({width:40,height:24,margin:1,gap:0.5});
  const r=pack(rects,page); assert.deepEqual(pack(rects,page),r); assert.equal(r.issues.length,0);
  assert.equal(r.placements.length,54); assert.deepEqual(r.placements.map(p=>p.id),rects.map(x=>x.id));
  for(const [i,p] of r.placements.entries()){
    assert.ok(p.x>=1 && p.y>=1 && p.x+p.width<=39 && p.y+p.height<=23);
    for(const q of r.placements.slice(0,i).filter(q=>q.page===p.page))
      assert.ok(p.x+p.width<=q.x || q.x+q.width<=p.x || p.y+p.height<=q.y || q.y+q.height<=p.y);
  }
});
test('browser subpath imports safely in Node; it does not invent metrics without a DOM',async()=>{
  await assert.rejects(measure('demo',{fontFamily:'sans-serif',fontSizePt:7},{width:20,height:10}), /Browser document/);
  await assert.rejects(measure(null,{},{}),TypeError);
});

test('synthetic browser adapter: awaits fonts and reports width and point-size separately (not a real browser)',async t=>{
  let ready=false;
  const fontReady=Promise.resolve().then(()=>{ ready=true; });
  const ctx={font:'',measureText(line){assert.ok(ready);return {width:line.length*12};}};
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{fonts:{ready:fontReady},createElement:()=>({getContext:()=>ctx})}});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document;});
  const result=await measure('ABC\r\nD',{fontFamily:'sans-serif',fontSizePt:6,minFontSizePt:7,lineHeight:1},{width:4,height:20});
  assert.deepEqual(result.issues,[{code:'TEXT_OVERFLOW'},{code:'BELOW_MIN_FONT_PT'}]);
  assert.equal(ctx.font,'6pt sans-serif');
  assert.ok(Math.abs(result.widthMm-36*25.4/96)<1e-12);
  assert.ok(Math.abs(result.heightMm-12*25.4/72)<1e-12);
});

test('inspectLayout separates touching, overlap, out-of-bounds, and cross-page placements',()=>{
  const page=Object.freeze({width:40,height:20,margin:{left:2,right:2,top:1,bottom:1}});
  const touching=Object.freeze([
    Object.freeze({row:1,page:1,x:2,y:1,width:18,height:18}),
    Object.freeze({row:2,page:1,x:20,y:1,width:18,height:18}),
    Object.freeze({row:3,page:2,x:2,y:1,width:18,height:18})
  ]);
  assert.deepEqual(inspectLayout(touching,page),{ok:true,issues:[]});

  const bothIssues=[
    {row:1,page:1,x:2,y:1,width:20,height:10},
    {row:2,page:1,x:20,y:1,width:20,height:10}
  ];
  const rBoth=inspectLayout(bothIssues,page);
  assert.equal(rBoth.ok,false);
  assert.deepEqual(rBoth.issues,[
    {row:2,page:1,field:'bounds',code:'OUT_OF_BOUNDS'},
    {row:2,otherRow:1,page:1,field:'rect',code:'OVERLAP'}
  ]);

  const marginOverruns=[
    {row:1,page:1,x:1,y:1,width:5,height:5},
    {row:2,page:1,x:10,y:0,width:5,height:5},
    {row:3,page:1,x:34,y:1,width:5,height:5},
    {row:4,page:1,x:10,y:15,width:5,height:5}
  ];
  assert.deepEqual(inspectLayout(marginOverruns,page).issues.map(i=>[i.row,i.code]),[
    [1,'OUT_OF_BOUNDS'],[2,'OUT_OF_BOUNDS'],[3,'OUT_OF_BOUNDS'],[4,'OUT_OF_BOUNDS']
  ]);

  const malformed=[null,{row:5,id:123,page:0,x:NaN,y:0,width:'5',height:-1}];
  const rBad=inspectLayout(malformed,page);
  assert.equal(rBad.ok,false);
  assert.deepEqual(rBad.issues.map(i=>[i.row,i.code]),[
    [1,'INVALID_PLACEMENT'],
    [5,'INVALID_ID_TYPE'],
    [5,'INVALID_PAGE'],
    [5,'INVALID_COORDINATE'],
    [5,'INVALID_DIMENSION_TYPE'],
    [5,'INVALID_DIMENSION']
  ]);

  const packed=pack(Array.from({length:30},(_,i)=>({id:'S'+i,width:20,height:20})),{width:210,height:297,margin:10,gap:2});
  assert.deepEqual(inspectLayout(packed.placements,{width:210,height:297,margin:10,gap:2}),{ok:true,issues:[]});
});

test('small 20x20 and 18x10 labels multi-page A4 sheet boundary check',()=>{
  const a4={width:210,height:297,margin:{left:10,right:10,top:12,bottom:12},gap:{x:2,y:2}};
  const rects=[
    ...Array.from({length:90},(_,i)=>({id:'SQ-'+i,width:20,height:20})),
    ...Array.from({length:20},(_,i)=>({id:'SM-'+i,width:18,height:10}))
  ];
  const r=pack(rects,a4);
  assert.equal(r.issues.length,0);
  assert.equal(r.placements.length,110);
  assert.ok(r.pageCount>=1);
  assert.deepEqual(inspectLayout(r.placements,a4),{ok:true,issues:[]});
});

test('synthetic browser measure handles empty text, height overflow, width overflow and invalid args',async t=>{
  const fontReady=Promise.resolve();
  const ctx={font:'',measureText(line){return {width:line.length*8};}};
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{fonts:{ready:fontReady},createElement:()=>({getContext:()=>ctx})}});
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'document',prior);else delete globalThis.document;});

  const empty=await measure('',{fontFamily:'sans-serif',fontSizePt:5,minFontSizePt:6},{width:20,height:10});
  assert.deepEqual(empty.issues,[{code:'BELOW_MIN_FONT_PT'}]);
  assert.equal(empty.heightMm,0);

  const tall=await measure('一\n二\n三\n四',{fontFamily:'sans-serif',fontSizePt:10,lineHeight:1.2},{width:20,height:10});
  assert.deepEqual(tall.issues,[{code:'TEXT_OVERFLOW'}]);

  const wide=await measure('Chrysocarabus auronitens longissimus',{fontFamily:'sans-serif',fontSizePt:7},{width:20,height:20});
  assert.deepEqual(wide.issues,[{code:'TEXT_OVERFLOW'}]);

  await assert.rejects(measure('ok',{fontFamily:' ',fontSizePt:7},{width:20,height:10}),TypeError);
  await assert.rejects(measure('ok',{fontFamily:'sans-serif',fontSizePt:0},{width:20,height:10}),RangeError);
  await assert.rejects(measure('ok',{fontFamily:'sans-serif',fontSizePt:7},{width:-1,height:10}),RangeError);
  await assert.rejects(measure('ok',{fontFamily:'sans-serif',fontSizePt:7,minFontSizePt:NaN},{width:20,height:10}),RangeError);
});

test('issue #1: compensated summation fits exact 48x3.9mm row/column and wraps at 0.01mm shorter',()=>{
  const rowLabels=Array.from({length:48},(_,i)=>rect(3.9,10,'L'+i));
  const exactRowPage={width:187.2,height:10,margin:0,gap:0};
  const exactRow=pack(rowLabels,exactRowPage);
  assert.equal(exactRow.pageCount,1);
  assert.equal(exactRow.placements.length,48);
  assert.deepEqual(exactRow.issues,[]);
  assert.deepEqual(inspectLayout(exactRow.placements,exactRowPage),{ok:true,issues:[]});

  const shortRowPage={width:187.19,height:10,margin:0,gap:0};
  const shortRow=pack(rowLabels,shortRowPage);
  assert.equal(shortRow.pageCount,2);
  assert.equal(shortRow.placements[47].page,2);
  assert.equal(shortRow.placements[47].x,0);
  assert.deepEqual(inspectLayout(shortRow.placements,shortRowPage),{ok:true,issues:[]});

  const colLabels=Array.from({length:48},(_,i)=>rect(10,3.9,'C'+i));
  const exactColPage={width:10,height:187.2,margin:0,gap:0};
  const exactCol=pack(colLabels,exactColPage);
  assert.equal(exactCol.pageCount,1);
  assert.deepEqual(exactCol.issues,[]);
  assert.deepEqual(inspectLayout(exactCol.placements,exactColPage),{ok:true,issues:[]});

  const shortColPage={width:10,height:187.19,margin:0,gap:0};
  const shortCol=pack(colLabels,shortColPage);
  assert.equal(shortCol.pageCount,2);
  assert.deepEqual(inspectLayout(shortCol.placements,shortColPage),{ok:true,issues:[]});

  const gapRowLabels=Array.from({length:48},(_,i)=>rect(3.7,10,'G'+i));
  const exactGapRowPage={width:187.0,height:10,margin:0,gap:{x:0.2,y:0}};
  const exactGapRow=pack(gapRowLabels,exactGapRowPage);
  assert.equal(exactGapRow.pageCount,1);
  assert.deepEqual(exactGapRow.issues,[]);
  assert.deepEqual(inspectLayout(exactGapRow.placements,exactGapRowPage),{ok:true,issues:[]});

  const shortGapRowPage={width:186.99,height:10,margin:0,gap:{x:0.2,y:0}};
  assert.equal(pack(gapRowLabels,shortGapRowPage).pageCount,2);

  const gapColLabels=Array.from({length:48},(_,i)=>rect(10,3.7,'GC'+i));
  const exactGapColPage={width:10,height:187.0,margin:0,gap:{x:0,y:0.2}};
  const exactGapCol=pack(gapColLabels,exactGapColPage);
  assert.equal(exactGapCol.pageCount,1);
  assert.deepEqual(exactGapCol.issues,[]);
  assert.deepEqual(inspectLayout(exactGapCol.placements,exactGapColPage),{ok:true,issues:[]});

  const shortGapColPage={width:10,height:186.99,margin:0,gap:{x:0,y:0.2}};
  assert.equal(pack(gapColLabels,shortGapColPage).pageCount,2);
});
