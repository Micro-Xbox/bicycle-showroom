// Keep both custom values in the same two URL fields as the original presets.
export const minDepth=15,maxDepth=120;
export function rimDepths(id){
  const match=/^(\d{2,3})-(\d{2,3}|disc)$/.exec(id);
  if(!match)return;
  const front=Number(match[1]),rear=match[2]==='disc'?0:Number(match[2]);
  const ok=n=>n>=minDepth&&n<=maxDepth;
  if(!ok(front)||(!ok(rear)&&match[2]!=='disc'))return;
  return {id,front,rear,name:front+' mm / '+(rear?rear+' mm':'封闭轮')};
}
export function customPaint(id){
  if(!/^[\da-f]{6}$/i.test(id))return;
  const hex='#'+id.toUpperCase();
  return {id:id.toLowerCase(),color:parseInt(id,16),swatch:hex,name:hex};
}
export function hsvToHex(h,s,v){
  const channel=n=>{
    const k=(n+h/60)%6;
    return Math.round(v*255*(1-s*Math.max(0,Math.min(k,4-k,1)))).toString(16).padStart(2,'0');
  };
  return channel(5)+channel(3)+channel(1);
}
export function toHSV(color,prevHue=0){
  const [r,g,b]=[16,8,0].map(shift=>((color>>shift)&255)/255);
  const v=Math.max(r,g,b),delta=v-Math.min(r,g,b);
  const sector=v===r?(g-b)/delta:v===g?2+(b-r)/delta:4+(r-g)/delta;
  return [delta?(sector*60+360)%360:prevHue,v?delta/v:0,v];
}
export function lightLogo(color){
  // Perceptual lightness of the current sRGB paint.
  const [r,g,b]=[16,8,0].map(shift=>((color>>shift)&255)/255);
  return .2126*r+.7152*g+.0722*b<.48;
}
