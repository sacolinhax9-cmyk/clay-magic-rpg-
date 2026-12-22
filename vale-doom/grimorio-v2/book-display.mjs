// A tall phone shows one large page at a time. Landscape/tablet displays show
// the whole spread without clipping, using all space not reserved for status.
export function bookViewport(width,height,portrait=false){
 const w=Math.max(1,Math.floor(portrait?Math.min(width*2.35,height*1.6):Math.min(width,height*1.6)));
 return {width:w,height:Math.max(1,Math.round(w/1.6))};
}
