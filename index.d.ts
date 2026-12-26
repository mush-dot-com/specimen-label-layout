export interface Rect { readonly id?: string; readonly width:number; readonly height:number; }
export interface Page { readonly width:number; readonly height:number;
  readonly margin?:number | Readonly<Partial<Record<'left'|'right'|'top'|'bottom',number>>>;
  readonly gap?:number | Readonly<Partial<Record<'x'|'y',number>>>; }
export interface Placement extends Rect { row:number; page:number; x:number; y:number; }
export interface PlacementInput {
  readonly row?:number; readonly id?:string; readonly page:number;
  readonly x:number; readonly y:number; readonly width:number; readonly height:number;
}
export interface LayoutIssue { row:number; column:number; field:'id'|'rect'|'width'|'height';
  code:'INVALID_RECT'|'INVALID_ID_TYPE'|'INVALID_DIMENSION_TYPE'|'INVALID_DIMENSION'|'OUT_OF_BOUNDS'; }
export type PreflightIssueCode =
  | 'INVALID_PLACEMENT' | 'INVALID_ID_TYPE' | 'INVALID_PAGE' | 'INVALID_COORDINATE'
  | 'INVALID_DIMENSION_TYPE' | 'INVALID_DIMENSION' | 'OUT_OF_BOUNDS' | 'OVERLAP';
export interface PreflightIssue {
  row:number;
  otherRow?:number;
  page?:number;
  field:'rect'|'id'|'page'|'x'|'y'|'width'|'height'|'bounds';
  code:PreflightIssueCode;
}
export interface PreflightResult { ok:boolean; issues:PreflightIssue[]; }
export declare function pack(rects:readonly Rect[],page:Page): {placements:Placement[];pageCount:number;issues:LayoutIssue[]};
export declare function inspectLayout(placements:readonly PlacementInput[],page:Page): PreflightResult;
