// Resolution presets complement the clean shaders. The GPU renderer may
// reduce adaptiveScale only after sustained slow frames; never oscillate
// the canvas size every frame.
export const QUALITY_PRESETS=Object.freeze({
 leve:Object.freeze({label:'Leve',mobileDpr:.95,desktopDpr:1.05,mobilePixels:680000,desktopPixels:1000000}),
 alta:Object.freeze({label:'Alta',mobileDpr:1.40,desktopDpr:1.50,mobilePixels:1350000,desktopPixels:1950000}),
 maxima:Object.freeze({label:'Máxima',mobileDpr:1.70,desktopDpr:1.90,mobilePixels:2050000,desktopPixels:3000000})
});
export const qualityMode=mode=>Object.hasOwn(QUALITY_PRESETS,mode)?mode:'alta';
export function renderScale({mode='alta',mobile=false,dpr=1,width,height,adaptive=1,factor=1}){
 const q=QUALITY_PRESETS[qualityMode(mode)],pixels=mobile?q.mobilePixels:q.desktopPixels,maxDpr=mobile?q.mobileDpr:q.desktopDpr;
 return Math.min(Math.max(.5,dpr),maxDpr,Math.sqrt(pixels/Math.max(1,width*height)))*Math.min(1,Math.max(.60,adaptive))*Math.min(1,Math.max(.5,factor));
}
