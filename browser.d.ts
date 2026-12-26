export interface TextStyle { readonly fontFamily:string; readonly fontSizePt:number; readonly lineHeight?:number; readonly minFontSizePt?:number; }
export declare function measure(text:string, style:TextStyle, box:{readonly width:number;readonly height:number}):
  Promise<{widthMm:number;heightMm:number;issues:Array<{code:'TEXT_OVERFLOW'|'BELOW_MIN_FONT_PT'}>}>;
