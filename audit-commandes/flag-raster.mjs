// Source rectangles used by animated flags must address real raster pixels.
export async function rasterCountryFlag(image,row){
 if(row.f[0]!=='s')return image;
 const match=row.f.slice(1).match(/viewBox=['"]([^'"]+)['"]/i);
 let w=image.naturalWidth||640,h=image.naturalHeight||480;
 if(match){
  const box=match[1].trim().split(/[ ,]+/).map(Number);
  if(box.length===4&&box.every(Number.isFinite)&&box[2]>0&&box[3]>0){w=box[2];h=box[3];}
 }
 const scale=Math.min(1,1024/Math.max(w,h));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
 canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
 const flat=new Image();flat.src=canvas.toDataURL('image/png');await flat.decode();return flat;
}
